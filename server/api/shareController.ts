import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { storage } from "../storage";
import { insertCollectionShareSchema } from "@shared/schema";
import { add, format } from "date-fns";

/**
 * Generate a shareable snapshot of a user collection
 * @param req Request with userId
 * @param res Response object
 */
export async function generateCollectionShare(req: Request, res: Response) {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    
    // Check if user exists
    const user = await storage.getUser(Number(userId));
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    // Check if there's already an active share for this user
    const activeShare = await storage.getActiveCollectionShare(Number(userId));
    
    if (activeShare) {
      // Return the existing share info
      const shareUrl = `${req.protocol}://${req.get('host')}/collection/share/${activeShare.token}`;
      
      return res.status(200).json({
        active: true,
        token: activeShare.token,
        shareUrl,
        expiresAt: activeShare.expiresAt
      });
    }
    
    // Generate a new share token
    const token = uuidv4();
    // Set expiration to 30 days from now
    const expiresAt = add(new Date(), { days: 30 });
    
    // Insert new share into database
    const share = await storage.createCollectionShare({
      userId: Number(userId),
      token,
      createdAt: new Date().toISOString(),
      expiresAt: expiresAt.toISOString(),
      active: true
    });
    
    const shareUrl = `${req.protocol}://${req.get('host')}/collection/share/${token}`;
    
    return res.status(200).json({
      active: true,
      token,
      shareUrl,
      expiresAt: expiresAt.toISOString()
    });
  } catch (error) {
    console.error("Error generating collection share:", error);
    return res.status(500).json({ error: "Failed to generate collection share" });
  }
}

/**
 * Get a shared collection by token
 * @param req Request with share token
 * @param res Response object
 */
export async function getSharedCollection(req: Request, res: Response) {
  try {
    const { token } = req.params;
    
    if (!token) {
      return res.status(400).json({ error: "Missing share token" });
    }
    
    // Get the share by token
    const share = await storage.getCollectionShareByToken(token);
    
    if (!share || !share.active) {
      return res.status(404).json({ error: "Share not found or inactive" });
    }
    
    // Check if share is expired
    const expiryDate = new Date(share.expiresAt);
    if (expiryDate < new Date()) {
      // Update share to inactive
      await storage.updateCollectionShare(share.id, { active: false });
      return res.status(404).json({ error: "Share link expired" });
    }
    
    // Get the user's collection
    const user = await storage.getUser(share.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    const collection = await storage.getUserCollections(share.userId);
    
    // Calculate collection stats
    const totalSets = collection.length;
    let totalCurrentValue = 0;
    let totalPurchaseValue = 0;
    
    collection.forEach(item => {
      totalCurrentValue += item.legoSet.currentValue || 0;
      totalPurchaseValue += item.purchasePrice || 0;
    });
    
    const roi = totalPurchaseValue > 0 
      ? ((totalCurrentValue - totalPurchaseValue) / totalPurchaseValue) * 100 
      : 0;
    
    // Remove sensitive user data
    const publicUser = {
      id: user.id,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      bio: user.bio
    };
    
    return res.status(200).json({
      share: {
        token: share.token,
        createdAt: share.createdAt,
        expiresAt: share.expiresAt
      },
      user: publicUser,
      collection,
      stats: {
        totalSets,
        totalCurrentValue,
        roi
      }
    });
  } catch (error) {
    console.error("Error getting shared collection:", error);
    return res.status(500).json({ error: "Failed to get shared collection" });
  }
}

/**
 * Revoke a collection share
 * @param req Request with userId
 * @param res Response object
 */
export async function revokeCollectionShare(req: Request, res: Response) {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    
    // Get active share for this user
    const activeShare = await storage.getActiveCollectionShare(Number(userId));
    
    if (!activeShare) {
      return res.status(404).json({ error: "No active share found" });
    }
    
    // Update share to inactive
    await storage.updateCollectionShare(activeShare.id, { active: false });
    
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error revoking collection share:", error);
    return res.status(500).json({ error: "Failed to revoke collection share" });
  }
}

/**
 * Check if a user has an active collection share
 * @param req Request with userId
 * @param res Response object
 */
export async function getActiveCollectionShare(req: Request, res: Response) {
  try {
    const userId = Number(req.params.userId);
    
    if (!userId) {
      return res.status(400).json({ error: "Missing user ID" });
    }
    
    // Get active share for this user
    const activeShare = await storage.getActiveCollectionShare(userId);
    
    if (!activeShare) {
      return res.status(200).json({ active: false });
    }
    
    // Check if share is expired
    const expiryDate = new Date(activeShare.expiresAt);
    if (expiryDate < new Date()) {
      // Update share to inactive
      await storage.updateCollectionShare(activeShare.id, { active: false });
      return res.status(200).json({ active: false });
    }
    
    const shareUrl = `${req.protocol}://${req.get('host')}/collection/share/${activeShare.token}`;
    
    return res.status(200).json({
      active: true,
      token: activeShare.token,
      shareUrl,
      expiresAt: activeShare.expiresAt
    });
  } catch (error) {
    console.error("Error checking active collection share:", error);
    return res.status(500).json({ error: "Failed to check active collection share" });
  }
}