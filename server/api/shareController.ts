import { Request, Response } from "express";
import { storage } from "../storage";
import crypto from "crypto";
import { db } from "../db";
import { collectionShares } from "@shared/schema";
import { eq } from "drizzle-orm";
import { CollectionItemWithDetails } from "@shared/schema";

/**
 * Generate a shareable snapshot of a user collection
 * @param req Request with userId
 * @param res Response object
 */
export async function generateCollectionShare(req: Request, res: Response) {
  try {
    const userId = parseInt(req.params.userId);
    if (!req.user || (req.user.id !== userId && !req.user.isAdmin)) {
      return res.status(403).json({ error: "Not authorized to share this collection" });
    }

    // Generate a unique share token
    const shareToken = crypto.randomBytes(16).toString("hex");
    
    // Remove any existing share for this user to maintain only one active share per user
    await db.delete(collectionShares).where(eq(collectionShares.userId, userId));
    
    // Create a new share record
    const [share] = await db.insert(collectionShares)
      .values({
        userId,
        shareToken,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7), // 7 days expiry
      })
      .returning();
    
    return res.json({
      shareToken,
      shareUrl: `${req.protocol}://${req.get('host')}/collection/share/${shareToken}`,
      expiresAt: share.expiresAt,
    });
  } catch (error) {
    console.error("Error generating collection share:", error);
    return res.status(500).json({ error: "Failed to generate share" });
  }
}

/**
 * Get a shared collection by token
 * @param req Request with share token
 * @param res Response object
 */
export async function getSharedCollection(req: Request, res: Response) {
  try {
    const { shareToken } = req.params;
    
    // Get the share record
    const [share] = await db.select()
      .from(collectionShares)
      .where(eq(collectionShares.shareToken, shareToken));
    
    if (!share) {
      return res.status(404).json({ error: "Share not found" });
    }
    
    // Check if the share has expired
    if (share.expiresAt < new Date()) {
      return res.status(410).json({ error: "Share has expired" });
    }
    
    // Get the user's collection
    const collection = await storage.getUserCollections(share.userId);
    
    // Get user info without sensitive details
    const user = await storage.getUser(share.userId);
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    // Prepare a clean user object without sensitive information
    const { password, email, stripeAccountId, ...safeUser } = user;
    
    // Prepare the response with collection stats
    let totalRetailValue = 0;
    let totalCurrentValue = 0;
    
    collection.forEach(item => {
      totalRetailValue += item.legoSet.retailPrice;
      totalCurrentValue += item.legoSet.currentValue;
    });
    
    const roi = totalRetailValue > 0 
      ? ((totalCurrentValue - totalRetailValue) / totalRetailValue) * 100 
      : 0;
    
    return res.json({
      collection,
      user: safeUser,
      stats: {
        totalSets: collection.length,
        totalRetailValue,
        totalCurrentValue,
        roi,
      },
      share: {
        createdAt: share.createdAt,
        expiresAt: share.expiresAt,
      }
    });
  } catch (error) {
    console.error("Error retrieving shared collection:", error);
    return res.status(500).json({ error: "Failed to retrieve shared collection" });
  }
}

/**
 * Revoke a collection share
 * @param req Request with userId
 * @param res Response object
 */
export async function revokeCollectionShare(req: Request, res: Response) {
  try {
    const userId = parseInt(req.params.userId);
    if (!req.user || (req.user.id !== userId && !req.user.isAdmin)) {
      return res.status(403).json({ error: "Not authorized to revoke this share" });
    }
    
    // Delete the share record
    await db.delete(collectionShares).where(eq(collectionShares.userId, userId));
    
    return res.json({ message: "Share revoked successfully" });
  } catch (error) {
    console.error("Error revoking collection share:", error);
    return res.status(500).json({ error: "Failed to revoke share" });
  }
}

/**
 * Check if a user has an active collection share
 * @param req Request with userId
 * @param res Response object
 */
export async function getActiveCollectionShare(req: Request, res: Response) {
  try {
    const userId = parseInt(req.params.userId);
    if (!req.user || (req.user.id !== userId && !req.user.isAdmin)) {
      return res.status(403).json({ error: "Not authorized to check this share" });
    }
    
    // Get the share record
    const [share] = await db.select()
      .from(collectionShares)
      .where(eq(collectionShares.userId, userId));
    
    if (!share || share.expiresAt < new Date()) {
      return res.json({ active: false });
    }
    
    return res.json({
      active: true,
      shareToken: share.shareToken,
      shareUrl: `${req.protocol}://${req.get('host')}/collection/share/${share.shareToken}`,
      expiresAt: share.expiresAt,
    });
  } catch (error) {
    console.error("Error checking collection share:", error);
    return res.status(500).json({ error: "Failed to check share status" });
  }
}