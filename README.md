# BigQuery Release Pulse

BigQuery Release Pulse is a modern, responsive Flask-based web application that aggregates, parses, and formats the official Google Cloud BigQuery release notes into an interactive, shareable dashboard. 

## Features

- **Automated Feed Parsing**: Fetches the official GCP Atom feed and programmatically splits combined daily updates into individual, easy-to-read release cards.
- **Dynamic Search & Filtering**: Real-time client-side search by keyword and category filters (Features, Issues, Deprecations, Changes, General).
- **Interactive Twitter / X Sharing**: Includes a custom-built composer modal featuring a live character counter, SVG progress ring, and toggleable hashtags or original links.
- **Visual Design**: Sleek dark-mode interface built with CSS glassmorphism, responsive grid systems, animated glow effects, and skeleton load shimmers.
- **Failover Cache Protection**: In-memory caching ensures the application remains functional with historical data during network timeouts or GCP outages.

## Tech Stack

- **Backend**: Python, Flask, Requests
- **Frontend**: Vanilla HTML5, Vanilla CSS3, Vanilla JavaScript
- **Icons**: FontAwesome, Google Fonts (Inter, Outfit, JetBrains Mono)
- **Deployment & Versioning**: Git & GitHub

## Getting Started

Follow these steps to set up and run the project locally on your machine.

### Prerequisites

Make sure you have Python 3.8 or higher installed.

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/krishnachaitanya9984/BigQ-event-talks-app.git
   cd BigQ-event-talks-app
   ```

2. **Create and activate a virtual environment**:
   - **Windows (PowerShell)**:
     ```powershell
     python -m venv .venv
     .venv\Scripts\Activate.ps1
     ```
   - **macOS/Linux**:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install dependencies**:
   ```bash
   pip install Flask requests
   ```

### Running the Application

1. **Start the Flask server**:
   ```bash
   python app.py
   ```

2. **Access the application**:
   Open your browser and navigate to **[http://127.0.0.1:5000](http://127.0.0.1:5000)**.

## Project Structure

```text
├── static/
│   ├── css/
│   │   └── style.css      # Core styles & dark-mode variables
│   └── js/
│       └── app.js         # AJAX fetching, filtering, and modal logic
├── templates/
│   └── index.html         # Main dashboard template HTML
├── .gitignore             # Git ignored files & environments
├── app.py                 # Flask server & XML parsing engine
└── README.md              # Project documentation
```

## License

This project is open-source and available under the [MIT License](LICENSE).
