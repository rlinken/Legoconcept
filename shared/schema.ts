import { pgTable, text, serial, integer, boolean, timestamp, doublePrecision, json, real, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User schema
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name"),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  bio: text("bio"),
  dreamLego: text("dream_lego"),
  firstLego: text("first_lego"),
  avatarUrl: text("avatar_url"),
  isAdmin: boolean("is_admin").default(false).notNull(),
  // Stripe Connect related fields
  stripeAccountId: text("stripe_account_id"),
  stripeAccountStatus: text("stripe_account_status"),
  isSeller: boolean("is_seller").default(false).notNull(),
  sellerOnboardedAt: timestamp("seller_onboarded_at"),
  // User ratings and transaction data
  rating: real("rating").default(0),
  transactionCount: integer("transaction_count").default(0),
  // Privacy settings
  isPublicProfile: boolean("is_public_profile").default(true).notNull(),
  showCollection: boolean("show_collection").default(true).notNull(),
  showWatchlist: boolean("show_watchlist").default(false).notNull(),
  showBio: boolean("show_bio").default(true).notNull(),
});

// Lego set schema
export const legoSets = pgTable("lego_sets", {
  id: serial("id").primaryKey(),
  setNumber: text("set_number").notNull().unique(),
  name: text("name").notNull(),
  theme: text("theme").notNull(),
  retailPrice: doublePrecision("retail_price").notNull(),
  currentValue: doublePrecision("current_value").notNull(),
  releaseYear: integer("release_year").notNull(),
  isRetired: boolean("is_retired").default(false).notNull(),
  pieceCount: integer("piece_count").notNull(),
  imageUrl: text("image_url").notNull(),
  // Additional fields for enhanced metadata
  minifigCount: integer("minifig_count").default(0),
  tags: text("tags").default(''),
  lastUpdated: timestamp("last_updated").defaultNow(),
});

// User collection schema (relates users to their lego sets)
export const userCollections = pgTable("user_collections", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  setId: integer("set_id").notNull().references(() => legoSets.id),
  purchasePrice: doublePrecision("purchase_price").notNull(),
  purchaseDate: timestamp("purchase_date").notNull(),
  condition: text("condition").notNull(), // Primary condition category
  conditionDetails: json("condition_details").$type<{
    isSealed: boolean;        // Still factory sealed
    hasBox: boolean;          // Original box included
    boxCondition: string;     // Excellent, Good, Fair, Poor, None
    hasInstructions: boolean; // Original instructions included
    isComplete: boolean;      // All pieces included
    hasMissingPieces: boolean; // Any pieces missing
    missingPieceCount: number; // Number of missing pieces
    hasMissingMinifigs: boolean; // Any minifigures missing
    hasStickers: boolean;     // Stickers applied or included
    stickersApplied: boolean; // Are stickers applied to the model
    additionalIssues: string[]; // Any other issues ["discolored", "scratched", etc.]
  }>(),
  forSale: boolean("for_sale").default(false).notNull(),
  askingPrice: doublePrecision("asking_price"),
  notes: text("notes"),
});

// Market listings schema (for marketplace functionality)
export const marketListings = pgTable("market_listings", {
  id: serial("id").primaryKey(),
  collectionId: integer("collection_id").notNull().references(() => userCollections.id),
  userId: integer("user_id").notNull().references(() => users.id),
  setId: integer("set_id").notNull().references(() => legoSets.id),
  price: doublePrecision("price").notNull(),
  condition: text("condition").notNull(),
  description: text("description"),
  listedDate: timestamp("listed_date").defaultNow().notNull(),
  status: text("status").notNull(), // "active", "sold", "cancelled"
});

// Market transactions schema (record of completed transactions)
export const marketTransactions = pgTable("market_transactions", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id").notNull().references(() => marketListings.id),
  buyerId: integer("buyer_id").notNull().references(() => users.id),
  sellerId: integer("seller_id").notNull().references(() => users.id),
  price: doublePrecision("price").notNull(),
  platformFee: doublePrecision("platform_fee"),
  paymentIntentId: text("payment_intent_id"),
  transactionDate: timestamp("transaction_date").defaultNow().notNull(),
  status: text("status").notNull(), // "completed", "refunded", "disputed"
});

// User watchlist schema (for tracking sets users are interested in)
export const watchlistItems = pgTable("watchlist_items", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  setId: integer("set_id").notNull().references(() => legoSets.id),
  addedDate: timestamp("added_date").defaultNow().notNull(),
});

// Price alerts schema (for alerting users about price changes)
export const priceAlerts = pgTable("price_alerts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  setId: integer("set_id").notNull().references(() => legoSets.id),
  targetPrice: doublePrecision("target_price").notNull(),
  alertType: text("alert_type").notNull(), // "above", "below", "percentage_increase", "percentage_decrease"
  percentage: doublePrecision("percentage"), // Only used for percentage alerts
  createdAt: timestamp("created_at").defaultNow().notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  lastTriggered: timestamp("last_triggered"),
});

// User notifications schema
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull(), // "price_alert", "market_listing", "system"
  relatedId: integer("related_id"), // Optional ID of related entity (set, listing, etc.)
  relatedType: text("related_type"), // "set", "listing", etc.
  metadata: json("metadata"), // Additional data as JSON
  createdAt: timestamp("created_at").defaultNow().notNull(),
  isRead: boolean("is_read").default(false).notNull(),
});

// Message conversations schema (tracks conversation threads between users)
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  listingId: integer("listing_id").references(() => marketListings.id), // Optional - if conversation is about a specific listing
});

// Conversation participants schema (links users to conversations)
export const conversationParticipants = pgTable("conversation_participants", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id),
  userId: integer("user_id").notNull().references(() => users.id),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
  lastReadMessageId: integer("last_read_message_id"), // To track which messages are unread
});

// Messages schema (the actual messages in conversations)
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id),
  senderId: integer("sender_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
  readAt: timestamp("read_at"), // Null if unread
});

// Collection Shares schema (for sharing collection snapshots)
export const collectionShares = pgTable("collection_shares", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  shareToken: text("share_token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  lastAccessedAt: timestamp("last_accessed_at"),
  isActive: boolean("is_active").default(true).notNull(),
});

// Seller Verification schema (for tracking seller verification process)
export const sellerVerifications = pgTable("seller_verifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id).unique(),
  status: text("status").notNull().default("pending"), // "pending", "approved", "rejected"
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: integer("reviewed_by").references(() => users.id), // Admin who reviewed the verification
  identityVerified: boolean("identity_verified").default(false),
  addressVerified: boolean("address_verified").default(false),
  inventoryVerified: boolean("inventory_verified").default(false),
  rejectionReason: text("rejection_reason"),
  
  // Personal information for verification
  fullName: text("full_name").notNull(),
  dateOfBirth: text("date_of_birth").notNull(),
  // ID document details
  documentType: text("document_type").notNull(), // "passport", "drivers_license", "national_id"
  documentId: text("document_id").notNull(),
  documentExpiry: text("document_expiry"),
  
  // Address information
  address: jsonb("address").$type<{
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    phone?: string;
  }>().notNull(),
  
  // Document image URLs (would normally be securely stored)
  identityDocumentUrl: text("identity_document_url").notNull(),
  addressDocumentUrl: text("address_document_url").notNull(),
  inventoryPhotoUrl: text("inventory_photo_url").notNull(),
  
  // Additional verification data
  notes: text("notes"),
  adminNotes: text("admin_notes"),
  verificationData: jsonb("verification_data"), // Additional verification data as needed
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Insert schemas
// We'll add this back after migration

export const insertUserSchema = createInsertSchema(users).pick({
  name: true,
  username: true,
  password: true,
  email: true,
  bio: true,
  dreamLego: true,
  firstLego: true,
  avatarUrl: true,
  isAdmin: true,
  isPublicProfile: true,
  showCollection: true,
  showWatchlist: true,
  showBio: true,
});

export const insertLegoSetSchema = createInsertSchema(legoSets).pick({
  setNumber: true,
  name: true,
  theme: true,
  retailPrice: true,
  currentValue: true,
  releaseYear: true,
  isRetired: true,
  pieceCount: true,
  imageUrl: true,
  minifigCount: true,
  tags: true,
  lastUpdated: true,
});

export const insertUserCollectionSchema = createInsertSchema(userCollections).pick({
  userId: true,
  setId: true,
  purchasePrice: true,
  purchaseDate: true,
  condition: true,
  conditionDetails: true,
  forSale: true,
  askingPrice: true,
  notes: true,
});

export const insertMarketListingSchema = createInsertSchema(marketListings).pick({
  collectionId: true,
  userId: true,
  setId: true,
  price: true,
  condition: true,
  description: true,
  status: true,
});

export const insertMarketTransactionSchema = createInsertSchema(marketTransactions).pick({
  listingId: true,
  buyerId: true,
  sellerId: true,
  price: true,
  platformFee: true,
  paymentIntentId: true,
  status: true,
});

export const insertWatchlistItemSchema = createInsertSchema(watchlistItems).pick({
  userId: true,
  setId: true,
});

export const insertPriceAlertSchema = createInsertSchema(priceAlerts).pick({
  userId: true,
  setId: true,
  targetPrice: true,
  alertType: true,
  percentage: true,
  isActive: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).pick({
  userId: true,
  title: true,
  message: true,
  type: true,
  relatedId: true,
  relatedType: true,
  metadata: true,
  isRead: true,
});

export const insertConversationSchema = createInsertSchema(conversations).pick({
  listingId: true,
});

export const insertConversationParticipantSchema = createInsertSchema(conversationParticipants).pick({
  conversationId: true,
  userId: true,
  lastReadMessageId: true,
});

export const insertMessageSchema = createInsertSchema(messages).pick({
  conversationId: true,
  senderId: true,
  content: true,
});

export const insertCollectionShareSchema = createInsertSchema(collectionShares).pick({
  userId: true,
  shareToken: true,
  expiresAt: true,
  isActive: true,
});

export const insertSellerVerificationSchema = createInsertSchema(sellerVerifications).pick({
  userId: true,
  fullName: true,
  dateOfBirth: true,
  documentType: true,
  documentId: true,
  documentExpiry: true,
  address: true,
  identityDocumentUrl: true,
  addressDocumentUrl: true,
  inventoryPhotoUrl: true,
  notes: true,
});

// Admin activity logs schema
export const adminLogs = pgTable("admin_logs", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").notNull().references(() => users.id),
  action: text("action").notNull(), // "login", "create_user", "update_user", "delete_listing", etc.
  entityType: text("entity_type"), // "user", "listing", "verification", etc.
  entityId: integer("entity_id"), // ID of the related entity
  details: jsonb("details"), // Details about the action
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const insertAdminLogSchema = createInsertSchema(adminLogs).pick({
  adminId: true,
  action: true,
  entityType: true,
  entityId: true,
  details: true,
  ipAddress: true,
  userAgent: true,
});

// Types
// We'll add these back after implementing the admin table
// export type InsertAdminRole = z.infer<typeof insertAdminRoleSchema>;
// export type AdminRole = typeof adminRoles.$inferSelect;

export type InsertAdminLog = z.infer<typeof insertAdminLogSchema>;
export type AdminLog = typeof adminLogs.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertLegoSet = z.infer<typeof insertLegoSetSchema>;
export type LegoSet = typeof legoSets.$inferSelect;

export type InsertUserCollection = z.infer<typeof insertUserCollectionSchema>;
export type UserCollection = typeof userCollections.$inferSelect;

export type InsertMarketListing = z.infer<typeof insertMarketListingSchema>;
export type MarketListing = typeof marketListings.$inferSelect;

export type InsertMarketTransaction = z.infer<typeof insertMarketTransactionSchema>;
export type MarketTransaction = typeof marketTransactions.$inferSelect;

export type InsertWatchlistItem = z.infer<typeof insertWatchlistItemSchema>;
export type WatchlistItem = typeof watchlistItems.$inferSelect;

export type InsertPriceAlert = z.infer<typeof insertPriceAlertSchema>;
export type PriceAlert = typeof priceAlerts.$inferSelect;

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Conversation = typeof conversations.$inferSelect;

export type InsertConversationParticipant = z.infer<typeof insertConversationParticipantSchema>;
export type ConversationParticipant = typeof conversationParticipants.$inferSelect;

export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

export type InsertCollectionShare = z.infer<typeof insertCollectionShareSchema>;
export type CollectionShare = typeof collectionShares.$inferSelect;

export type InsertSellerVerification = z.infer<typeof insertSellerVerificationSchema>;
export type SellerVerification = typeof sellerVerifications.$inferSelect;

// Combined types for frontend use
export type CollectionItemWithDetails = UserCollection & {
  legoSet: LegoSet;
};

export type MarketListingWithDetails = MarketListing & {
  legoSet: LegoSet;
  seller: User;
};

export type WatchlistItemWithDetails = WatchlistItem & {
  legoSet: LegoSet;
};

export type PriceAlertWithDetails = PriceAlert & {
  legoSet: LegoSet;
};
