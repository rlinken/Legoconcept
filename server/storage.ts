import {
  users,
  legoSets,
  userCollections,
  marketListings,
  marketTransactions,
  watchlistItems,
  priceAlerts,
  notifications,
  collectionShares,
  sellerVerifications,
  type User,
  type LegoSet,
  type UserCollection,
  type MarketListing,
  type MarketTransaction,
  type WatchlistItem,
  type PriceAlert,
  type Notification,
  type CollectionShare,
  type SellerVerification,
  type InsertUser,
  type InsertLegoSet,
  type InsertUserCollection,
  type InsertMarketListing,
  type InsertMarketTransaction,
  type InsertWatchlistItem,
  type InsertPriceAlert,
  type InsertNotification,
  type InsertCollectionShare,
  type InsertSellerVerification,
  type CollectionItemWithDetails,
  type MarketListingWithDetails,
  type WatchlistItemWithDetails,
  type PriceAlertWithDetails
} from "@shared/schema";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import { eq as drizzleEq } from "drizzle-orm";

// modify the interface with any CRUD methods you need
export interface IStorage {
  // Session store
  sessionStore: session.Store;
  
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<User>): Promise<User | undefined>;
  getUsersByStripeAccountId(stripeAccountId: string): Promise<User[]>;
  
  // Lego set methods
  getLegoSet(id: number): Promise<LegoSet | undefined>;
  getLegoSetByNumber(setNumber: string): Promise<LegoSet | undefined>;
  getLegoSets(limit?: number, offset?: number): Promise<LegoSet[]>;
  createLegoSet(legoSet: InsertLegoSet): Promise<LegoSet>;
  updateLegoSet(id: number, legoSet: Partial<LegoSet>): Promise<LegoSet | undefined>;
  searchLegoSets(query: string): Promise<LegoSet[]>;
  
  // User collection methods
  getUserCollection(id: number): Promise<UserCollection | undefined>;
  getUserCollections(userId: number): Promise<CollectionItemWithDetails[]>;
  createUserCollection(collection: InsertUserCollection): Promise<UserCollection>;
  updateUserCollection(id: number, collection: Partial<UserCollection>): Promise<UserCollection | undefined>;
  deleteUserCollection(id: number): Promise<boolean>;
  
  // Market listing methods
  getMarketListings(limit?: number, offset?: number): Promise<MarketListingWithDetails[]>;
  getMarketListing(id: number): Promise<MarketListing | undefined>;
  createMarketListing(listing: InsertMarketListing): Promise<MarketListing>;
  updateMarketListing(id: number, listing: Partial<MarketListing>): Promise<MarketListing | undefined>;
  deleteMarketListing(id: number): Promise<boolean>;
  
  // Market transaction methods
  createMarketTransaction(transaction: InsertMarketTransaction): Promise<MarketTransaction>;
  getMarketTransactionsByUser(userId: number): Promise<MarketTransaction[]>;
  getTransactionsByPaymentIntentId(paymentIntentId: string): Promise<MarketTransaction[]>;
  updateTransaction(id: number, transaction: Partial<MarketTransaction>): Promise<MarketTransaction | undefined>;
  
  // Watchlist methods
  getUserWatchlist(userId: number): Promise<WatchlistItemWithDetails[]>;
  getWatchlistItem(userId: number, setId: number): Promise<WatchlistItem | undefined>;
  addToWatchlist(watchlistItem: InsertWatchlistItem): Promise<WatchlistItem>;
  removeFromWatchlist(userId: number, setId: number): Promise<boolean>;
  
  // Price alert methods
  getPriceAlert(id: number): Promise<PriceAlert | undefined>;
  getUserPriceAlerts(userId: number): Promise<PriceAlertWithDetails[]>;
  getAllActivePriceAlerts(): Promise<PriceAlert[]>;
  createPriceAlert(alert: InsertPriceAlert): Promise<PriceAlert>;
  updatePriceAlert(id: number, alert: Partial<PriceAlert>): Promise<PriceAlert | undefined>;
  deletePriceAlert(id: number): Promise<boolean>;
  
  // Notification methods
  getNotification(id: number): Promise<Notification | undefined>;
  getUserNotifications(userId: number): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: number): Promise<Notification | undefined>;
  deleteNotification(id: number): Promise<boolean>;
  
  // Collection share methods
  createCollectionShare(share: InsertCollectionShare): Promise<CollectionShare>;
  getCollectionShare(id: number): Promise<CollectionShare | undefined>;
  getCollectionShareByToken(token: string): Promise<CollectionShare | undefined>;
  getActiveCollectionShare(userId: number): Promise<CollectionShare | undefined>;
  updateCollectionShare(id: number, share: Partial<CollectionShare>): Promise<CollectionShare | undefined>;
  
  // Seller verification methods
  createSellerVerification(verification: InsertSellerVerification): Promise<SellerVerification>;
  getSellerVerification(id: number): Promise<SellerVerification | undefined>;
  getSellerVerificationByUserId(userId: number): Promise<SellerVerification | undefined>;
  getPendingSellerVerifications(): Promise<SellerVerification[]>;
  updateSellerVerification(id: number, verification: Partial<SellerVerification>): Promise<SellerVerification | undefined>;
  approveSellerVerification(id: number, adminId: number): Promise<SellerVerification | undefined>;
  rejectSellerVerification(id: number, adminId: number, reason: string): Promise<SellerVerification | undefined>;
}

import { db } from './db';
import { eq, like, and, or, desc, count } from 'drizzle-orm';

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    const PostgresStore = connectPgSimple(session);
    this.sessionStore = new PostgresStore({
      pool,
      createTableIfMissing: true,
      tableName: 'session', // Explicit table name for clarity
      pruneSessionInterval: 60 * 15, // Prune every 15 minutes (in seconds)
      ttl: 60 * 60 * 24 * 30 // 30 days session expiration (in seconds)
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const [updatedUser] = await db.update(users)
      .set(userData)
      .where(eq(users.id, id))
      .returning();
      
    return updatedUser;
  }
  
  async getUsersByStripeAccountId(stripeAccountId: string): Promise<User[]> {
    return await db.select()
      .from(users)
      .where(eq(users.stripeAccountId, stripeAccountId));
  }

  // Lego set methods
  async getLegoSet(id: number): Promise<LegoSet | undefined> {
    const [set] = await db.select().from(legoSets).where(eq(legoSets.id, id));
    return set;
  }

  async getLegoSetByNumber(setNumber: string): Promise<LegoSet | undefined> {
    const [set] = await db.select().from(legoSets).where(eq(legoSets.setNumber, setNumber));
    return set;
  }

  async getLegoSets(limit = 100, offset = 0): Promise<LegoSet[]> {
    return await db.select().from(legoSets).limit(limit).offset(offset);
  }

  async createLegoSet(insertLegoSet: InsertLegoSet): Promise<LegoSet> {
    const [set] = await db.insert(legoSets).values(insertLegoSet).returning();
    return set;
  }

  async searchLegoSets(query: string): Promise<LegoSet[]> {
    const searchTerm = `%${query}%`;
    return await db.select().from(legoSets).where(
      or(
        like(legoSets.name, searchTerm),
        like(legoSets.setNumber, searchTerm),
        like(legoSets.theme, searchTerm)
      )
    );
  }
  
  async updateLegoSet(id: number, legoSetUpdate: Partial<LegoSet>): Promise<LegoSet | undefined> {
    const [updatedSet] = await db.update(legoSets)
      .set(legoSetUpdate)
      .where(eq(legoSets.id, id))
      .returning();
      
    return updatedSet;
  }

  // User collection methods
  async getUserCollection(id: number): Promise<UserCollection | undefined> {
    const [collection] = await db.select()
      .from(userCollections)
      .where(eq(userCollections.id, id));
      
    return collection;
  }

  async getUserCollections(userId: number): Promise<CollectionItemWithDetails[]> {
    const collections = await db.select({
      id: userCollections.id,
      userId: userCollections.userId,
      setId: userCollections.setId,
      purchasePrice: userCollections.purchasePrice,
      purchaseDate: userCollections.purchaseDate,
      condition: userCollections.condition,
      forSale: userCollections.forSale,
      askingPrice: userCollections.askingPrice,
      notes: userCollections.notes,
      legoSet: legoSets
    })
    .from(userCollections)
    .leftJoin(legoSets, eq(userCollections.setId, legoSets.id))
    .where(eq(userCollections.userId, userId));
    
    return collections as unknown as CollectionItemWithDetails[];
  }

  async createUserCollection(insertCollection: InsertUserCollection): Promise<UserCollection> {
    const [collection] = await db.insert(userCollections)
      .values([insertCollection])
      .returning();
      
    return collection;
  }

  async updateUserCollection(id: number, collectionUpdate: Partial<UserCollection>): Promise<UserCollection | undefined> {
    // Validate id to ensure it's a valid number before passing to the database
    if (typeof id !== 'number' || isNaN(id)) {
      console.error(`Invalid ID passed to updateUserCollection: ${id}`);
      return undefined;
    }
    
    try {
      const [updatedCollection] = await db.update(userCollections)
        .set(collectionUpdate)
        .where(eq(userCollections.id, id))
        .returning();
        
      return updatedCollection;
    } catch (error) {
      console.error(`Error updating collection with ID ${id}:`, error);
      return undefined;
    }
  }

  async deleteUserCollection(id: number): Promise<boolean> {
    // Validate id to ensure it's a valid number before passing to the database
    if (typeof id !== 'number' || isNaN(id)) {
      console.error(`Invalid ID passed to deleteUserCollection: ${id}`);
      return false;
    }
    
    try {
      console.log(`Attempting to delete collection with ID: ${id}`);
      
      // First check if this collection has any related market listings
      const allListings = await this.getMarketListings();
      const relatedListings = allListings.filter(l => l.collectionId === id);
      
      // If there are related listings, delete them first
      if (relatedListings.length > 0) {
        console.log(`Found ${relatedListings.length} related market listings for collection ID ${id}`);
        for (const listing of relatedListings) {
          console.log(`Deleting related market listing ID ${listing.id}`);
          await this.deleteMarketListing(listing.id);
        }
      }
      
      // Now perform the actual deletion
      console.log(`Executing delete query for collection ID ${id}`);
      const result = await db.delete(userCollections)
        .where(eq(userCollections.id, id))
        .returning();
      
      console.log(`Delete result for collection ID ${id}:`, result);
      
      const deleted = result.length > 0;
      return deleted;
    } catch (error) {
      console.error(`Error deleting collection with ID ${id}:`, error);
      throw error; // Let the error propagate up to be handled by the route handler
    }
  }

  // Market listing methods
  async getMarketListings(limit = 100, offset = 0): Promise<MarketListingWithDetails[]> {
    const listings = await db.select({
      id: marketListings.id,
      collectionId: marketListings.collectionId,
      userId: marketListings.userId,
      setId: marketListings.setId,
      price: marketListings.price,
      condition: marketListings.condition,
      listedDate: marketListings.listedDate,
      status: marketListings.status,
      legoSet: legoSets,
      seller: users
    })
    .from(marketListings)
    .leftJoin(legoSets, eq(marketListings.setId, legoSets.id))
    .leftJoin(users, eq(marketListings.userId, users.id))
    .where(eq(marketListings.status, "active"))
    .orderBy(desc(marketListings.listedDate))
    .limit(limit)
    .offset(offset);
    
    return listings as unknown as MarketListingWithDetails[];
  }

  async getMarketListing(id: number): Promise<MarketListing | undefined> {
    const [listing] = await db.select()
      .from(marketListings)
      .where(eq(marketListings.id, id));
      
    return listing;
  }

  async createMarketListing(insertListing: InsertMarketListing): Promise<MarketListing> {
    const [listing] = await db.insert(marketListings)
      .values(insertListing)
      .returning();
      
    return listing;
  }

  async updateMarketListing(id: number, listingUpdate: Partial<MarketListing>): Promise<MarketListing | undefined> {
    const [updatedListing] = await db.update(marketListings)
      .set(listingUpdate)
      .where(eq(marketListings.id, id))
      .returning();
      
    return updatedListing;
  }

  async deleteMarketListing(id: number): Promise<boolean> {
    // Validate id to ensure it's a valid number before passing to the database
    if (typeof id !== 'number' || isNaN(id)) {
      console.error(`Invalid ID passed to deleteMarketListing: ${id}`);
      return false;
    }
    
    try {
      const [deleted] = await db.delete(marketListings)
        .where(eq(marketListings.id, id))
        .returning();
        
      return !!deleted;
    } catch (error) {
      console.error(`Error deleting market listing with ID ${id}:`, error);
      return false;
    }
  }

  // Market transaction methods
  async createMarketTransaction(insertTransaction: InsertMarketTransaction): Promise<MarketTransaction> {
    const [transaction] = await db.insert(marketTransactions)
      .values(insertTransaction)
      .returning();
      
    return transaction;
  }

  async getMarketTransactionsByUser(userId: number): Promise<MarketTransaction[]> {
    return await db.select()
      .from(marketTransactions)
      .where(
        or(
          eq(marketTransactions.buyerId, userId),
          eq(marketTransactions.sellerId, userId)
        )
      );
  }
  
  async getTransactionsByPaymentIntentId(paymentIntentId: string): Promise<MarketTransaction[]> {
    return await db.select()
      .from(marketTransactions)
      .where(eq(marketTransactions.paymentIntentId, paymentIntentId));
  }
  
  async updateTransaction(id: number, transactionUpdate: Partial<MarketTransaction>): Promise<MarketTransaction | undefined> {
    const [updatedTransaction] = await db.update(marketTransactions)
      .set(transactionUpdate)
      .where(eq(marketTransactions.id, id))
      .returning();
      
    return updatedTransaction;
  }
  
  // Watchlist methods
  async getUserWatchlist(userId: number): Promise<WatchlistItemWithDetails[]> {
    const items = await db.select({
      id: watchlistItems.id,
      userId: watchlistItems.userId,
      setId: watchlistItems.setId,
      addedDate: watchlistItems.addedDate,
      legoSet: legoSets
    })
    .from(watchlistItems)
    .leftJoin(legoSets, eq(watchlistItems.setId, legoSets.id))
    .where(eq(watchlistItems.userId, userId))
    .orderBy(desc(watchlistItems.addedDate));
    
    return items as unknown as WatchlistItemWithDetails[];
  }

  async getWatchlistItem(userId: number, setId: number): Promise<WatchlistItem | undefined> {
    const [item] = await db.select()
      .from(watchlistItems)
      .where(
        and(
          eq(watchlistItems.userId, userId),
          eq(watchlistItems.setId, setId)
        )
      );
      
    return item;
  }

  async addToWatchlist(insertWatchlistItem: InsertWatchlistItem): Promise<WatchlistItem> {
    // Check if item already exists in watchlist
    const existingItem = await this.getWatchlistItem(
      insertWatchlistItem.userId, 
      insertWatchlistItem.setId
    );
    
    if (existingItem) {
      return existingItem; // Item already in watchlist
    }
    
    // Add new item to watchlist
    const [item] = await db.insert(watchlistItems)
      .values(insertWatchlistItem)
      .returning();
      
    return item;
  }

  async removeFromWatchlist(userId: number, setId: number): Promise<boolean> {
    const [deleted] = await db.delete(watchlistItems)
      .where(
        and(
          eq(watchlistItems.userId, userId),
          eq(watchlistItems.setId, setId)
        )
      )
      .returning();
      
    return !!deleted;
  }
  
  // Price alert methods
  async getPriceAlert(id: number): Promise<PriceAlert | undefined> {
    const [alert] = await db.select()
      .from(priceAlerts)
      .where(eq(priceAlerts.id, id));
      
    return alert;
  }
  
  async getUserPriceAlerts(userId: number): Promise<PriceAlertWithDetails[]> {
    const alerts = await db.select({
      id: priceAlerts.id,
      userId: priceAlerts.userId,
      setId: priceAlerts.setId,
      alertType: priceAlerts.alertType,
      targetPrice: priceAlerts.targetPrice,
      percentage: priceAlerts.percentage,
      isActive: priceAlerts.isActive,
      createdAt: priceAlerts.createdAt,
      lastTriggered: priceAlerts.lastTriggered,
      legoSet: legoSets
    })
    .from(priceAlerts)
    .leftJoin(legoSets, eq(priceAlerts.setId, legoSets.id))
    .where(eq(priceAlerts.userId, userId))
    .orderBy(desc(priceAlerts.createdAt));
    
    return alerts as unknown as PriceAlertWithDetails[];
  }
  
  async getAllActivePriceAlerts(): Promise<PriceAlert[]> {
    return await db.select()
      .from(priceAlerts)
      .where(eq(priceAlerts.isActive, true));
  }
  
  async createPriceAlert(insertAlert: InsertPriceAlert): Promise<PriceAlert> {
    const [alert] = await db.insert(priceAlerts)
      .values(insertAlert)
      .returning();
      
    return alert;
  }
  
  async updatePriceAlert(id: number, alertUpdate: Partial<PriceAlert>): Promise<PriceAlert | undefined> {
    const [updatedAlert] = await db.update(priceAlerts)
      .set(alertUpdate)
      .where(eq(priceAlerts.id, id))
      .returning();
      
    return updatedAlert;
  }
  
  async deletePriceAlert(id: number): Promise<boolean> {
    const [deleted] = await db.delete(priceAlerts)
      .where(eq(priceAlerts.id, id))
      .returning();
      
    return !!deleted;
  }
  
  // Notification methods
  async getNotification(id: number): Promise<Notification | undefined> {
    const [notification] = await db.select()
      .from(notifications)
      .where(eq(notifications.id, id));
      
    return notification;
  }
  
  async getUserNotifications(userId: number): Promise<Notification[]> {
    return await db.select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }
  
  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const [notification] = await db.insert(notifications)
      .values(insertNotification)
      .returning();
      
    return notification;
  }
  
  async markNotificationAsRead(id: number): Promise<Notification | undefined> {
    const [updatedNotification] = await db.update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id))
      .returning();
      
    return updatedNotification;
  }
  
  async deleteNotification(id: number): Promise<boolean> {
    const [deleted] = await db.delete(notifications)
      .where(eq(notifications.id, id))
      .returning();
      
    return !!deleted;
  }
  
  // Collection share methods
  async createCollectionShare(insertShare: InsertCollectionShare): Promise<CollectionShare> {
    const [share] = await db.insert(collectionShares)
      .values(insertShare)
      .returning();
      
    return share;
  }

  async getCollectionShare(id: number): Promise<CollectionShare | undefined> {
    const [share] = await db.select()
      .from(collectionShares)
      .where(eq(collectionShares.id, id));
      
    return share;
  }

  async getCollectionShareByToken(token: string): Promise<CollectionShare | undefined> {
    const [share] = await db.select()
      .from(collectionShares)
      .where(eq(collectionShares.shareToken, token));
      
    return share;
  }

  async getActiveCollectionShare(userId: number): Promise<CollectionShare | undefined> {
    const now = new Date();
    const [share] = await db.select()
      .from(collectionShares)
      .where(
        and(
          eq(collectionShares.userId, userId),
          eq(collectionShares.isActive, true)
        )
      )
      .orderBy(desc(collectionShares.createdAt))
      .limit(1);
      
    return share;
  }

  async updateCollectionShare(id: number, shareUpdate: Partial<CollectionShare>): Promise<CollectionShare | undefined> {
    const [updatedShare] = await db.update(collectionShares)
      .set(shareUpdate)
      .where(eq(collectionShares.id, id))
      .returning();
      
    return updatedShare;
  }
  
  // Seller verification methods
  async createSellerVerification(insertVerification: InsertSellerVerification): Promise<SellerVerification> {
    const [verification] = await db.insert(sellerVerifications)
      .values([insertVerification])
      .returning();
      
    return verification;
  }

  async getSellerVerification(id: number): Promise<SellerVerification | undefined> {
    const [verification] = await db.select()
      .from(sellerVerifications)
      .where(eq(sellerVerifications.id, id));
      
    return verification;
  }

  async getSellerVerificationByUserId(userId: number): Promise<SellerVerification | undefined> {
    const [verification] = await db.select()
      .from(sellerVerifications)
      .where(eq(sellerVerifications.userId, userId));
      
    return verification;
  }

  async getPendingSellerVerifications(): Promise<SellerVerification[]> {
    return await db.select()
      .from(sellerVerifications)
      .where(eq(sellerVerifications.status, "pending"))
      .orderBy(desc(sellerVerifications.submittedAt));
  }

  async updateSellerVerification(id: number, verificationUpdate: Partial<SellerVerification>): Promise<SellerVerification | undefined> {
    const [updatedVerification] = await db.update(sellerVerifications)
      .set(verificationUpdate)
      .where(eq(sellerVerifications.id, id))
      .returning();
      
    return updatedVerification;
  }

  async approveSellerVerification(id: number, adminId: number): Promise<SellerVerification | undefined> {
    // Start a transaction to update both the verification and the user
    const [verification] = await db.select()
      .from(sellerVerifications)
      .where(eq(sellerVerifications.id, id));
      
    if (!verification) {
      return undefined;
    }
    
    // Update the verification record
    const [updatedVerification] = await db.update(sellerVerifications)
      .set({
        status: "approved",
        reviewedAt: new Date(),
        reviewedBy: adminId,
        identityVerified: true,
        addressVerified: true,
        inventoryVerified: true,
      })
      .where(eq(sellerVerifications.id, id))
      .returning();
      
    if (!updatedVerification) {
      return undefined;
    }
    
    // Update the user record to mark them as a seller
    await db.update(users)
      .set({
        isSeller: true,
        sellerOnboardedAt: new Date(),
      })
      .where(eq(users.id, verification.userId));
      
    // Create a notification for the user
    await this.createNotification({
      userId: verification.userId,
      title: "Seller Verification Approved",
      message: "Congratulations! Your seller verification has been approved. You can now list items for sale in the marketplace.",
      type: "system",
    });
    
    return updatedVerification;
  }

  async rejectSellerVerification(id: number, adminId: number, reason: string): Promise<SellerVerification | undefined> {
    const [verification] = await db.select()
      .from(sellerVerifications)
      .where(eq(sellerVerifications.id, id));
      
    if (!verification) {
      return undefined;
    }
    
    // Update the verification record
    const [updatedVerification] = await db.update(sellerVerifications)
      .set({
        status: "rejected",
        reviewedAt: new Date(),
        reviewedBy: adminId,
        rejectionReason: reason,
      })
      .where(eq(sellerVerifications.id, id))
      .returning();
      
    if (!updatedVerification) {
      return undefined;
    }
    
    // Create a notification for the user
    await this.createNotification({
      userId: verification.userId,
      title: "Seller Verification Rejected",
      message: `Your seller verification has been rejected. Reason: ${reason}. Please review the issues and resubmit your verification.`,
      type: "system",
    });
    
    return updatedVerification;
  }
  
  // Method to initialize database with sample data if it's empty
  async initializeData() {
    // Check if we have users
    const usersCount = await db.select({ count: count() }).from(users);
    
    if (usersCount[0].count === 0) {
      console.log("Initializing database with sample data");
      
      // Create demo user
      const demoUser: InsertUser = {
        username: "demo",
        password: "password123", // This will be hashed in the register route
        email: "demo@brickvest.com"
      };
      
      // We need to manually hash the password here since we're not going through the register route
      // Import scrypt and randomBytes for password hashing
      const { scrypt, randomBytes } = await import('crypto');
      const { promisify } = await import('util');
      const scryptAsync = promisify(scrypt);
      
      // Hash the password
      const salt = randomBytes(16).toString("hex");
      const buf = (await scryptAsync(demoUser.password, salt, 64)) as Buffer;
      demoUser.password = `${buf.toString("hex")}.${salt}`;
      
      const user = await this.createUser(demoUser);
      
      // Add demo lego sets
      const demoSets: InsertLegoSet[] = [
        {
          setNumber: "21327",
          name: "LEGO Ideas Typewriter",
          theme: "Ideas",
          retailPrice: 199.99,
          currentValue: 249.99,
          releaseYear: 2021,
          isRetired: false,
          pieceCount: 2079,
          imageUrl: "https://m.media-amazon.com/images/I/81PwMdksXFL._AC_SL1500_.jpg"
        },
        {
          setNumber: "10283",
          name: "NASA Space Shuttle Discovery",
          theme: "Creator Expert",
          retailPrice: 199.99,
          currentValue: 279.99,
          releaseYear: 2021,
          isRetired: false,
          pieceCount: 2354,
          imageUrl: "https://m.media-amazon.com/images/I/81Tcn7OO7hL._AC_SL1500_.jpg"
        },
        {
          setNumber: "75313",
          name: "Star Wars AT-AT",
          theme: "Star Wars",
          retailPrice: 799.99,
          currentValue: 849.99,
          releaseYear: 2021,
          isRetired: true,
          pieceCount: 6785,
          imageUrl: "https://m.media-amazon.com/images/I/71EmOwtqcOL._AC_SL1500_.jpg"
        },
        {
          setNumber: "71043",
          name: "Hogwarts Castle",
          theme: "Harry Potter",
          retailPrice: 399.99,
          currentValue: 389.99,
          releaseYear: 2018,
          isRetired: true,
          pieceCount: 6020,
          imageUrl: "https://m.media-amazon.com/images/I/91mx7Hn8oAL._AC_SL1500_.jpg"
        }
      ];
      
      const createdSets: LegoSet[] = [];
      for (const set of demoSets) {
        const createdSet = await this.createLegoSet(set);
        createdSets.push(createdSet);
      }
      
      // Add user collections
      const collections: InsertUserCollection[] = [
        {
          userId: user.id,
          setId: createdSets[0].id,
          purchasePrice: 199.99,
          purchaseDate: new Date("2022-01-15"),
          condition: "New",
          forSale: true,
          askingPrice: 249.99,
          notes: "Original packaging"
        },
        {
          userId: user.id,
          setId: createdSets[1].id,
          purchasePrice: 199.99,
          purchaseDate: new Date("2022-03-10"),
          condition: "New",
          forSale: false,
          askingPrice: null,
          notes: "Birthday gift"
        },
        {
          userId: user.id,
          setId: createdSets[2].id,
          purchasePrice: 799.99,
          purchaseDate: new Date("2021-12-01"),
          condition: "New",
          forSale: false,
          askingPrice: null,
          notes: "Limited edition"
        },
        {
          userId: user.id,
          setId: createdSets[3].id,
          purchasePrice: 399.99,
          purchaseDate: new Date("2020-06-20"),
          condition: "New",
          forSale: true,
          askingPrice: 389.99,
          notes: "Small damage to box"
        }
      ];
      
      const createdCollections: UserCollection[] = [];
      for (const collection of collections) {
        const createdCollection = await this.createUserCollection(collection);
        createdCollections.push(createdCollection);
      }
      
      // Add market listings
      const listings: InsertMarketListing[] = [
        {
          collectionId: createdCollections[0].id,
          userId: user.id,
          setId: createdSets[0].id,
          price: 249.99,
          condition: "New",
          status: "active"
        },
        {
          collectionId: createdCollections[3].id,
          userId: user.id,
          setId: createdSets[3].id,
          price: 389.99,
          condition: "New",
          status: "active"
        }
      ];
      
      for (const listing of listings) {
        await this.createMarketListing(listing);
      }
      
      // Add price alerts
      const priceAlerts: InsertPriceAlert[] = [
        {
          userId: user.id,
          setId: createdSets[0].id,
          alertType: "above",
          targetPrice: 270.00,
          isActive: true
        },
        {
          userId: user.id,
          setId: createdSets[1].id,
          alertType: "percentage_increase",
          targetPrice: 300.00, // This is needed even for percentage alerts
          percentage: 10,
          isActive: true
        },
        {
          userId: user.id,
          setId: createdSets[2].id,
          alertType: "below",
          targetPrice: 800.00,
          isActive: true
        }
      ];
      
      for (const alert of priceAlerts) {
        await this.createPriceAlert(alert);
      }
      
      // Add sample notification
      const notification: InsertNotification = {
        userId: user.id,
        title: "Welcome to BrickTrax",
        message: "Track your LEGO collection and create price alerts to maximize your investment!",
        type: "system"
      };
      
      await this.createNotification(notification);
      
      console.log("Database initialized with sample data");
    }
  }
}

export const storage = new DatabaseStorage();
