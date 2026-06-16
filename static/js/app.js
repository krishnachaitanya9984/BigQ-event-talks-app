// Global Application State
let releasesData = [];
let activeFilter = 'all';
let searchKeyword = '';
let activeTweetItem = null;

// DOM Elements
const btnRefresh = document.getElementById('btn-refresh');
const btnExport = document.getElementById('btn-export');
const releasesFeed = document.getElementById('releases-feed');
const emptyState = document.getElementById('empty-state');
const warningBanner = document.getElementById('warning-banner');
const warningText = document.getElementById('warning-text');
const syncTime = document.getElementById('sync-time');
const checkboxTheme = document.getElementById('checkbox-theme');
const themeDarkIcon = document.getElementById('theme-dark-icon');
const themeLightIcon = document.getElementById('theme-light-icon');

// Search and Filter Elements
const searchQuery = document.getElementById('search-query');
const filterTags = document.querySelectorAll('.filter-tag');

// Stats Elements
const statTotalVal = document.querySelector('#stat-total .stat-value');
const statFeaturesVal = document.querySelector('#stat-features .stat-value');
const statIssuesVal = document.querySelector('#stat-issues .stat-value');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetText = document.getElementById('tweet-text');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelTweet = document.getElementById('btn-cancel-tweet');
const btnPostTweet = document.getElementById('btn-post-tweet');
const optHashtags = document.getElementById('opt-hashtags');
const optLink = document.getElementById('opt-link');
const charCount = document.getElementById('char-count');
const charProgressBar = document.getElementById('char-progress-bar');

// Initialize SVG Progress Ring Circumference
const ringRadius = 14;
const ringCircumference = 2 * Math.PI * ringRadius;
charProgressBar.style.strokeDasharray = `${ringCircumference} ${ringCircumference}`;
charProgressBar.style.strokeDashoffset = ringCircumference;

/* ==========================================================================
   1. Data Fetching & UI Rendering
   ========================================================================== */

// Fetch Release Notes from Server API
async function fetchReleases(isRefresh = false) {
    // Set loading state
    if (isRefresh) {
        btnRefresh.classList.add('loading');
        btnRefresh.disabled = true;
    }
    
    // Show skeleton loaders
    releasesFeed.innerHTML = `
        <div class="skeleton-feed">
            <div class="skeleton-date"></div>
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
            <div class="skeleton-date"></div>
            <div class="skeleton-card"></div>
        </div>
    `;
    emptyState.style.display = 'none';
    warningBanner.style.display = 'none';

    try {
        const response = await fetch('/api/releases');
        const data = await response.json();

        if (data.status === 'success' || data.status === 'warning') {
            releasesData = data.releases;
            
            // Set sync time
            const now = new Date();
            syncTime.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            
            // If API returned warning (served cached copy due to network failure)
            if (data.status === 'warning') {
                warningText.textContent = data.message;
                warningBanner.style.display = 'flex';
                showToast(data.message, 'warning');
            } else {
                showToast('Release notes loaded successfully.', 'success');
            }

            calculateStats(releasesData);
            renderFeed();
        } else {
            throw new Error(data.message || 'Failed to fetch release notes.');
        }
    } catch (error) {
        console.error('Fetch Error:', error);
        releasesFeed.innerHTML = '';
        emptyState.style.display = 'flex';
        showToast(error.message || 'Failed to load feed. Check connection.', 'error');
    } finally {
        if (isRefresh) {
            btnRefresh.classList.remove('loading');
            btnRefresh.disabled = false;
        }
    }
}

// Calculate feed metrics
function calculateStats(releases) {
    let total = 0;
    let features = 0;
    let issues = 0;

    releases.forEach(group => {
        group.items.forEach(item => {
            total++;
            if (item.type.toLowerCase() === 'feature') {
                features++;
            } else if (item.type.toLowerCase() === 'issue' || item.type.toLowerCase() === 'deprecation' || item.type.toLowerCase() === 'changed') {
                issues++;
            }
        });
    });

    statTotalVal.textContent = total;
    statFeaturesVal.textContent = features;
    statIssuesVal.textContent = issues;
}

// Render feed entries based on current search & category filter
function renderFeed() {
    releasesFeed.innerHTML = '';
    
    let visibleGroupsCount = 0;

    releasesData.forEach(group => {
        // Filter items within the group
        const filteredItems = group.items.filter(item => {
            // Category check
            const matchesCategory = (activeFilter === 'all') || (item.type.toLowerCase() === activeFilter.toLowerCase());
            
            // Search text check (strip HTML for plain text search)
            const plainText = stripHtml(item.html).toLowerCase();
            const matchesSearch = searchKeyword === '' || 
                                 plainText.includes(searchKeyword) || 
                                 item.type.toLowerCase().includes(searchKeyword);
            
            return matchesCategory && matchesSearch;
        });

        if (filteredItems.length > 0) {
            visibleGroupsCount++;
            
            // Create Date Group Div
            const groupDiv = document.createElement('div');
            groupDiv.className = 'release-group';
            
            // Date Header
            groupDiv.innerHTML = `
                <div class="date-header">
                    <i class="fa-regular fa-calendar-days"></i>
                    <h2>${group.date}</h2>
                </div>
            `;

            // Append each card
            filteredItems.forEach(item => {
                const card = document.createElement('div');
                const cleanType = item.type.toLowerCase();
                
                // Set CSS class for left-edge accent border
                let cardClass = 'release-card';
                if (cleanType === 'feature') cardClass += ' card-feature';
                else if (cleanType === 'issue') cardClass += ' card-issue';
                else if (cleanType === 'deprecation') cardClass += ' card-deprecation';
                else if (cleanType === 'changed') cardClass += ' card-changed';
                else cardClass += ' card-general';

                card.className = cardClass;
                
                // Card contents
                card.innerHTML = `
                    <div class="card-meta">
                        <span class="badge badge-${cleanType}">${item.type}</span>
                        <div class="card-actions">
                            <button class="action-btn btn-copy-content" title="Copy Update Content to Clipboard">
                                <i class="fa-regular fa-copy"></i>
                            </button>
                            <button class="action-btn btn-copy-link" data-link="${group.link}" title="Copy Link to Update">
                                <i class="fa-solid fa-link"></i>
                            </button>
                            <button class="action-btn btn-tweet-this" title="Share Update on X">
                                <i class="fa-brands fa-x-twitter"></i>
                            </button>
                        </div>
                    </div>
                    <div class="card-content">
                        ${item.html}
                    </div>
                `;

                // Add Tweet button listener
                const btnTweet = card.querySelector('.btn-tweet-this');
                btnTweet.addEventListener('click', () => {
                    openTweetModal(group, item);
                });

                // Add Copy Link button listener
                const btnCopy = card.querySelector('.btn-copy-link');
                btnCopy.addEventListener('click', () => {
                    navigator.clipboard.writeText(group.link).then(() => {
                        showToast('Link copied to clipboard!', 'success');
                    }).catch(err => {
                        showToast('Could not copy link.', 'error');
                    });
                });

                // Add Copy Content button listener
                const btnCopyContent = card.querySelector('.btn-copy-content');
                btnCopyContent.addEventListener('click', () => {
                    const plainText = stripHtml(item.html);
                    const textToCopy = `BigQuery Release Note (${group.date}) [${item.type}]:\n${plainText.trim()}`;
                    navigator.clipboard.writeText(textToCopy).then(() => {
                        showToast('Content copied to clipboard!', 'success');
                    }).catch(err => {
                        showToast('Could not copy content.', 'error');
                    });
                });

                groupDiv.appendChild(card);
            });

            releasesFeed.appendChild(groupDiv);
        }
    });

    // Toggle Empty State
    if (visibleGroupsCount === 0) {
        emptyState.style.display = 'flex';
    } else {
        emptyState.style.display = 'none';
    }
}

// Utility to strip HTML tags
function stripHtml(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    return tempDiv.textContent || tempDiv.innerText || "";
}

/* ==========================================================================
   2. Interactive Filters & Search
   ========================================================================== */

// Search Query Input Event Listener
searchQuery.addEventListener('input', (e) => {
    searchKeyword = e.target.value.toLowerCase().trim();
    renderFeed();
});

// Category Tag Click Event Listeners
filterTags.forEach(tag => {
    tag.addEventListener('click', () => {
        // Remove active class from all tags
        filterTags.forEach(t => t.classList.remove('active'));
        
        // Add active class to clicked tag
        tag.classList.add('active');
        
        // Filter feed
        activeFilter = tag.getAttribute('data-filter');
        renderFeed();
    });
});

/* ==========================================================================
   3. Twitter / X Share Composer Modal
   ========================================================================== */

function openTweetModal(group, item) {
    activeTweetItem = { group, item };
    
    // Format initial tweet draft
    updateTweetDraft();
    
    // Open Modal
    tweetModal.classList.add('active');
    tweetText.focus();
}

function closeTweetModal() {
    tweetModal.classList.remove('active');
    activeTweetItem = null;
}

// Recompute the tweet content based on options checkboxes
function updateTweetDraft() {
    if (!activeTweetItem) return;

    const { group, item } = activeTweetItem;
    const date = group.date;
    const type = item.type;
    const rawText = stripHtml(item.html);
    
    // Core text composition
    let prefix = `BigQuery Release (${date}) [${type}]:\n`;
    let suffix = '';
    
    if (optHashtags.checked) {
        suffix += `\n#BigQuery #GoogleCloud`;
    }
    if (optLink.checked && group.link) {
        suffix += `\n${group.link}`;
    }

    // Twitter limit is 280 characters. Let's calculate budget for the main description text
    const fixedLength = prefix.length + suffix.length;
    const maxDescLength = 280 - fixedLength - 4; // -4 for "..." and spacing
    
    let descriptionText = rawText.trim();
    if (descriptionText.length > maxDescLength) {
        descriptionText = descriptionText.substring(0, maxDescLength) + '...';
    }

    tweetText.value = `${prefix}${descriptionText}${suffix}`;
    
    // Update character counters
    handleTextChange();
}

// Handle dynamic character count progress indicator
function handleTextChange() {
    const text = tweetText.value;
    const count = text.length;
    const remaining = 280 - count;
    
    charCount.textContent = remaining;

    // Update colors based on limits
    if (remaining < 0) {
        charCount.className = 'char-count error';
        charProgressBar.style.stroke = 'var(--accent-red)';
        btnPostTweet.disabled = true;
    } else if (remaining <= 20) {
        charCount.className = 'char-count warning';
        charProgressBar.style.stroke = 'var(--accent-orange)';
        btnPostTweet.disabled = false;
    } else {
        charCount.className = 'char-count';
        charProgressBar.style.stroke = 'var(--accent-twitter)';
        btnPostTweet.disabled = false;
    }

    // Circular Progress Ring animation
    const progress = Math.min(count / 280, 1);
    const strokeDashoffset = ringCircumference - (progress * ringCircumference);
    charProgressBar.style.strokeDashoffset = strokeDashoffset;
}

// Trigger X Web Intent for tweeting
function postToTwitter() {
    const text = tweetText.value;
    const encodedText = encodeURIComponent(text);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    closeTweetModal();
    showToast('Redirected to X to publish your post!', 'success');
}

// Event Bindings for Tweet Modal
tweetText.addEventListener('input', handleTextChange);
optHashtags.addEventListener('change', updateTweetDraft);
optLink.addEventListener('change', updateTweetDraft);
btnPostTweet.addEventListener('click', postToTwitter);
btnCancelTweet.addEventListener('click', closeTweetModal);
btnCloseModal.addEventListener('click', closeTweetModal);

// Close modal when clicking outside card area
tweetModal.addEventListener('click', (e) => {
    if (e.target === tweetModal) {
        closeTweetModal();
    }
});

/* ==========================================================================
   4. Toast Notifications System
   ========================================================================== */

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    // Set appropriate icon
    let iconClass = 'fa-solid fa-circle-info';
    if (type === 'success') iconClass = 'fa-solid fa-circle-check';
    else if (type === 'warning') iconClass = 'fa-solid fa-circle-exclamation';
    else if (type === 'error') iconClass = 'fa-solid fa-circle-xmark';
    
    toast.innerHTML = `
        <i class="${iconClass}"></i>
        <div class="toast-message">${message}</div>
        <button class="toast-close"><i class="fa-solid fa-xmark"></i></button>
    `;
    
    // Close button listener
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
        toast.style.animation = 'slideOut 0.3s forwards ease-in-out';
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    });
    
    container.appendChild(toast);
    
    // Auto remove after 4.5 seconds
    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.animation = 'slideOut 0.3s forwards ease-in-out';
            toast.addEventListener('animationend', () => {
                toast.remove();
            });
        }
    }, 4500);
}

// CSS Injection for dynamic Toast slideOut
const styleSheet = document.createElement("style");
styleSheet.innerText = `
    @keyframes slideOut {
        to { transform: translateX(120%); opacity: 0; }
    }
`;
document.head.appendChild(styleSheet);

/* ==========================================================================
   5. CSV Export Utility
   ========================================================================== */

function exportToCSV() {
    if (releasesData.length === 0) {
        showToast('No data to export.', 'warning');
        return;
    }
    
    let csvRows = [];
    csvRows.push(['Date', 'Type', 'Content', 'Link']);
    
    let exportCount = 0;
    releasesData.forEach(group => {
        group.items.forEach(item => {
            const matchesCategory = (activeFilter === 'all') || (item.type.toLowerCase() === activeFilter.toLowerCase());
            const plainText = stripHtml(item.html);
            const matchesSearch = searchKeyword === '' || 
                                 plainText.toLowerCase().includes(searchKeyword) || 
                                 item.type.toLowerCase().includes(searchKeyword);
            
            if (matchesCategory && matchesSearch) {
                csvRows.push([group.date, item.type, plainText.trim(), group.link]);
                exportCount++;
            }
        });
    });
    
    if (exportCount === 0) {
        showToast('No filtered items to export.', 'warning');
        return;
    }
    
    const csvContent = csvRows.map(row => 
        row.map(val => `"${val.replace(/"/g, '""')}"`).join(',')
    ).join('\r\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bigquery_release_notes_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast(`Exported ${exportCount} items to CSV.`, 'success');
}

/* ==========================================================================
   6. Theme Switcher Utility
   ========================================================================== */

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    
    if (savedTheme === 'light') {
        checkboxTheme.checked = true;
        document.body.classList.add('light-theme');
        themeDarkIcon.classList.remove('active');
        themeLightIcon.classList.add('active');
    } else {
        checkboxTheme.checked = false;
        document.body.classList.remove('light-theme');
        themeDarkIcon.classList.add('active');
        themeLightIcon.classList.remove('active');
    }
}

checkboxTheme.addEventListener('change', (e) => {
    if (e.target.checked) {
        document.body.classList.add('light-theme');
        themeDarkIcon.classList.remove('active');
        themeLightIcon.classList.add('active');
        localStorage.setItem('theme', 'light');
        showToast('Light theme enabled.', 'info');
    } else {
        document.body.classList.remove('light-theme');
        themeDarkIcon.classList.add('active');
        themeLightIcon.classList.remove('active');
        localStorage.setItem('theme', 'dark');
        showToast('Dark theme enabled.', 'info');
    }
});

/* ==========================================================================
   7. App Startup Initialization
   ========================================================================== */

btnRefresh.addEventListener('click', () => fetchReleases(true));
btnExport.addEventListener('click', exportToCSV);

// Initial load on page mount
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleases(false);
});
