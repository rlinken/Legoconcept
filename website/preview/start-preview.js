// Marketing website preview server using Node.js
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 8080;
const WEBSITE_ROOT = path.join(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf'
};

const server = http.createServer((req, res) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  
  // Parse URL and normalize the path
  let requestPath = req.url;
  
  // Add index.html to path if needed
  if (requestPath === '/' || requestPath === '') {
    requestPath = '/index.html';
  }
  
  // Resolve the file path
  const filePath = path.join(WEBSITE_ROOT, requestPath);
  
  // Check if file exists
  fs.access(filePath, fs.constants.F_OK, (err) => {
    if (err) {
      // File doesn't exist, check if it's a directory
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        // Try index.html in the directory
        const indexPath = path.join(filePath, 'index.html');
        if (fs.existsSync(indexPath)) {
          serveFile(indexPath, res);
          return;
        }
      }
      
      // Handle 404
      res.writeHead(404, { 'Content-Type': 'text/html' });
      res.end('<h1>404 Not Found</h1><p>The requested resource could not be found.</p>');
      return;
    }
    
    // File exists, serve it
    serveFile(filePath, res);
  });
});

function serveFile(filePath, res) {
  // Determine the content type based on file extension
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  
  // Read the file
  fs.readFile(filePath, (err, content) => {
    if (err) {
      // Error reading file
      res.writeHead(500, { 'Content-Type': 'text/html' });
      res.end('<h1>500 Internal Server Error</h1><p>Error reading file</p>');
      return;
    }
    
    // Serve the file with proper content type
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

server.listen(PORT, () => {
  console.log(`
===================================
Marketing Website Preview Server
===================================
The server is running at http://localhost:${PORT}

• Access the marketing site by opening: http://localhost:${PORT}
• The website directory: ${WEBSITE_ROOT}
===================================
  `);
});