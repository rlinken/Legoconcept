import { Request, Response, NextFunction } from "express";
import { db } from "../db";
import { users, adminLogs } from "../../shared/schema";
import { eq } from "drizzle-orm";

/**
 * Middleware to check if a user is an admin
 * @param req Express request object
 * @param res Express response object
 * @param next Express next function
 */
export const isAdmin = async (req: Request, res: Response, next: NextFunction) => {
  // Check session-based authentication first
  if (req.user && req.user.id) {
    try {
      const user = await db.query.users.findFirst({
        where: eq(users.id, req.user.id),
      });

      if (!user || !user.isAdmin) {
        return res.status(403).json({ error: "Access denied. Admin privileges required." });
      }

      // Add admin info to the request
      req.admin = {
        id: user.id,
        username: user.username
      };

      // Log admin access
      await logAdminAction(user.id, "admin_access", null, null, req);

      next();
      return;
    } catch (error) {
      console.error("Admin authentication error:", error);
      return res.status(500).json({ error: "Admin authentication failed" });
    }
  }

  // If no session, check for token-based auth - exactly like in auth.ts
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: "Invalid authentication token" });
  }

  try {
    // Use same Base64 token decoding as auth.ts
    const decodedToken = Buffer.from(token, 'base64').toString('utf-8');
    const [userId, username, timestamp] = decodedToken.split(':');
    
    // Basic validation - token format, timestamp not too old (30 days)
    if (!userId || !username || !timestamp) {
      return res.status(401).json({ error: "Invalid token format" });
    }
    
    const tokenAge = Date.now() - parseInt(timestamp);
    if (tokenAge > 30 * 24 * 60 * 60 * 1000) { // 30 days
      console.log(`Token expired for admin user ${username} - age: ${tokenAge}ms`);
      return res.status(401).json({ error: "Token expired" });
    }
    
    // Lookup the user in the database
    const user = await db.query.users.findFirst({
      where: eq(users.id, parseInt(userId)),
    });

    if (!user || !user.isAdmin) {
      return res.status(403).json({ error: "Access denied. Admin privileges required." });
    }

    // Verify username matches the token
    if (user.username !== username) {
      return res.status(401).json({ error: "Invalid token credentials" });
    }

    // Add admin info to the request
    req.admin = {
      id: user.id,
      username: user.username
    };

    // Log admin access
    await logAdminAction(user.id, "admin_token_access", null, null, req);
    console.log(`Admin authenticated via token: ${username} (ID: ${userId})`);

    next();
  } catch (error) {
    console.error("Token authentication error:", error);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

/**
 * Temporary simple permission check 
 * This will be replaced with role-based permissions later
 */
export const hasPermission = (requiredPermissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.admin) {
      return res.status(403).json({ error: "Access denied. Admin privileges required." });
    }
    
    // For now, all admins have all permissions
    next();
  };
};

/**
 * Logs an admin action
 * @param adminId Admin user ID
 * @param action The action performed
 * @param entityType Optional entity type
 * @param entityId Optional entity ID
 * @param req The request object (for IP and user agent)
 * @param details Optional additional details
 */
export const logAdminAction = async (
  adminId: number,
  action: string,
  entityType: string | null,
  entityId: number | null,
  req: Request,
  details: any = {}
) => {
  try {
    await db.insert(adminLogs).values({
      adminId,
      action,
      entityType,
      entityId,
      details,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"] || null
    });
  } catch (error) {
    console.error("Error logging admin action:", error);
  }
};

// Extend Express Request interface to include admin property
declare global {
  namespace Express {
    interface Request {
      admin?: {
        id: number;
        username: string;
      };
    }
  }
}