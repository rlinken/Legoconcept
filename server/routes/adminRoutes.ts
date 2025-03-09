import { Router, Request, Response } from "express";
import { db } from "../db";
import { isAdmin, hasPermission, logAdminAction } from "../middleware/adminAuth";
import { users, sellerVerifications, marketListings, marketTransactions, legoSets, adminLogs } from "../../shared/schema";
import { eq, desc, and, isNull } from "drizzle-orm";

const router = Router();

// Protect all admin routes
router.use(isAdmin);

// ========== Dashboard ==========
router.get("/dashboard", async (req: Request, res: Response) => {
  try {
    // Get counts of various entities
    const [
      userCount,
      pendingVerifications,
      activeListings,
      completedTransactions,
      totalSets
    ] = await Promise.all([
      db.select({ count: users.id }).from(users),
      db.select().from(sellerVerifications).where(eq(sellerVerifications.status, "pending")).execute(),
      db.select().from(marketListings).where(eq(marketListings.status, "active")).execute(),
      db.select().from(marketTransactions).where(eq(marketTransactions.status, "completed")).execute(),
      db.select({ count: legoSets.id }).from(legoSets)
    ]);

    // Calculate revenue
    const revenue = completedTransactions.reduce((sum, transaction) => {
      return sum + (transaction.platformFee || 0);
    }, 0);

    // Get recent admin activities
    const recentActivities = await db.select().from(adminLogs)
      .orderBy(desc(adminLogs.timestamp))
      .limit(10)
      .execute();

    // Log this action
    await logAdminAction(req.admin!.id, "view_dashboard", null, null, req);

    res.json({
      stats: {
        userCount: userCount[0]?.count || 0,
        pendingVerificationsCount: pendingVerifications.length,
        activeListingsCount: activeListings.length,
        completedTransactionsCount: completedTransactions.length,
        totalSetsCount: totalSets[0]?.count || 0,
        revenue
      },
      recentActivities
    });
  } catch (error) {
    console.error("Error fetching admin dashboard data:", error);
    res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
});

// ========== User Management ==========
// Get all users
router.get("/users", async (req: Request, res: Response) => {
  try {
    const allUsers = await db.select().from(users).execute();
    
    await logAdminAction(req.admin!.id, "view_all_users", "users", null, req);
    
    res.json(allUsers);
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// Get a single user
router.get("/users/:id", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const user = await db.select().from(users)
      .where(eq(users.id, userId))
      .execute();
    
    if (!user || user.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    
    await logAdminAction(req.admin!.id, "view_user", "users", userId, req);
    
    res.json(user[0]);
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

// Update a user
router.put("/users/:id", async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    const {
      username,
      email,
      name,
      isAdmin,
      isSeller,
      isActive,
      // Don't allow password updates through this endpoint for security
    } = req.body;
    
    // Check if user exists
    const existingUser = await db.select().from(users)
      .where(eq(users.id, userId))
      .execute();
    
    if (!existingUser || existingUser.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    
    // Update user
    await db.update(users)
      .set({
        username,
        email,
        name,
        isAdmin,
        isSeller
      })
      .where(eq(users.id, userId));
    
    // Log the action
    await logAdminAction(
      req.admin!.id, 
      "update_user", 
      "users", 
      userId, 
      req, 
      { updated_fields: Object.keys(req.body) }
    );
    
    res.json({ success: true, message: "User updated successfully" });
  } catch (error) {
    console.error("Error updating user:", error);
    res.status(500).json({ error: "Failed to update user" });
  }
});

// ========== Seller Verification Management ==========
// Get pending verifications
router.get("/verifications/pending", async (req: Request, res: Response) => {
  try {
    const pendingVerifications = await db.select({
      verification: sellerVerifications,
      user: {
        id: users.id,
        username: users.username,
        email: users.email,
        name: users.name
      }
    })
    .from(sellerVerifications)
    .innerJoin(users, eq(sellerVerifications.userId, users.id))
    .where(eq(sellerVerifications.status, "pending"))
    .execute();
    
    await logAdminAction(req.admin!.id, "view_pending_verifications", "verifications", null, req);
    
    res.json(pendingVerifications);
  } catch (error) {
    console.error("Error fetching pending verifications:", error);
    res.status(500).json({ error: "Failed to fetch pending verifications" });
  }
});

// Get verification details
router.get("/verifications/:id", async (req: Request, res: Response) => {
  try {
    const verificationId = parseInt(req.params.id);
    
    const verification = await db.select({
      verification: sellerVerifications,
      user: {
        id: users.id,
        username: users.username,
        email: users.email,
        name: users.name
      }
    })
    .from(sellerVerifications)
    .innerJoin(users, eq(sellerVerifications.userId, users.id))
    .where(eq(sellerVerifications.id, verificationId))
    .execute();
    
    if (!verification || verification.length === 0) {
      return res.status(404).json({ error: "Verification not found" });
    }
    
    await logAdminAction(req.admin!.id, "view_verification", "verifications", verificationId, req);
    
    res.json(verification[0]);
  } catch (error) {
    console.error("Error fetching verification:", error);
    res.status(500).json({ error: "Failed to fetch verification" });
  }
});

// Approve a verification
router.post("/verifications/:id/approve", async (req: Request, res: Response) => {
  try {
    const verificationId = parseInt(req.params.id);
    const { notes } = req.body;
    
    // Check if verification exists and is pending
    const existingVerification = await db.select().from(sellerVerifications)
      .where(and(
        eq(sellerVerifications.id, verificationId),
        eq(sellerVerifications.status, "pending")
      ))
      .execute();
    
    if (!existingVerification || existingVerification.length === 0) {
      return res.status(404).json({ error: "Pending verification not found" });
    }
    
    const userId = existingVerification[0].userId;
    
    // Start a transaction
    await db.transaction(async (tx) => {
      // Update verification status
      await tx.update(sellerVerifications)
        .set({
          status: "approved",
          reviewedAt: new Date(),
          reviewedBy: req.admin!.id,
          identityVerified: true,
          addressVerified: true,
          inventoryVerified: true,
          adminNotes: notes
        })
        .where(eq(sellerVerifications.id, verificationId));
      
      // Update user's seller status
      await tx.update(users)
        .set({
          isSeller: true,
          sellerOnboardedAt: new Date()
        })
        .where(eq(users.id, userId));
    });
    
    // Log the action
    await logAdminAction(
      req.admin!.id, 
      "approve_verification", 
      "verifications", 
      verificationId, 
      req, 
      { notes }
    );
    
    res.json({ success: true, message: "Verification approved successfully" });
  } catch (error) {
    console.error("Error approving verification:", error);
    res.status(500).json({ error: "Failed to approve verification" });
  }
});

// Reject a verification
router.post("/verifications/:id/reject", async (req: Request, res: Response) => {
  try {
    const verificationId = parseInt(req.params.id);
    // Match the client side parameter names
    const { reason: rejectionReason, notes } = req.body;
    
    if (!rejectionReason) {
      return res.status(400).json({ error: "Rejection reason is required" });
    }
    
    // Check if verification exists and is pending
    const existingVerification = await db.select().from(sellerVerifications)
      .where(and(
        eq(sellerVerifications.id, verificationId),
        eq(sellerVerifications.status, "pending")
      ))
      .execute();
    
    if (!existingVerification || existingVerification.length === 0) {
      return res.status(404).json({ error: "Pending verification not found" });
    }
    
    // Update verification
    await db.update(sellerVerifications)
      .set({
        status: "rejected",
        reviewedAt: new Date(),
        reviewedBy: req.admin!.id,
        rejectionReason,
        adminNotes: notes
      })
      .where(eq(sellerVerifications.id, verificationId));
    
    // Log the action
    await logAdminAction(
      req.admin!.id, 
      "reject_verification", 
      "verifications", 
      verificationId, 
      req, 
      { rejectionReason, notes }
    );
    
    res.json({ success: true, message: "Verification rejected successfully" });
  } catch (error) {
    console.error("Error rejecting verification:", error);
    res.status(500).json({ error: "Failed to reject verification" });
  }
});

// ========== Marketplace Management ==========
// Get all market listings
router.get("/marketplace/listings", async (req: Request, res: Response) => {
  try {
    const listings = await db.select({
      listing: marketListings,
      seller: {
        id: users.id,
        username: users.username
      },
      set: {
        id: legoSets.id,
        name: legoSets.name,
        setNumber: legoSets.setNumber
      }
    })
    .from(marketListings)
    .innerJoin(users, eq(marketListings.userId, users.id))
    .innerJoin(legoSets, eq(marketListings.setId, legoSets.id))
    .execute();
    
    await logAdminAction(req.admin!.id, "view_all_listings", "listings", null, req);
    
    res.json(listings);
  } catch (error) {
    console.error("Error fetching listings:", error);
    res.status(500).json({ error: "Failed to fetch listings" });
  }
});

// Get a single listing details
router.get("/marketplace/listings/:id", async (req: Request, res: Response) => {
  try {
    const listingId = parseInt(req.params.id);
    
    const listing = await db.select({
      listing: marketListings,
      seller: {
        id: users.id,
        username: users.username,
        email: users.email
      },
      set: {
        id: legoSets.id,
        name: legoSets.name,
        setNumber: legoSets.setNumber,
        theme: legoSets.theme,
        imageUrl: legoSets.imageUrl
      }
    })
    .from(marketListings)
    .innerJoin(users, eq(marketListings.userId, users.id))
    .innerJoin(legoSets, eq(marketListings.setId, legoSets.id))
    .where(eq(marketListings.id, listingId))
    .execute();
    
    if (!listing || listing.length === 0) {
      return res.status(404).json({ error: "Listing not found" });
    }
    
    // Get related transactions for this listing
    const transactions = await db.select({
      transaction: marketTransactions,
      buyer: {
        id: users.id,
        username: users.username,
        email: users.email
      }
    })
    .from(marketTransactions)
    .innerJoin(users, eq(marketTransactions.buyerId, users.id))
    .where(eq(marketTransactions.listingId, listingId))
    .execute();
    
    await logAdminAction(req.admin!.id, "view_listing", "listings", listingId, req);
    
    res.json({
      ...listing[0],
      transactions
    });
  } catch (error) {
    console.error("Error fetching listing details:", error);
    res.status(500).json({ error: "Failed to fetch listing details" });
  }
});

// Update a market listing (e.g., for moderation)
router.put("/marketplace/listings/:id", async (req: Request, res: Response) => {
  try {
    const listingId = parseInt(req.params.id);
    const { status, price, condition, description } = req.body;
    
    // Check if listing exists
    const existingListing = await db.select().from(marketListings)
      .where(eq(marketListings.id, listingId))
      .execute();
    
    if (!existingListing || existingListing.length === 0) {
      return res.status(404).json({ error: "Listing not found" });
    }
    
    // Update listing
    await db.update(marketListings)
      .set({
        status,
        price,
        condition,
        description
      })
      .where(eq(marketListings.id, listingId));
    
    // Log the action
    await logAdminAction(
      req.admin!.id, 
      "update_listing", 
      "listings", 
      listingId, 
      req, 
      { updatedFields: Object.keys(req.body) }
    );
    
    res.json({ success: true, message: "Listing updated successfully" });
  } catch (error) {
    console.error("Error updating listing:", error);
    res.status(500).json({ error: "Failed to update listing" });
  }
});

// ========== Admin System Management ==========
// Get admin activity logs
router.get("/logs", async (req: Request, res: Response) => {
  try {
    const { limit = 50, offset = 0, adminId } = req.query;
    const limitNum = parseInt(limit as string);
    const offsetNum = parseInt(offset as string);
    
    // Build SQL condition for filtering by adminId if specified
    let condition = undefined;
    if (adminId) {
      condition = eq(adminLogs.adminId, parseInt(adminId as string));
    }
    
    // Execute query with optional filter
    const logs = await db
      .select({
        log: adminLogs,
        admin: {
          id: users.id,
          username: users.username
        }
      })
      .from(adminLogs)
      .innerJoin(users, eq(adminLogs.adminId, users.id))
      .where(condition)
      .orderBy(desc(adminLogs.timestamp))
      .limit(limitNum)
      .offset(offsetNum)
      .execute();
    
    await logAdminAction(req.admin!.id, "view_admin_logs", "logs", null, req);
    
    res.json(logs);
  } catch (error) {
    console.error("Error fetching admin logs:", error);
    res.status(500).json({ error: "Failed to fetch admin logs" });
  }
});

export default router;