import { Request, Response } from "express";
import { z } from "zod";
import { storage } from "../storage";
import { insertPriceAlertSchema } from "@shared/schema";

/**
 * Get all price alerts for a user
 * @param req Request with user ID in params
 * @param res Response object
 */
export async function getUserPriceAlerts(req: Request, res: Response) {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    
    const alerts = await storage.getUserPriceAlerts(userId);
    res.json(alerts);
  } catch (error) {
    console.error("Error fetching user price alerts:", error);
    res.status(500).json({ message: "Failed to fetch price alerts" });
  }
}

/**
 * Get a specific price alert by ID
 * @param req Request with alert ID in params
 * @param res Response object
 */
export async function getPriceAlert(req: Request, res: Response) {
  try {
    const alertId = parseInt(req.params.id);
    if (isNaN(alertId)) {
      return res.status(400).json({ message: "Invalid alert ID" });
    }
    
    const alert = await storage.getPriceAlert(alertId);
    if (!alert) {
      return res.status(404).json({ message: "Price alert not found" });
    }
    
    res.json(alert);
  } catch (error) {
    console.error("Error fetching price alert:", error);
    res.status(500).json({ message: "Failed to fetch price alert" });
  }
}

/**
 * Create a new price alert
 * @param req Request with alert data in body
 * @param res Response object
 */
export async function createPriceAlert(req: Request, res: Response) {
  try {
    // Validate request body against schema
    const validatedData = insertPriceAlertSchema.parse(req.body);
    
    // Create the price alert
    const alert = await storage.createPriceAlert(validatedData);
    
    res.status(201).json(alert);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: "Invalid alert data", 
        errors: error.errors 
      });
    }
    
    console.error("Error creating price alert:", error);
    res.status(500).json({ message: "Failed to create price alert" });
  }
}

/**
 * Update a price alert
 * @param req Request with alert ID in params and update data in body
 * @param res Response object
 */
export async function updatePriceAlert(req: Request, res: Response) {
  try {
    const alertId = parseInt(req.params.id);
    if (isNaN(alertId)) {
      return res.status(400).json({ message: "Invalid alert ID" });
    }
    
    // Get existing alert to check if it exists
    const existingAlert = await storage.getPriceAlert(alertId);
    if (!existingAlert) {
      return res.status(404).json({ message: "Price alert not found" });
    }
    
    // Validate request body for partial update
    // We'll allow partial updates here
    const updateData = req.body;
    
    // Update the alert
    const updatedAlert = await storage.updatePriceAlert(alertId, updateData);
    
    res.json(updatedAlert);
  } catch (error) {
    console.error("Error updating price alert:", error);
    res.status(500).json({ message: "Failed to update price alert" });
  }
}

/**
 * Delete a price alert
 * @param req Request with alert ID in params
 * @param res Response object
 */
export async function deletePriceAlert(req: Request, res: Response) {
  try {
    const alertId = parseInt(req.params.id);
    if (isNaN(alertId)) {
      return res.status(400).json({ message: "Invalid alert ID" });
    }
    
    const success = await storage.deletePriceAlert(alertId);
    if (!success) {
      return res.status(404).json({ message: "Price alert not found" });
    }
    
    res.status(204).end();
  } catch (error) {
    console.error("Error deleting price alert:", error);
    res.status(500).json({ message: "Failed to delete price alert" });
  }
}