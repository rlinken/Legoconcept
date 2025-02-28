import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertUserCollectionSchema, insertMarketTransactionSchema } from "@shared/schema";
import { registerApiIntegrationRoutes } from './api/legoApiIntegration';
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // GET /api/sets - Get all lego sets (with optional pagination)
  app.get("/api/sets", async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;
    const sets = await storage.getLegoSets(limit, offset);
    res.json(sets);
  });

  // GET /api/sets/:id - Get a specific lego set by ID
  app.get("/api/sets/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const set = await storage.getLegoSet(id);
    if (!set) {
      return res.status(404).json({ message: "Set not found" });
    }
    res.json(set);
  });

  // GET /api/sets/number/:setNumber - Get a lego set by set number
  app.get("/api/sets/number/:setNumber", async (req, res) => {
    const setNumber = req.params.setNumber;
    const set = await storage.getLegoSetByNumber(setNumber);
    if (!set) {
      return res.status(404).json({ message: "Set not found" });
    }
    res.json(set);
  });

  // GET /api/sets/search/:query - Search for lego sets
  app.get("/api/sets/search/:query", async (req, res) => {
    const query = req.params.query;
    const sets = await storage.searchLegoSets(query);
    res.json(sets);
  });

  // GET /api/collections/:userId - Get all collections for a user
  app.get("/api/collections/:userId", async (req, res) => {
    const userId = parseInt(req.params.userId);
    const collections = await storage.getUserCollections(userId);
    res.json(collections);
  });

  // POST /api/collections - Create a new collection item
  app.post("/api/collections", async (req, res) => {
    try {
      const collection = insertUserCollectionSchema.parse(req.body);
      const newCollection = await storage.createUserCollection(collection);
      res.status(201).json(newCollection);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid collection data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create collection" });
    }
  });

  // PUT /api/collections/:id - Update a collection item
  app.put("/api/collections/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    try {
      const updatedCollection = await storage.updateUserCollection(id, req.body);
      if (!updatedCollection) {
        return res.status(404).json({ message: "Collection not found" });
      }
      res.json(updatedCollection);
    } catch (error) {
      res.status(500).json({ message: "Failed to update collection" });
    }
  });

  // DELETE /api/collections/:id - Delete a collection item
  app.delete("/api/collections/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const success = await storage.deleteUserCollection(id);
    if (!success) {
      return res.status(404).json({ message: "Collection not found" });
    }
    res.status(204).send();
  });

  // GET /api/marketplace - Get all active marketplace listings
  app.get("/api/marketplace", async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;
    const listings = await storage.getMarketListings(limit, offset);
    res.json(listings);
  });

  // GET /api/marketplace/:id - Get a specific marketplace listing
  app.get("/api/marketplace/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const listing = await storage.getMarketListing(id);
    if (!listing) {
      return res.status(404).json({ message: "Listing not found" });
    }
    res.json(listing);
  });

  // POST /api/marketplace/:collectionId - Create a marketplace listing from a collection item
  app.post("/api/marketplace/:collectionId", async (req, res) => {
    const collectionId = parseInt(req.params.collectionId);
    const collection = await storage.getUserCollection(collectionId);
    if (!collection) {
      return res.status(404).json({ message: "Collection not found" });
    }

    try {
      const { price, condition } = req.body;
      const listing = await storage.createMarketListing({
        collectionId,
        userId: collection.userId,
        setId: collection.setId,
        price,
        condition,
        status: "active"
      });
      
      // Update collection to mark as for sale
      await storage.updateUserCollection(collectionId, {
        forSale: true,
        askingPrice: price
      });
      
      res.status(201).json(listing);
    } catch (error) {
      res.status(500).json({ message: "Failed to create listing" });
    }
  });

  // PUT /api/marketplace/:id - Update a marketplace listing
  app.put("/api/marketplace/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    try {
      const updatedListing = await storage.updateMarketListing(id, req.body);
      if (!updatedListing) {
        return res.status(404).json({ message: "Listing not found" });
      }
      res.json(updatedListing);
    } catch (error) {
      res.status(500).json({ message: "Failed to update listing" });
    }
  });

  // DELETE /api/marketplace/:id - Delete a marketplace listing
  app.delete("/api/marketplace/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const listing = await storage.getMarketListing(id);
    if (!listing) {
      return res.status(404).json({ message: "Listing not found" });
    }
    
    // Update the collection to mark as not for sale
    await storage.updateUserCollection(listing.collectionId, {
      forSale: false,
      askingPrice: null
    });
    
    const success = await storage.deleteMarketListing(id);
    if (!success) {
      return res.status(500).json({ message: "Failed to delete listing" });
    }
    
    res.status(204).send();
  });

  // POST /api/transactions - Create a new transaction (buy a listing)
  app.post("/api/transactions", async (req, res) => {
    try {
      const transaction = insertMarketTransactionSchema.parse(req.body);
      const listing = await storage.getMarketListing(transaction.listingId);
      if (!listing) {
        return res.status(404).json({ message: "Listing not found" });
      }
      
      if (listing.status !== "active") {
        return res.status(400).json({ message: "Listing is not active" });
      }
      
      // Create the transaction
      const newTransaction = await storage.createMarketTransaction(transaction);
      
      // Update the listing status to sold
      await storage.updateMarketListing(listing.id, { status: "sold" });
      
      // Update the collection to mark as not for sale
      await storage.updateUserCollection(listing.collectionId, {
        forSale: false,
        askingPrice: null
      });
      
      res.status(201).json(newTransaction);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid transaction data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create transaction" });
    }
  });

  // GET /api/transactions/:userId - Get transactions for a user
  app.get("/api/transactions/:userId", async (req, res) => {
    const userId = parseInt(req.params.userId);
    const transactions = await storage.getMarketTransactionsByUser(userId);
    res.json(transactions);
  });

  // Register API integration routes
  registerApiIntegrationRoutes(app);

  const httpServer = createServer(app);

  return httpServer;
}
