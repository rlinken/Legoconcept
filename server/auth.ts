import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";

// Interface for token-based authentication as a fallback
interface AuthToken {
  userId: number;
  username: string;
  timestamp: number;
}

declare global {
  namespace Express {
    interface User extends SelectUser {
      username: string;
      id: number;
      password: string;
    }
  }
}

const scryptAsync = promisify(scrypt);

// Hash a password with a random salt
async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

// Verify a password against a stored hashed password
async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  // Enhanced session configuration specifically tuned for Replit environment
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "bricktrax-super-secure-session-key-much-longer-than-before",
    resave: true, // Ensures session is always saved back to store
    saveUninitialized: true, // Sets cookie for all users (even unauthenticated)
    store: storage.sessionStore,
    cookie: {
      secure: true, // Must be true when sameSite is 'none', even in development
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
      httpOnly: true, // Prevents JavaScript access to cookie
      sameSite: "none", // Using 'none' for cross-site requests to work properly in Replit's environment
      path: "/", // Available on all paths
      domain: undefined // Let browser use the current domain
    },
    name: "connect.sid", // Use default Express session name for better compatibility
    rolling: true, // Reset expiration on each request
    proxy: true, // Trust the proxy headers (important for Replit)
  };
  
  // Log session configuration
  console.log("Session configuration:", {
    secret: sessionSettings.secret ? "Set (hidden)" : "Not set",
    resave: sessionSettings.resave,
    saveUninitialized: sessionSettings.saveUninitialized,
    store: !!sessionSettings.store ? "Using PostgreSQL store" : "No store configured",
    cookie: {
      secure: sessionSettings.cookie?.secure,
      maxAge: sessionSettings.cookie?.maxAge,
      httpOnly: sessionSettings.cookie?.httpOnly,
      sameSite: sessionSettings.cookie?.sameSite,
      path: sessionSettings.cookie?.path,
    },
    name: sessionSettings.name,
    rolling: sessionSettings.rolling,
  });

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());
  
  // Middleware for token-based auth fallback
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    // Skip if user is already authenticated through normal session
    if (req.isAuthenticated()) {
      return next();
    }
    
    // Look for a token in the Authorization header (Bearer token)
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }
    
    try {
      const token = authHeader.split(' ')[1];
      
      // Decode and validate the token
      const decodedToken = Buffer.from(token, 'base64').toString('utf-8');
      const [userId, username, timestamp] = decodedToken.split(':');
      
      // Basic validation - token format, timestamp not too old (30 days)
      if (!userId || !username || !timestamp) {
        return next();
      }
      
      const tokenAge = Date.now() - parseInt(timestamp);
      if (tokenAge > 30 * 24 * 60 * 60 * 1000) { // 30 days
        console.log(`Token expired for user ${username} - age: ${tokenAge}ms`);
        return next();
      }
      
      // Lookup the user in the database
      const user = await storage.getUser(parseInt(userId));
      
      // Verify the token matches our expected format
      if (user && user.username === username) {
        console.log(`Using fallback token auth for user ${username} (ID: ${userId})`);
        
        // Attach the user to the request just like Passport would do
        req.user = user;
        
        // Set a flag indicating fallback auth was used
        (req as any).usingFallbackAuth = true;
        
        return next();
      }
    } catch (error) {
      console.error('Token auth error:', error);
    }
    
    next();
  });

  // Configure Passport local strategy with enhanced logging
  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        console.log(`Authentication attempt for user: ${username}`);
        
        // Check if username is provided and normalize it
        if (!username || typeof username !== 'string') {
          console.log("Invalid username format provided");
          return done(null, false, { message: "Invalid username or password" });
        }
        
        const normalizedUsername = username.trim().toLowerCase();
        if (!normalizedUsername) {
          console.log("Empty username provided");
          return done(null, false, { message: "Username is required" });
        }
        
        // Get user and verify credentials
        const user = await storage.getUserByUsername(normalizedUsername);
        
        if (!user) {
          console.log(`User not found: ${normalizedUsername}`);
          return done(null, false, { message: "Invalid username or password" });
        }
        
        const isPasswordValid = await comparePasswords(password, user.password);
        if (!isPasswordValid) {
          console.log(`Invalid password for user: ${normalizedUsername}`);
          return done(null, false, { message: "Invalid username or password" });
        }
        
        console.log(`Authentication successful for user: ${normalizedUsername}`);
        return done(null, user);
      } catch (err) {
        console.error("Authentication error:", err);
        return done(err);
      }
    }),
  );

  // Serialize/deserialize user for session with better error handling
  passport.serializeUser((user, done) => {
    console.log(`Serializing user: ${user.username} (ID: ${user.id})`);
    done(null, user.id);
  });
  
  passport.deserializeUser(async (id: number, done) => {
    try {
      console.log(`Deserializing user ID: ${id}`);
      const user = await storage.getUser(id);
      
      if (!user) {
        console.log(`User with ID ${id} not found during deserialization`);
        return done(null, false);
      }
      
      done(null, user);
    } catch (err) {
      console.error(`Error deserializing user ID ${id}:`, err);
      done(err);
    }
  });

  // Register user route with enhanced validation
  app.post("/api/register", async (req, res, next) => {
    try {
      console.log("Registration attempt:", { 
        username: req.body.username, 
        email: req.body.email, 
        name: req.body.name 
      });
      
      // Basic validation
      if (!req.body.username || !req.body.password) {
        return res.status(400).json({
          error: "Username and password are required"
        });
      }
      
      // Username format validation
      const username = req.body.username.trim();
      if (username.length < 3 || username.length > 30) {
        return res.status(400).json({
          error: "Username must be between 3 and 30 characters"
        });
      }

      // Check if user already exists
      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        console.log(`Registration failed: Username ${username} already exists`);
        return res.status(400).json({
          error: "Username already exists"
        });
      }

      // Password strength validation
      if (req.body.password.length < 6) {
        return res.status(400).json({
          error: "Password must be at least 6 characters long"
        });
      }

      // Hash password and create user
      const hashedPassword = await hashPassword(req.body.password);
      const user = await storage.createUser({
        ...req.body,
        username: username,
        password: hashedPassword,
      });

      console.log(`User registered successfully: ${username} (ID: ${user.id})`);

      // Log the user in automatically
      req.login(user, (err) => {
        if (err) {
          console.error("Error logging in after registration:", err);
          return next(err);
        }
        
        // Remove sensitive info before sending response
        const { password, ...userWithoutPassword } = user;
        res.status(201).json(userWithoutPassword);
      });
    } catch (error) {
      console.error("Registration error:", error);
      next(error);
    }
  });

  // Login route with improved session handling and debugging
  app.post("/api/login", (req, res, next) => {
    console.log("Login attempt for:", req.body.username);
    
    // Basic validation with enhanced logging
    if (!req.body.username || !req.body.password) {
      console.log("Login rejected: Missing credentials");
      return res.status(400).json({ error: "Username and password are required" });
    }
    
    // Regenerate session before login to prevent session fixation
    req.session.regenerate((regenerateErr) => {
      if (regenerateErr) {
        console.error("Session regeneration error:", regenerateErr);
        // Continue with authentication despite regeneration error
      }
      
      passport.authenticate("local", (err: any, user: Express.User | false, info: { message: string } | undefined) => {
        if (err) {
          console.error("Login authentication error:", err);
          return next(err);
        }
        
        if (!user) {
          console.log(`Login failed for ${req.body.username}: ${info?.message || "Invalid credentials"}`);
          return res.status(401).json({ error: info?.message || "Invalid credentials" });
        }
        
        // Log session state before login
        console.log("Session before login:", {
          id: req.sessionID,
          cookie: req.session?.cookie
        });
        
        req.login(user, (loginErr) => {
          if (loginErr) {
            console.error("Session creation error:", loginErr);
            return next(loginErr);
          }
          
          console.log(`User logged in successfully: ${user.username} (ID: ${user.id})`);
          
          // Store essential user info directly in session (as a backup)
          // Using type assertion to avoid TypeScript errors with custom session properties
          (req.session as any).userId = user.id;
          (req.session as any).username = user.username;
          
          // Explicitly save the session with retry logic
          const saveSession = (attempts = 0) => {
            req.session.save((saveErr) => {
              if (saveErr) {
                console.error(`Session save error (attempt ${attempts + 1}):`, saveErr);
                
                // Retry session save up to 2 times
                if (attempts < 2) {
                  console.log(`Retrying session save (attempt ${attempts + 2})...`);
                  setTimeout(() => saveSession(attempts + 1), 100);
                  return;
                }
                
                console.error("Failed to save session after multiple attempts");
                return next(saveErr);
              }
              
              // Log final session state
              console.log(`Session created with ID: ${req.sessionID}`);
              
              // Use type assertions to access custom session properties
              const sessionData = req.session as any;
              console.log("Session data:", {
                id: req.sessionID,
                passport: sessionData.passport,
                userId: sessionData.userId,
                cookie: req.session.cookie
              });
              
              // Check if session was properly saved
              if (!sessionData.passport || !sessionData.passport.user) {
                console.warn("Session saved but passport user data is missing!");
              }
              
              // Send Set-Cookie header explicitly to reinforce cookie setting
              // When using SameSite=None, Secure must be true (even in development)
              res.setHeader('Set-Cookie', [
                `connect.sid=${req.sessionID}; Path=/; HttpOnly; Max-Age=${60 * 60 * 24 * 30}; SameSite=None; Secure`
              ]);
              
              // Remove sensitive info before sending response
              const { password, ...userWithoutPassword } = user;
              return res.json(userWithoutPassword);
            });
          };
          
          // Start the session save process
          saveSession();
        });
      })(req, res, next);
    });
  });

  // Logout route with improved response handling and reliability
  app.post("/api/logout", (req, res, next) => {
    if (!req.isAuthenticated()) {
      console.log("Logout attempt when not logged in");
      return res.status(200).json({ message: "Not logged in" });
    }
    
    const username = req.user.username;
    const userId = req.user.id;
    
    console.log(`Processing logout for: ${username} (ID: ${userId})`);
    
    // First destroy the session completely
    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        console.error("Session destruction error:", destroyErr);
        // Continue with logout even if session destruction fails
      }
      
      // Then logout the user
      req.logout((err) => {
        if (err) {
          console.error("Logout error:", err);
          return next(err);
        }
        
        console.log(`User logged out successfully: ${username} (ID: ${userId})`);
        
        // Clear any cookies that might be lingering - match the cookie name used in login
        res.clearCookie('connect.sid');
        
        // Also clear any other session cookies that might exist
        res.clearCookie('bricktrax_sid');
        res.status(200).json({ message: "Logged out successfully" });
      });
    });
  });

  // Current user route with improved error details and fallback auth support
  app.get("/api/user", (req, res) => {
    // User can be authenticated via session or fallback token
    const isUsingFallbackAuth = (req as any).usingFallbackAuth === true;
    const isAuthenticated = req.isAuthenticated() || isUsingFallbackAuth;
    
    if (!isAuthenticated) {
      console.log("Unauthorized user request");
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    try {
      // Verify user exists - should always be true if we're here
      if (!req.user) {
        console.error("User is authenticated but req.user is undefined");
        return res.status(500).json({ error: "User data missing" });
      }
      
      // Determine auth method for logging
      const authMethod = isUsingFallbackAuth ? "token fallback" : "session";
      console.log(`Current user request (${authMethod}): ${req.user.username} (ID: ${req.user.id})`);
      
      // Remove sensitive info before sending response
      const { password, ...userWithoutPassword } = req.user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error in /api/user route:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Session check route for health monitoring
  app.get("/api/auth/status", (req, res) => {
    // Check for both session and fallback auth
    const isUsingFallbackAuth = (req as any).usingFallbackAuth === true;
    const isAuthenticated = req.isAuthenticated() || isUsingFallbackAuth;
    
    res.json({
      authenticated: isAuthenticated,
      authMethod: isUsingFallbackAuth ? "token" : (req.isAuthenticated() ? "session" : "none"),
      sessionID: req.sessionID,
      session: req.session ? {
        cookie: req.session.cookie,
        // Include basic session health info without accessing non-existent properties
        active: !!req.session.id,
        expiry: req.session.cookie?.expires,
      } : null,
      user: req.user ? {
        id: req.user.id,
        username: req.user.username,
      } : null
    });
  });
}