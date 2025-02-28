import type { Express } from "express";
import { storage } from "../storage";
import { getCompleteSetData } from "./externalApis";
import { getRebrickableSetData, getThemeName, isSetRetired } from "./rebrickableApi";
import { simulatePriceHistory, getPriceHistory, calculateGrowthPercentage } from "./priceTrackingApi";
import { LegoSet, InsertLegoSet } from "@shared/schema";

/**
 * Registers all API integration routes
 * @param app Express application
 */
export function registerApiIntegrationRoutes(app: Express): void {
  // Route to fetch a set from external APIs and add it to the database
  app.post("/api/sets/fetch-external", async (req, res) => {
    try {
      const { setNumber } = req.body;
      
      if (!setNumber) {
        return res.status(400).json({ message: "Set number is required" });
      }
      
      // Check if the set already exists in our database
      const existingSet = await storage.getLegoSetByNumber(setNumber);
      if (existingSet) {
        return res.status(200).json({ 
          message: "Set already exists in database", 
          set: existingSet 
        });
      }
      
      // Fetch complete set data from external APIs
      const setData = await getCompleteSetData(setNumber);
      
      // Add the set to our database
      const newSet = await storage.createLegoSet(setData);
      
      // Generate simulated price history (in production, this would use real data)
      simulatePriceHistory(setNumber, newSet.currentValue);
      
      res.status(201).json({
        message: "Set added successfully",
        set: newSet
      });
    } catch (error) {
      console.error("Error fetching external set data:", error);
      res.status(500).json({ 
        message: "Failed to fetch set from external APIs",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });
  
  // Route to update the current value of a set from external sources
  app.post("/api/sets/:id/update-value", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const set = await storage.getLegoSet(id);
      
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      // In production, this would call the real APIs
      // For now, we'll simulate a value update with a small random change
      const currentValue = set.currentValue;
      const randomChange = (Math.random() * 0.1) - 0.05; // Random between -5% and +5%
      const newValue = Math.round((currentValue * (1 + randomChange)) * 100) / 100;
      
      // Update the set in the database
      const updatedSet = await storage.updateLegoSet(id, { currentValue: newValue });
      
      res.status(200).json({
        message: "Set value updated successfully",
        previousValue: currentValue,
        newValue: newValue,
        set: updatedSet
      });
    } catch (error) {
      console.error("Error updating set value:", error);
      res.status(500).json({ 
        message: "Failed to update set value",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });
  
  // Route to get price history for a set
  app.get("/api/sets/:setNumber/price-history", async (req, res) => {
    try {
      const { setNumber } = req.params;
      const set = await storage.getLegoSetByNumber(setNumber);
      
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      // Get price history (or generate it if it doesn't exist)
      let priceHistory = getPriceHistory(setNumber);
      if (!priceHistory) {
        simulatePriceHistory(setNumber, set.currentValue);
        priceHistory = getPriceHistory(setNumber);
      }
      
      res.status(200).json(priceHistory);
    } catch (error) {
      console.error("Error fetching price history:", error);
      res.status(500).json({ 
        message: "Failed to fetch price history",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });
  
  // Route to get retirement status for a set
  app.get("/api/sets/:setNumber/retirement-status", async (req, res) => {
    try {
      const { setNumber } = req.params;
      const set = await storage.getLegoSetByNumber(setNumber);
      
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      // Check retirement status
      const retired = await isSetRetired(setNumber);
      
      // If retirement status has changed, update in database
      if (retired !== set.isRetired) {
        await storage.updateLegoSet(set.id, { isRetired: retired });
      }
      
      res.status(200).json({
        setNumber,
        isRetired: retired,
        releaseYear: set.releaseYear,
        age: new Date().getFullYear() - set.releaseYear
      });
    } catch (error) {
      console.error("Error checking retirement status:", error);
      res.status(500).json({ 
        message: "Failed to check retirement status",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });
  
  // Route to calculate investment metrics for a set
  app.get("/api/sets/:setNumber/investment-metrics", async (req, res) => {
    try {
      const { setNumber } = req.params;
      const { period } = req.query;
      const periodDays = period ? parseInt(period as string) : 30;
      
      const set = await storage.getLegoSetByNumber(setNumber);
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      // Get price history or generate it
      let priceHistory = getPriceHistory(setNumber);
      if (!priceHistory) {
        simulatePriceHistory(setNumber, set.currentValue);
        priceHistory = getPriceHistory(setNumber);
      }
      
      // Calculate growth percentage
      const growthPercentage = calculateGrowthPercentage(setNumber, periodDays);
      
      // Calculate return on retail (how much it's grown since retail price)
      const returnOnRetail = ((set.currentValue - set.retailPrice) / set.retailPrice) * 100;
      
      res.status(200).json({
        setNumber,
        name: set.name,
        currentValue: set.currentValue,
        retailPrice: set.retailPrice,
        periodGrowth: growthPercentage,
        periodDays,
        returnOnRetail,
        isRetired: set.isRetired,
        releaseYear: set.releaseYear
      });
    } catch (error) {
      console.error("Error calculating investment metrics:", error);
      res.status(500).json({ 
        message: "Failed to calculate investment metrics",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });
}