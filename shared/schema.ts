import { pgTable, text, serial, integer, boolean, timestamp, doublePrecision, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User schema
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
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
});

// User collection schema (relates users to their lego sets)
export const userCollections = pgTable("user_collections", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  setId: integer("set_id").notNull().references(() => legoSets.id),
  purchasePrice: doublePrecision("purchase_price").notNull(),
  purchaseDate: timestamp("purchase_date").notNull(),
  condition: text("condition").notNull(),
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

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  email: true,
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
});

export const insertUserCollectionSchema = createInsertSchema(userCollections).pick({
  userId: true,
  setId: true,
  purchasePrice: true,
  purchaseDate: true,
  condition: true,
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
  status: true,
});

export const insertMarketTransactionSchema = createInsertSchema(marketTransactions).pick({
  listingId: true,
  buyerId: true,
  sellerId: true,
  price: true,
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
});

// Types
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
