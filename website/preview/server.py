#!/usr/bin/env python3
"""
Marketing website preview server for BrickTrax.
Serves static files from the website directory.
"""

import http.server
import socketserver
import os
import sys
from pathlib import Path
import mimetypes

# Add missing mime types
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("font/woff", ".woff")
mimetypes.add_type("font/ttf", ".ttf")

PORT = 8080
WEBSITE_ROOT = str(Path(__file__).parent.parent.absolute())

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEBSITE_ROOT, **kwargs)
    
    def log_message(self, format, *args):
        """Custom log messages"""
        sys.stdout.write(f"[{self.log_date_time_string()}] {args[0]} {args[1]} {args[2]}\n")
        sys.stdout.flush()
    
    def end_headers(self):
        """Add CORS headers"""
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET")
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()
    
    def do_GET(self):
        """Handle GET requests"""
        # If path is a directory, try to serve index.html
        if self.path.endswith('/'):
            self.path = f"{self.path}index.html"
        elif self.path == '':
            self.path = '/index.html'
        
        # Handle request normally
        return super().do_GET()

def run_server():
    """Run the HTTP server"""
    httpd = socketserver.TCPServer(("", PORT), Handler)
    print(f"""
===================================
BrickTrax Marketing Website Preview
===================================
Server running at: http://localhost:{PORT}
Website root: {WEBSITE_ROOT}
===================================
Press Ctrl+C to stop the server
""")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        httpd.server_close()

if __name__ == "__main__":
    run_server()