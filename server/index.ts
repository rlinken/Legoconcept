import express, { type Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { storage } from "./storage";
import cookieParser from "cookie-parser";
import cors from "cors";
import { ensureDbTables } from "./utils/db-init";

// Get the directory path in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create Express app with enhanced configuration for Replit environment
const app = express();

// Explicitly trust the Replit proxy
app.set("trust proxy", true);

// Configure CORS for Replit environment with detailed setup for cookie persistence
const corsOptions = {
  origin: ['https://' + process.env.REPL_SLUG + '.' + process.env.REPL_OWNER + '.repl.co', 'https://' + process.env.REPLIT_SLUG + '-' + process.env.REPL_OWNER + '.replit.app', 'https://' + process.env.REPL_SLUG + '.' + process.env.REPL_OWNER + '.repl.dev', true], // Allow Replit domains and all origins in development
  credentials: true, // Critical for cookie handling
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Cookie', 'X-CSRF-Token'],
  exposedHeaders: ['Set-Cookie', 'Content-Type', 'Content-Length', 'ETag', 'Date'], // Expose cookie headers
  maxAge: 86400 // Cache preflight requests for 24 hours
};

// Apply CORS with options
app.use(cors(corsOptions));

// Add specific headers to help with cookie handling in Replit
app.use((req, res, next) => {
  // Using a wildcard origin isn't secure for production, but useful for debugging
  // In production, we would set the specific domain here
  const origin = req.get('origin') || req.headers.origin || '';
  
  if (origin) {
    // For each request, make sure the specific origin is allowed
    res.header('Access-Control-Allow-Origin', origin);
  }
  
  // Critical for cookie-based authentication
  res.header('Access-Control-Allow-Credentials', 'true');
  
  // For security in Replit environment
  res.header('X-Content-Type-Options', 'nosniff');
  
  next();
});

// Middleware for parsing JSON and form data
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser()); // Add cookie parsing

// Serve static files from the public directory
app.use('/static', express.static(path.join(__dirname, '../client/public')));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  try {
    // Initialize database with sample data if needed
    await storage.initializeData();
    
    // Ensure all required database tables exist
    await ensureDbTables();
    
    log("Database initialized successfully");
    
    const server = await registerRoutes(app);

    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";

      res.status(status).json({ message });
      console.error(err);
    });

    // importantly only setup vite in development and after
    // setting up all the other routes so the catch-all route
    // doesn't interfere with the other routes
    if (app.get("env") === "development") {
      await setupVite(app, server);
    } else {
      serveStatic(app);
    }

    // ALWAYS serve the app on port 5000
    // this serves both the API and the client
    const port = 5000;
    server.listen({
      port,
      host: "0.0.0.0",
      reusePort: true,
    }, () => {
      log(`serving on port ${port}`);
    });
  } catch (error) {
    console.error("Error during startup:", error);
    process.exit(1);
  }
})();
