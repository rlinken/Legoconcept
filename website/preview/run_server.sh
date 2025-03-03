#!/bin/bash

# Run the marketing website preview server
echo "Starting BrickTrax Marketing Website Preview Server..."
cd "$(dirname "$0")"

# Use the Python server by default (more reliable for workflow)
if [ "$1" == "--node" ]; then
  # Use Node.js server if explicitly requested
  node start-preview.js
else
  # Use Python server (default)
  python3 server.py
fi