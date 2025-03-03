# BrickTrax Marketing Website Preview Server

This directory contains tools to run a local preview server for the BrickTrax marketing website.

## Usage

There are two ways to run the preview server:

### 1. Using the shell script (recommended)

```
./run_server.sh
```

This will start the server and make the marketing website available at http://localhost:8080

### 2. Running the Node.js script directly

```
node start-preview.js
```

## Features

- Serves static files from the website directory
- Supports all static assets (HTML, CSS, JS, images, etc.)
- Automatically serves index.html for directory requests
- Provides proper MIME types for all file extensions

## Development

If you make changes to the marketing website files, the changes will be immediately available by refreshing the browser - no need to restart the server.

## Troubleshooting

If you encounter any issues:

1. Make sure no other service is using port 8080
2. Check that file paths in HTML, CSS, and JS files are correct
3. Verify that all assets are in the expected directories
4. Restart the server if needed

For any persistent issues, please contact the development team.