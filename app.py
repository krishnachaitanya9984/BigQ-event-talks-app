import re
import logging
import requests
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

# In-memory cache for fallback in case of rate limits or offline network
FEED_CACHE = {
    "data": None,
    "last_fetched": None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_release_notes(xml_content):
    """
    Parses the BigQuery Release Notes Atom Feed and splits entries into individual release items.
    """
    root = ET.fromstring(xml_content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    parsed_entries = []
    
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns)
        updated = entry.find('atom:updated', ns)
        link_elem = entry.find('atom:link', ns)
        content_elem = entry.find('atom:content', ns)
        
        date_str = title.text if title is not None else "Unknown Date"
        updated_str = updated.text if updated is not None else ""
        link_str = link_elem.attrib.get('href', '') if link_elem is not None else ""
        raw_html = content_elem.text if content_elem is not None else ""
        
        # Split raw HTML into individual items by <h3> tags
        # BigQuery release notes use <h3>Feature</h3>, <h3>Issue</h3>, etc.
        matches = list(re.finditer(r'<h3>(.*?)</h3>', raw_html))
        items = []
        
        if not matches:
            # Fallback if no <h3> tags are found, treat the whole content as one general update
            if raw_html.strip():
                items.append({
                    "type": "General",
                    "html": raw_html.strip()
                })
        else:
            for i in range(len(matches)):
                change_type = matches[i].group(1).strip()
                start_pos = matches[i].end()
                end_pos = matches[i+1].start() if i + 1 < len(matches) else len(raw_html)
                item_html = raw_html[start_pos:end_pos].strip()
                items.append({
                    "type": change_type,
                    "html": item_html
                })
        
        if items:
            parsed_entries.append({
                "date": date_str,
                "updated": updated_str,
                "link": link_str,
                "items": items
            })
            
    return parsed_entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        # Fetch fresh data with a timeout to avoid hanging
        response = requests.get(FEED_URL, timeout=10)
        
        if response.status_code == 200:
            parsed_data = parse_release_notes(response.content)
            
            # Update cache
            FEED_CACHE["data"] = parsed_data
            FEED_CACHE["last_fetched"] = response.headers.get('Date', 'Just now')
            
            return jsonify({
                "status": "success",
                "source": "network",
                "releases": parsed_data
            })
        else:
            logger.warning(f"Failed to fetch feed, status code: {response.status_code}")
            if FEED_CACHE["data"] is not None:
                return jsonify({
                    "status": "warning",
                    "source": "cache",
                    "message": f"Could not fetch latest updates (HTTP {response.status_code}). Serving cached copy.",
                    "releases": FEED_CACHE["data"]
                })
            else:
                return jsonify({
                    "status": "error",
                    "message": f"Failed to fetch release notes (HTTP {response.status_code})."
                }), response.status_code
                
    except Exception as e:
        logger.error(f"Error occurred: {str(e)}")
        if FEED_CACHE["data"] is not None:
            return jsonify({
                "status": "warning",
                "source": "cache",
                "message": f"Network error: {str(e)}. Serving cached copy.",
                "releases": FEED_CACHE["data"]
            })
        else:
            return jsonify({
                "status": "error",
                "message": f"An error occurred while fetching release notes: {str(e)}"
            }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
