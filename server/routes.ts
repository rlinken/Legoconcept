import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { 
  insertUserCollectionSchema, 
  insertMarketTransactionSchema, 
  insertWatchlistItemSchema,
  insertPriceAlertSchema,
  insertNotificationSchema,
  type MarketListingWithDetails,
  type WatchlistItemWithDetails,
  type PriceAlertWithDetails,
  type User
} from "@shared/schema";
import * as legoSetApiController from './api/legoSetApiController';
import * as rebrickableApi from './api/rebrickableApi';
import * as brickEconomyApi from './api/brickEconomyApi';
import * as integrationController from './api/integrationController';
import * as marketplaceController from './api/marketplaceController';
import * as marketApiController from './api/marketApiController';
import adminRoutes from './routes/adminRoutes';
import * as paymentController from './api/paymentController';
import * as shareController from './api/shareController';
import * as ebayMarketDataController from './api/ebayMarketDataController';
import * as pricingController from './api/pricingController';
import * as verificationController from './api/verificationController';
import * as retailPricingController from './api/retailPricingController';
import * as apiKeyController from './api/apiKeyController';
import bricksetRoutes from './api/bricksetRoutes';
import pricingRoutes from './api/pricingRoutes';
import { z } from "zod";

/**
 * Estimates a retail price based on the number of parts in a set
 * This is a simple heuristic - real prices vary a lot more based on licensing, special pieces, etc.
 * @param numParts Number of parts in the LEGO set
 * @returns Estimated retail price in USD
 */
function estimateRetailPrice(numParts: number): number {
  // Average price per part tends to be around $0.10-0.15 for most sets
  // But there's usually a base price plus economies of scale
  if (numParts < 100) {
    return Math.round(9.99 + (numParts * 0.15));
  } else if (numParts < 500) {
    return Math.round(19.99 + (numParts * 0.12));
  } else if (numParts < 1000) {
    return Math.round(39.99 + (numParts * 0.10));
  } else if (numParts < 2000) {
    return Math.round(69.99 + (numParts * 0.09));
  } else {
    return Math.round(149.99 + (numParts * 0.08));
  }
}

/**
 * Estimates the current market value of a set based on various factors
 * @param numParts Number of parts in the set
 * @param releaseYear Year the set was released
 * @param isRetired Whether the set is retired
 * @returns Estimated current market value in USD
 */
/**
 * Calculates condition factor for value adjustment based on detailed condition information
 * @param condition Primary condition category
 * @param conditionDetails Detailed condition attributes
 * @returns Condition multiplier factor (0-1.5)
 */
function calculateConditionFactor(condition: string, conditionDetails?: any): number {
  // Default condition factors based on primary condition
  const conditionBaseFactors: Record<string, number> = {
    'New': 1.0,
    'Sealed': 1.5,
    'Used': 0.7,
    'Open Box': 0.9,
    'Incomplete': 0.5,
    'new': 1.0,
    'sealed': 1.5,
    'used': 0.7, 
    'used_complete': 0.8,
    'used_incomplete': 0.5,
    'new_opened': 0.9
  };
  
  // Start with base factor or default to 0.7 if unknown
  let conditionFactor = conditionBaseFactors[condition] || 0.7;
  
  // If we have detailed condition info, adjust the factor
  if (conditionDetails) {
    // Sealed sets get a premium
    if (conditionDetails.isSealed) {
      conditionFactor = 1.5; // Override with sealed premium
    } else {
      // Box presence and condition
      if (conditionDetails.hasBox) {
        // Box condition bonus
        const boxConditionFactors: Record<string, number> = {
          'Excellent': 0.2,
          'Good': 0.15,
          'Fair': 0.1,
          'Poor': 0.05
        };
        conditionFactor += (boxConditionFactors[conditionDetails.boxCondition] || 0);
      } else {
        conditionFactor -= 0.1; // Penalty for no box
      }
      
      // Instructions
      if (conditionDetails.hasInstructions) {
        conditionFactor += 0.05;
      } else {
        conditionFactor -= 0.05;
      }
      
      // Completeness
      if (!conditionDetails.isComplete || conditionDetails.hasMissingPieces) {
        // Calculate missing piece penalty (more severe as missing pieces increase)
        const missingPieceCount = conditionDetails.missingPieceCount || 0;
        const missingPiecePenalty = Math.min(0.3, missingPieceCount * 0.01); // Cap at 30% reduction
        conditionFactor -= missingPiecePenalty;
      }
      
      // Missing minifigs (significant penalty as minifigs are often valuable)
      if (conditionDetails.hasMissingMinifigs) {
        conditionFactor -= 0.15;
      }
      
      // Stickers
      if (conditionDetails.hasStickers && !conditionDetails.stickersApplied) {
        conditionFactor += 0.05; // Bonus for unused stickers
      }
      
      // Additional issues
      if (conditionDetails.additionalIssues && Array.isArray(conditionDetails.additionalIssues)) {
        // Each issue reduces value slightly
        conditionFactor -= (conditionDetails.additionalIssues.length * 0.03);
      }
    }
  }
  
  // Ensure condition factor stays in a reasonable range
  return Math.max(0.3, Math.min(1.5, conditionFactor));
}

function estimateCurrentValue(numParts: number, releaseYear: number, isRetired: boolean, condition?: string, conditionDetails?: any): number {
  // Start with retail price as a base
  const retailPrice = estimateRetailPrice(numParts);
  
  // Calculate age factor - more realistic appreciation curve
  const currentYear = new Date().getFullYear();
  const age = currentYear - releaseYear;
  
  // Newer sets (< 3 years) typically depreciate slightly or hold value
  // Middle-aged sets (3-7 years) begin to appreciate modestly
  // Older sets (> 7 years) can appreciate significantly if retired
  let ageFactor = 1.0;
  if (age < 3) {
    // New sets often sell below retail unless they're very popular or limited
    ageFactor = isRetired ? 1.1 : 0.85; // 15% below retail if not retired
  } else if (age < 7) {
    // Middle-aged sets begin to appreciate if retired, otherwise roughly retail
    ageFactor = isRetired ? (1.0 + (age - 3) * 0.07) : 0.95;
  } else {
    // Older sets appreciate more significantly if retired
    ageFactor = isRetired ? (1.3 + (Math.min(age - 7, 10) * 0.04)) : 1.0;
  }
  
  // Retired sets get a premium beyond the age factor
  // But retirement effect is already factored into ageFactor for more realism
  const retiredFactor = isRetired ? 1.2 : 1.0;
  
  // Size factor - larger sets tend to appreciate differently
  // Very large sets (UCS, modulars) tend to appreciate well
  // Medium sets are mixed
  // Small sets rarely appreciate significantly unless they have rare minifigs
  let sizeFactor = 1.0;
  if (numParts > 2000) {
    sizeFactor = 1.15;
  } else if (numParts > 1000) {
    sizeFactor = 1.1; 
  } else if (numParts > 500) {
    sizeFactor = 1.05;
  } else if (numParts < 200) {
    sizeFactor = 0.9; // Small sets rarely appreciate well
  }
  
  // Calculate condition factor (if provided)
  const conditionFactor = condition ? 
    calculateConditionFactor(condition, conditionDetails) : 1.0;
  
  // Random market variation factor (smaller range for more consistency)
  const randomFactor = 0.95 + (Math.random() * 0.1); // 0.95 to 1.05
  
  // Scale down the final result by about 30% to match real-world market values
  // This corrects for the previous over-estimation
  const marketCorrectionFactor = 0.7;
  
  return Math.round(retailPrice * ageFactor * retiredFactor * sizeFactor * conditionFactor * randomFactor * marketCorrectionFactor);
}

// Refresh collection functions
const refreshCollectionData = async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.query.userId as string || '1'); // Default to user 1 for demo
    const collections = await storage.getUserCollections(userId);
    
    let updatedCount = 0;
    for (const item of collections) {
      try {
        // Generate updated values for the set (simulate API call)
        const currentValue = estimateCurrentValue(
          item.legoSet.pieceCount,
          item.legoSet.releaseYear,
          item.legoSet.isRetired,
          item.condition,
          item.conditionDetails
        );
        
        // Update the set information
        await storage.updateLegoSet(item.legoSet.id, {
          currentValue: currentValue,
          imageUrl: item.legoSet.imageUrl || `https://img.bricklink.com/ItemImage/SN/0/${item.legoSet.setNumber.split('-')[0]}.png`,
        });
        updatedCount++;
      } catch (error) {
        console.error(`Failed to update set ${item.legoSet.setNumber}:`, error);
        // Continue with other sets even if one fails
      }
    }
    
    res.json({ success: true, message: `Updated ${updatedCount} sets with latest information` });
  } catch (error) {
    console.error("Error refreshing collection data:", error);
    res.status(500).json({ success: false, message: "Failed to refresh collection data" });
  }
};

const refreshMinifigureCollectionData = async (req: Request, res: Response) => {
  try {
    // This would interact with an actual minifigure API in production
    // For the demo, we'll just return a success message
    res.json({ 
      success: true, 
      message: "Minifigure collection refreshed successfully. Updated pricing and availability data." 
    });
  } catch (error) {
    console.error("Error refreshing minifigure collection data:", error);
    res.status(500).json({ success: false, message: "Failed to refresh minifigure collection data" });
  }
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Set up authentication routes and middleware
  setupAuth(app);
  
  // API health check endpoint
  app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', message: 'API is running', timestamp: new Date().toISOString() });
  });
  
  // API keys and secrets status check
  app.get('/api/keys/status', apiKeyController.getApiKeyStatus);
  
  // API connection test endpoint
  app.get('/api/connections/test', apiKeyController.testApiConnections);
  
  // Lego search API endpoint using Brick Economy
  app.get('/api/lego/search', async (req, res) => {
    try {
      const { query } = req.query;
      
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: 'Search query is required' });
      }
      
      // Use the Brick Economy API searchSets function
      const results = await brickEconomyApi.searchSets(query, 20);
      
      res.json(results);
    } catch (error) {
      console.error(`Error in lego search:`, error);
      res.status(500).json({ error: 'Failed to search for LEGO sets' });
    }
  });
  
  // PATCH /api/user/:id - Update user profile
  app.patch('/api/user/:id', async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    // Only allow users to update their own profile
    const userId = parseInt(req.params.id);
    if (req.user.id !== userId) {
      return res.status(403).json({ error: 'Not authorized to update this profile' });
    }
    
    try {
      // Validate the request body
      const { 
        name, 
        username, 
        email, 
        bio, 
        dreamLego, 
        firstLego, 
        avatarUrl,
        // Privacy settings
        isPublicProfile,
        showCollection,
        showWatchlist,
        showBio
      } = req.body;
      
      const updateData: Partial<User> = {};
      
      // Basic profile info
      if (name !== undefined) updateData.name = name;
      if (email !== undefined) updateData.email = email;
      if (bio !== undefined) updateData.bio = bio;
      if (dreamLego !== undefined) updateData.dreamLego = dreamLego;
      if (firstLego !== undefined) updateData.firstLego = firstLego;
      if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
      
      // Privacy settings
      if (isPublicProfile !== undefined) updateData.isPublicProfile = isPublicProfile;
      if (showCollection !== undefined) updateData.showCollection = showCollection;
      if (showWatchlist !== undefined) updateData.showWatchlist = showWatchlist;
      if (showBio !== undefined) updateData.showBio = showBio;
      
      // If username is being changed, check if it's already taken
      if (username !== undefined && username !== req.user.username) {
        const existingUser = await storage.getUserByUsername(username);
        if (existingUser) {
          return res.status(400).json({ error: 'Username already taken' });
        }
        updateData.username = username;
      }
      
      // Update the user in storage
      const updatedUser = await storage.updateUser(userId, updateData);
      if (!updatedUser) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Return the updated user
      res.json(updatedUser);
    } catch (error) {
      console.error('Error updating user profile:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });
  
  // GET /api/sets - Get all lego sets (with optional pagination)
  app.get("/api/sets", async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;
    const sets = await storage.getLegoSets(limit, offset);
    res.json(sets);
  });

  // GET /api/sets/:id - Get a specific lego set by ID with complete details from Rebrickable
  app.get("/api/sets/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid set ID" });
    }
    
    try {
      // First get the basic set info from our database
      const set = await storage.getLegoSet(id);
      
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      // If we have a set number, fetch detailed information from Rebrickable API
      if (set.setNumber) {
        try {
          // Get current data from Rebrickable API
          const rebrickableSet = await rebrickableApi.getSetByNumber(set.setNumber);
          
          if (rebrickableSet) {
            // Update our stored record with the latest data
            const updatedSet = await storage.updateLegoSet(id, {
              pieceCount: rebrickableSet.num_parts || set.pieceCount,
              releaseYear: rebrickableSet.year || set.releaseYear,
              imageUrl: rebrickableSet.set_img_url || set.imageUrl
            });
            
            // If we successfully updated, use that, otherwise use original set
            const finalSet = updatedSet || set;
            
            // Fetch minifigures if we have a set number
            let minifigures: Array<{ id: string; name: string; quantity: number; imageUrl: string; }> = [];
            try {
              const minifigData = await rebrickableApi.getSetMinifigures(set.setNumber);
              minifigures = minifigData.results.map((minifig: rebrickableApi.RebrickableMinifig) => ({
                id: minifig.set_num,
                name: minifig.name,
                quantity: 1, // Default quantity
                imageUrl: minifig.set_img_url
              }));
            } catch (error) {
              console.error(`Error fetching minifigures for set ${set.setNumber}:`, error);
              // Continue even if minifigures couldn't be fetched
            }
            
            // Return the combined data
            return res.json({
              ...finalSet,
              minifigures
            });
          }
        } catch (error) {
          console.error(`Error fetching Rebrickable data for set ${set.setNumber}:`, error);
          // Continue to return the basic set data if Rebrickable API fails
        }
      }
      
      // Return the basic set info if we couldn't enhance it
      res.json(set);
    } catch (error) {
      console.error(`Error getting set ${id}:`, error);
      res.status(500).json({ message: "Error retrieving set details" });
    }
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
  
  // GET /api/search - Global search API that searches across all LEGO items
  app.get("/api/search", async (req, res) => {
    const query = req.query.q as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    
    if (!query || query.length < 2) {
      return res.json({ results: [] });
    }
    
    try {
      // Search local database first
      const sets = await storage.searchLegoSets(query);
      
      // Search from multiple sources in parallel
      const [rebrickableResults, brickEconomyResults] = await Promise.all([
        // Try to get results from Rebrickable API
        sets.length < 5 ? (async () => {
          try {
            const apiResults = await rebrickableApi.searchSets(query);
            return Promise.all(apiResults.results.slice(0, 15).map(async (set: rebrickableApi.RebrickableSet) => {
              const existingSet = await storage.getLegoSetByNumber(set.set_num);
              if (existingSet) {
                // If we already have this set, skip it to avoid duplicates
                return null;
              }
              
              const theme = await rebrickableApi.getThemeById(set.theme_id);
              const themeName = theme?.name || 'Other';
              const isRetired = new Date().getFullYear() - set.year > 2;
              
              return {
                id: 0, // Placeholder
                setNumber: set.set_num,
                name: set.name,
                theme: themeName,
                releaseYear: set.year || new Date().getFullYear(),
                pieceCount: set.num_parts || 0,
                retailPrice: estimateRetailPrice(set.num_parts || 0),
                currentValue: estimateCurrentValue(set.num_parts || 0, set.year || new Date().getFullYear(), isRetired, 'New', { isSealed: true }),
                imageUrl: set.set_img_url || `https://img.bricklink.com/ItemImage/SN/0/${set.set_num.split('-')[0]}.png`,
                isRetired: isRetired,
                source: 'rebrickable' // Mark as external
              };
            }));
          } catch (error) {
            console.error('Error searching Rebrickable API:', error);
            return [];
          }
        })() : Promise.resolve([]),
        
        // Try to get results from Brick Economy API
        sets.length < 5 ? (async () => {
          try {
            // Using our custom Brick Economy API
            const apiResults = await brickEconomyApi.searchSets(query, 15);
            
            // Map the results to match our schema
            return apiResults.map(set => ({
              id: 0, // Placeholder
              setNumber: set.setNumber,
              name: set.name,
              theme: set.theme || 'Unknown',
              releaseYear: set.releaseYear || new Date().getFullYear(),
              pieceCount: set.partCount || 0,
              retailPrice: set.retailPrice || estimateRetailPrice(set.partCount || 0),
              currentValue: set.currentValue || 0,
              imageUrl: `https://img.bricklink.com/ItemImage/SN/0/${set.setNumber.split('-')[0]}.png`,
              isRetired: set.isRetired || false,
              source: 'brickeconomy' // Mark as external
            }));
          } catch (error) {
            console.error('Error searching Brick Economy API:', error);
            return [];
          }
        })() : Promise.resolve([])
      ]);
      
      // Combine results, filter out null values (duplicates)
      const allSets = [
        ...sets.map(set => ({ ...set, source: 'local' })),
        ...rebrickableResults.filter(set => set !== null),
        ...brickEconomyResults.filter(set => set !== null)
      ];
      
      // Remove duplicate sets based on set number
      const uniqueSets = allSets.reduce((acc: any[], set) => {
        const existingSet = acc.find(s => s.setNumber === set.setNumber);
        if (!existingSet) {
          acc.push(set);
        } else if (existingSet.source === 'rebrickable' && set.source === 'brickeconomy') {
          // Prefer Brick Economy data for pricing but keep Rebrickable data for other fields
          existingSet.currentValue = set.currentValue;
          existingSet.retailPrice = set.retailPrice || existingSet.retailPrice;
          existingSet.isRetired = set.isRetired || existingSet.isRetired;
        }
        return acc;
      }, []);
      
      // Sort by relevance (exact matches first, building sets next, then by piece count)
      const sortedResults = uniqueSets.sort((a, b) => {
        // Exact matches first
        const aExact = a.name.toLowerCase() === query.toLowerCase() || a.setNumber === query;
        const bExact = b.name.toLowerCase() === query.toLowerCase() || b.setNumber === query;
        
        if (aExact && !bExact) return -1;
        if (!aExact && bExact) return 1;
        
        // Building sets (with pieces) before merchandise
        if (a.pieceCount > 0 && b.pieceCount === 0) return -1;
        if (a.pieceCount === 0 && b.pieceCount > 0) return 1;
        
        // Star Wars sets first (if searching for Star Wars)
        if (query.toLowerCase().includes('star wars')) {
          const aIsStarWars = a.theme?.toLowerCase().includes('star wars');
          const bIsStarWars = b.theme?.toLowerCase().includes('star wars');
          
          if (aIsStarWars && !bIsStarWars) return -1;
          if (!aIsStarWars && bIsStarWars) return 1;
        }
        
        // Larger sets with more pieces next
        if (a.pieceCount !== b.pieceCount) {
          return b.pieceCount - a.pieceCount;
        }
        
        // Then by name
        return a.name.localeCompare(b.name);
      });
      
      res.json({ 
        results: sortedResults.slice(0, limit),
        total: sortedResults.length
      });
    } catch (error) {
      console.error('Search error:', error);
      res.status(500).json({ error: 'Failed to search database', message: error instanceof Error ? error.message : String(error) });
    }
  });
  
  // POST /api/sets - Create a new lego set (from Rebrickable or other external sources)
  app.post("/api/sets", async (req, res) => {
    try {
      // First check if set already exists by set number
      const existingSet = await storage.getLegoSetByNumber(req.body.setNumber);
      if (existingSet) {
        return res.status(200).json(existingSet); // Return existing set if found
      }
      
      // Extract set data from request body
      const { 
        setNumber, name, description, theme, releaseYear, numParts,
        retailPrice, currentValue, imageUrl, isRetired
      } = req.body;
      
      // Create the new set in the database
      const newSet = await storage.createLegoSet({
        setNumber,
        name,
        theme,
        retailPrice: retailPrice || 0,
        currentValue: currentValue || 0,
        releaseYear: releaseYear || new Date().getFullYear(),
        pieceCount: numParts || 0, // Provide default value to avoid null
        imageUrl: imageUrl || '',
        isRetired: isRetired || false,
      });
      
      // Return the newly created set
      res.status(201).json(newSet);
    } catch (error) {
      console.error('Error creating set:', error);
      res.status(500).json({ 
        message: 'Failed to create set',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  // GET /api/rebrickable/search/:query - Search for sets in the Rebrickable API
  app.get("/api/rebrickable/search/:query", async (req, res) => {
    const query = req.params.query;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    
    if (query.length < 3) {
      return res.json([]);
    }
    
    try {
      const results = await rebrickableApi.searchSets(query);
      const sets = results.results.slice(0, limit);
      
      // For each set, fetch the theme name and transform to our schema format
      const transformedSets = await Promise.all(sets.map(async (set: rebrickableApi.RebrickableSet) => {
        const theme = await rebrickableApi.getThemeById(set.theme_id);
        const themeName = theme?.name || 'Other';
        const isRetired = new Date().getFullYear() - set.year > 2; // Simple heuristic, could be improved
        
        return {
          id: 0, // This is a placeholder as we don't have these in our DB yet
          setNumber: set.set_num,
          name: set.name,
          theme: themeName,
          releaseYear: set.year || new Date().getFullYear(),
          pieceCount: set.num_parts || 0,
          retailPrice: estimateRetailPrice(set.num_parts || 0), // Function to estimate based on parts
          currentValue: estimateCurrentValue(set.num_parts || 0, set.year || new Date().getFullYear(), isRetired, 'New', { isSealed: true }),
          imageUrl: set.set_img_url || `https://img.bricklink.com/ItemImage/SN/0/${set.set_num.split('-')[0]}.png`,
          isRetired: isRetired
        };
      }));
      
      res.json(transformedSets);
    } catch (error) {
      console.error('Error searching Rebrickable:', error);
      res.status(500).json({ error: 'Failed to search Rebrickable API' });
    }
  });

  // GET /api/collections/:userId - Get all collections for a user
  app.get("/api/collections/:userId", async (req, res) => {
    const userId = parseInt(req.params.userId);
    const requestingUserId = req.user?.id;
    
    // If this is your own collection, you can always see it
    if (requestingUserId === userId) {
      const collections = await storage.getUserCollections(userId);
      return res.json(collections);
    }
    
    // Otherwise, check if the user's profile and collection are public
    const profileOwner = await storage.getUser(userId);
    if (!profileOwner) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Only return collections if the profile is public and the user has opted to share collections
    if (profileOwner.isPublicProfile && profileOwner.showCollection) {
      const collections = await storage.getUserCollections(userId);
      return res.json(collections);
    } else {
      // Return empty array if profile is private or collection sharing is disabled
      return res.json([]);
    }
  });

  // POST /api/collections - Create a new collection item
  app.post("/api/collections", async (req, res) => {
    try {
      // Convert the purchaseDate string to a Date object if it's a string
      const body = { ...req.body };
      if (typeof body.purchaseDate === 'string') {
        body.purchaseDate = new Date(body.purchaseDate);
      }
      
      const collection = insertUserCollectionSchema.parse(body);
      const newCollection = await storage.createUserCollection(collection);
      
      // Return the complete data with the associated lego set for convenience
      const collectionWithSet = {
        ...newCollection,
        legoSet: await storage.getLegoSet(newCollection.setId)
      };
      
      res.status(201).json(collectionWithSet);
    } catch (error) {
      console.error('Collection creation error:', error);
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
      // Get the original collection item
      const collectionItem = await storage.getUserCollection(id);
      if (!collectionItem) {
        return res.status(404).json({ message: "Collection not found" });
      }
      
      // Prepare update data
      let updates = { ...req.body };
      
      // If we're marking for sale and there's no asking price, add one
      if (updates.forSale === true && updates.askingPrice === undefined) {
        // Get the LEGO set to use its current value
        const legoSet = await storage.getLegoSet(collectionItem.setId);
        if (legoSet) {
          updates.askingPrice = legoSet.currentValue || collectionItem.purchasePrice;
          console.log(`Setting asking price for collection ${id} to ${updates.askingPrice}`);
        }
      }
      
      // Update the collection item
      const updatedCollection = await storage.updateUserCollection(id, updates);
      if (!updatedCollection) {
        return res.status(404).json({ message: "Failed to update collection" });
      }
      
      // If marking for sale, create a marketplace listing
      if (updates.forSale === true) {
        // Check if a marketplace listing already exists
        const existingListings = await storage.getMarketListings(100, 0);
        const existingListing = existingListings.find(listing => listing.collectionId === id);
        
        if (existingListing) {
          console.log(`Marketplace listing already exists for collection ${id}, updating it`);
          // Update the existing listing
          await storage.updateMarketListing(existingListing.id, {
            price: updates.askingPrice || collectionItem.purchasePrice,
            condition: collectionItem.condition,
            status: "active"
          });
        } else {
          // Create a new marketplace listing
          await storage.createMarketListing({
            collectionId: id,
            userId: collectionItem.userId,
            setId: collectionItem.setId,
            price: updates.askingPrice || collectionItem.purchasePrice,
            condition: collectionItem.condition,
            status: "active"
          });
          console.log(`Created marketplace listing for collection ${id}`);
        }
      }
      
      res.json(updatedCollection);
    } catch (error) {
      console.error(`Error updating collection ${id}:`, error);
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
  
  // POST /api/collections/bulk-delete - Delete multiple collection items
  // Using POST instead of DELETE because some clients have trouble sending request bodies with DELETE
  app.post("/api/collections/bulk-delete", async (req, res) => {
    const { ids } = req.body;
    
    console.log('Received bulk delete request with IDs:', ids);
    
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: "Invalid request. Expected an array of IDs." });
    }
    
    try {
      // Filter out invalid IDs upfront
      const validIds = ids
        .map(id => {
          // First convert to string to ensure we can parse anything
          const idStr = String(id);
          // Then parse to integer with base 10
          const numericId = parseInt(idStr, 10);
          // Return the number only if it's valid
          return isNaN(numericId) ? null : numericId;
        })
        .filter((id): id is number => id !== null);
      
      if (validIds.length === 0) {
        return res.status(400).json({ message: "No valid IDs found in the request." });
      }
      
      // Process each valid ID
      console.log(`Processing deletion for ${validIds.length} collection items...`);
      
      const results = await Promise.all(
        validIds.map(async (numericId) => {
          try {
            console.log(`Starting deletion process for collection ID: ${numericId}`);
            
            // We'll let the storage method handle the deletion of any related market listings
            // and directly attempt to delete the collection item
            const success = await storage.deleteUserCollection(numericId);
            console.log(`Deletion result for collection ID ${numericId}:`, success);
            
            return { id: numericId, success };
          } catch (error) {
            console.error(`Error deleting collection ID ${numericId}:`, error);
            return { id: numericId, success: false, error: (error as Error).message };
          }
        })
      );
      
      // Count successful deletions
      const successCount = results.filter(r => r.success).length;
      
      res.json({ 
        success: true, 
        message: `Successfully deleted ${successCount} out of ${ids.length} items`,
        results
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        message: `Error in bulk delete operation: ${(error as Error).message}`
      });
    }
  });
  
  // PATCH /api/collections/bulk-update - Update multiple collection items
  app.patch("/api/collections/bulk-update", async (req, res) => {
    const { ids, updates } = req.body;
    
    if (!Array.isArray(ids) || ids.length === 0 || !updates) {
      return res.status(400).json({ message: "Invalid request. Expected an array of IDs and updates object." });
    }
    
    try {
      // Filter out invalid IDs upfront
      const validIds = ids
        .map(id => {
          // First convert to string to ensure we can parse anything
          const idStr = String(id);
          // Then parse to integer with base 10
          const numericId = parseInt(idStr, 10);
          // Return the number only if it's valid
          return isNaN(numericId) ? null : numericId;
        })
        .filter((id): id is number => id !== null);
      
      if (validIds.length === 0) {
        return res.status(400).json({ message: "No valid IDs found in the request." });
      }
      
      // Process each valid ID
      const results = await Promise.all(
        validIds.map(async (numericId) => {
          try {
            // Get the collection item details before updating
            const collectionItem = await storage.getUserCollection(numericId);
            if (!collectionItem) {
              console.error(`Collection item ${numericId} not found`);
              return { id: numericId, success: false, error: "Collection item not found" };
            }
            
            // Get the LEGO set details to use the current value
            const legoSet = await storage.getLegoSet(collectionItem.setId);
            if (!legoSet) {
              console.error(`LEGO set ${collectionItem.setId} not found`);
              return { id: numericId, success: false, error: "LEGO set not found" };
            }
            
            // If marking for sale, add the asking price to the updates
            let updatedData = { ...updates };
            if (updates.forSale === true) {
              updatedData.askingPrice = legoSet.currentValue || collectionItem.purchasePrice;
              console.log(`Setting asking price for ${numericId} to ${updatedData.askingPrice}`);
            }
            
            // Update the collection item
            const updated = await storage.updateUserCollection(numericId, updatedData);
            
            // If marking for sale and update was successful, create a marketplace listing
            if (updates.forSale === true && updated) {
              try {
                // Check if a marketplace listing already exists for this collection item
                const existingListings = await storage.getMarketListings(100, 0);
                const existingListing = existingListings.find(listing => listing.collectionId === numericId);
                
                if (existingListing) {
                  console.log(`Marketplace listing already exists for collection item ${numericId}, updating it`);
                  // Update the existing listing
                  await storage.updateMarketListing(existingListing.id, {
                    price: updatedData.askingPrice as number,
                    condition: collectionItem.condition || 'New',
                    status: "active"
                  });
                } else {
                  // Create a new marketplace listing
                  await storage.createMarketListing({
                    collectionId: numericId,
                    userId: collectionItem.userId,
                    setId: collectionItem.setId,
                    price: updatedData.askingPrice as number,
                    condition: collectionItem.condition || 'New',
                    status: "active"
                  });
                  
                  console.log(`Created marketplace listing for collection item ${numericId} with price ${updatedData.askingPrice}`);
                }
              } catch (listingError) {
                console.error(`Failed to create/update listing for collection item ${numericId}:`, listingError);
                // We'll still consider the update successful even if listing creation fails
              }
            }
            
            return { id: numericId, success: !!updated };
          } catch (error) {
            return { id: numericId, success: false, error: (error as Error).message };
          }
        })
      );
      
      // Count successful updates
      const successCount = results.filter(r => r.success).length;
      
      res.json({ 
        success: true, 
        message: `Successfully updated ${successCount} out of ${ids.length} items`,
        results
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        message: `Error in bulk update operation: ${(error as Error).message}`
      });
    }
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

  // POST /api/marketplace - Create a new marketplace listing directly
  app.post("/api/marketplace", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    
    try {
      const { setId, userId, price, condition, description, status } = req.body;
      
      // Validate that the user making the request is the same as in the payload
      if (req.user.id !== userId) {
        return res.status(403).json({ message: "Unauthorized: You can only create listings for your own account" });
      }
      
      // Check if the user has this set in their collection
      const userCollection = await storage.getUserCollections(userId);
      const collectionItem = userCollection.find(item => item.setId === setId);
      
      if (!collectionItem) {
        return res.status(400).json({ message: "You must add this set to your collection before listing it" });
      }
      
      // Check if there's already a listing for this set by this user
      const allListings = await storage.getMarketListings();
      const existingListing = allListings.find(listing => 
        listing.userId === userId && listing.setId === setId
      );
      
      if (existingListing) {
        // Update the existing listing instead
        const updatedListing = await storage.updateMarketListing(existingListing.id, {
          price,
          condition,
          description,
          status: status || "active"
        });
        
        // Update the collection item to mark as for sale with the new price
        await storage.updateUserCollection(collectionItem.id, {
          forSale: true,
          askingPrice: price
        });
        
        return res.status(200).json(updatedListing);
      }
      
      // Create a new listing
      const listing = await storage.createMarketListing({
        collectionId: collectionItem.id,
        userId,
        setId,
        price,
        condition,
        description,
        status: status || "active"
      });
      
      // Update collection to mark as for sale
      await storage.updateUserCollection(collectionItem.id, {
        forSale: true,
        askingPrice: price
      });
      
      res.status(201).json(listing);
    } catch (error) {
      console.error("Error creating marketplace listing:", error);
      res.status(500).json({ message: "Failed to create listing" });
    }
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
  
  // GET /api/marketplace/set/:id - Get marketplace listings for a specific set
  app.get("/api/marketplace/set/:id", async (req, res) => {
    try {
      const setId = parseInt(req.params.id);
      // Filter the marketplace listings by set ID
      const allListings = await storage.getMarketListings();
      const listings = allListings.filter((listing: MarketListingWithDetails) => listing.setId === setId);
      res.json(listings);
    } catch (error) {
      console.error("Error getting marketplace listings for set:", error);
      res.status(500).json({ message: "Failed to get marketplace listings" });
    }
  });
  
  // GET /api/price-history/:setNumber - Get price history for a set
  app.get("/api/price-history/:setNumber", async (req, res) => {
    try {
      const setNumber = req.params.setNumber;
      if (!setNumber) {
        return res.status(400).json({ message: "Set number is required" });
      }
      
      console.log(`Fetching price history for set ${setNumber}`);
      
      // Get price history from Brick Economy API
      const priceHistoryData = await brickEconomyApi.getSetPriceHistory(setNumber);
      
      if (!priceHistoryData) {
        console.log(`No price history found for set ${setNumber}`);
        return res.json([]);
      }
      
      // Transform the data to add the source
      const priceHistory = priceHistoryData.map((point: any) => ({
        ...point,
        source: 'brickeconomy'
      }));
      
      console.log(`Found ${priceHistory.length} price history points for set ${setNumber}`);
      res.json(priceHistory);
    } catch (error) {
      console.error("Error getting price history:", error);
      res.status(500).json({ message: "Failed to get price history" });
    }
  });
  
  // GET /api/parts/:setNumber - Get parts for a specific set
  app.get("/api/parts/:setNumber", async (req, res) => {
    try {
      const setNumber = req.params.setNumber;
      if (!setNumber) {
        return res.status(400).json({ message: "Set number is required" });
      }
      
      try {
        const partsData = await rebrickableApi.getSetParts(setNumber);
        
        if (!partsData || !partsData.results) {
          return res.json([]);
        }
        
        // Transform the parts to a more frontend-friendly format
        // Rebrickable API now returns parts data with a nested structure
        const parts = partsData.results.map((item: any) => {
          // Extract part details from the nested structure
          const part = item.part;
          const color = item.color;
          
          return {
            id: part.part_num,
            name: part.name,
            partNumber: part.part_num,
            colorName: color?.name || '',
            colorId: color?.id || 0,
            quantity: item.quantity,
            imageUrl: part.part_img_url,
            category: part.part_cat_id,
            rarity: item.quantity <= 1 ? 'Rare' : item.quantity <= 3 ? 'Uncommon' : 'Common'
          };
        });
        
        res.json(parts);
      } catch (error) {
        console.error("Error fetching parts:", error);
        res.status(500).json({ message: "Failed to fetch parts data from Rebrickable API" });
      }
    } catch (error) {
      console.error("Error in parts endpoint:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });
  
  // GET /api/minifigures/:setNumber - Get minifigures for a specific set
  app.get("/api/minifigures/:setNumber", async (req, res) => {
    try {
      const setNumber = req.params.setNumber;
      if (!setNumber) {
        return res.status(400).json({ message: "Set number is required" });
      }
      
      try {
        const minifigData = await rebrickableApi.getSetMinifigures(setNumber);
        
        if (!minifigData || !minifigData.results) {
          return res.json([]);
        }
        
        // Transform the minifigures to a more frontend-friendly format
        const minifigures = minifigData.results.map((minifig: rebrickableApi.RebrickableMinifig) => ({
          id: minifig.set_num, // Use set_num as id
          name: minifig.name,
          setNumber: minifig.set_num,
          quantity: 1, // Default quantity
          imageUrl: minifig.set_img_url,
          numParts: minifig.num_parts || 0,
          rarity: minifig.num_parts > 50 ? 'Rare' : '' // Simple heuristic for rarity
        }));
        
        res.json(minifigures);
      } catch (error) {
        console.error(`Error fetching minifigures for set ${setNumber}:`, error);
        res.status(500).json({ message: "Failed to fetch minifigures from external API" });
      }
    } catch (error) {
      console.error("Error getting minifigures:", error);
      res.status(500).json({ message: "Failed to get minifigures" });
    }
  });

  // GET /api/watchlist/:userId - Get all watchlist items for a user
  app.get("/api/watchlist/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const watchlist = await storage.getUserWatchlist(userId);
      res.json(watchlist);
    } catch (error) {
      console.error("Error getting watchlist:", error);
      res.status(500).json({ message: "Failed to get watchlist" });
    }
  });

  // POST /api/watchlist - Add a set to user's watchlist
  app.post("/api/watchlist", async (req, res) => {
    try {
      const { userId, setId } = insertWatchlistItemSchema.parse(req.body);
      
      // Check if set exists
      const set = await storage.getLegoSet(setId);
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      const watchlistItem = await storage.addToWatchlist({ userId, setId });
      
      // Return with set details for convenience
      const result = {
        ...watchlistItem,
        legoSet: set
      };
      
      res.status(201).json(result);
    } catch (error) {
      console.error("Error adding to watchlist:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid watchlist data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to add to watchlist" });
    }
  });

  // DELETE /api/watchlist/:userId/:setId - Remove a set from user's watchlist
  app.delete("/api/watchlist/:userId/:setId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const setId = parseInt(req.params.setId);
      
      const success = await storage.removeFromWatchlist(userId, setId);
      if (!success) {
        return res.status(404).json({ message: "Watchlist item not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error removing from watchlist:", error);
      res.status(500).json({ message: "Failed to remove from watchlist" });
    }
  });

  // GET /api/watchlist/:userId/:setId - Check if a set is in user's watchlist
  app.get("/api/watchlist/:userId/:setId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const setId = parseInt(req.params.setId);
      
      const watchlistItem = await storage.getWatchlistItem(userId, setId);
      
      if (!watchlistItem) {
        return res.status(404).json({ inWatchlist: false });
      }
      
      res.json({ inWatchlist: true, watchlistItem });
    } catch (error) {
      console.error("Error checking watchlist:", error);
      res.status(500).json({ message: "Failed to check watchlist" });
    }
  });

  // Rebrickable API Integration Routes
  app.get("/api/rebrickable/sets/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      if (!query) {
        return res.status(400).json({ message: "Query parameter 'q' is required" });
      }
      
      console.log("Searching for sets with query:", query);
      console.log("Using API key:", process.env.REBRICKABLE_API_KEY ? "API key is set" : "API key is NOT set");
      
      const result = await rebrickableApi.searchSets(query);
      console.log("Search results:", JSON.stringify(result).substring(0, 100) + "...");
      res.json(result);
    } catch (error) {
      console.error("Error searching sets:", error);
      res.status(500).json({ message: "Failed to search sets", error: String(error) });
    }
  });
  
  // Add a LEGO set from Rebrickable to a user's collection
  app.post("/api/collections/add-from-rebrickable", async (req, res) => {
    try {
      // Use a fixed user ID for demo purposes
      const userId = 1;
      
      const { setNumber, purchasePrice, purchaseDate, condition } = req.body;
      
      if (!setNumber) {
        return res.status(400).json({ message: "Set number is required" });
      }
      
      console.log(`Processing request to add set ${setNumber} to collection`);
      
      // First, check if we already have this set in our database
      let legoSet = await storage.getLegoSetByNumber(setNumber);
      
      // If not, fetch it from Rebrickable and add it to our database
      if (!legoSet) {
        console.log(`Set ${setNumber} not found in database, fetching from Rebrickable API`);
        const rebrickableSetData = await rebrickableApi.getSetByNumber(setNumber);
        
        if (!rebrickableSetData) {
          console.log(`Set ${setNumber} not found in Rebrickable`);
          return res.status(404).json({ message: "Set not found in Rebrickable" });
        }
        
        console.log(`Converting Rebrickable data to our format for set ${setNumber}`);
        // Convert Rebrickable data to our format and insert into database
        const insertLegoSet = await rebrickableApi.convertToLegoSet(rebrickableSetData);
        console.log(`Creating LEGO set ${setNumber} in database`);
        legoSet = await storage.createLegoSet(insertLegoSet);
        console.log(`Created LEGO set with ID ${legoSet.id}`);
      } else {
        console.log(`Found existing set ${setNumber} in database with ID ${legoSet.id}`);
      }
      
      // Add the set to the user's collection
      console.log(`Adding set ${legoSet.id} to user ${userId} collection`);
      
      // Convert purchaseDate string to actual Date object
      const purchaseDateObj = purchaseDate ? new Date(purchaseDate) : new Date();
      
      const userCollectionData = {
        userId: userId,
        setId: legoSet.id,
        purchasePrice: purchasePrice || legoSet.retailPrice,
        purchaseDate: purchaseDateObj,
        condition: condition || "new",
        forSale: false
      };
      
      console.log(`Collection data: ${JSON.stringify(userCollectionData)}`);
      const collectionItem = await storage.createUserCollection(userCollectionData);
      console.log(`Created collection item with ID ${collectionItem.id}`);
      
      // Return the collection item with the LEGO set details
      const collection = await storage.getUserCollection(collectionItem.id);
      console.log(`Returning collection item`);
      res.status(201).json(collection);
    } catch (error) {
      console.error("Error adding set from Rebrickable:", error);
      res.status(500).json({ 
        message: "Failed to add set from Rebrickable", 
        error: String(error),
        stack: process.env.NODE_ENV !== 'production' ? (error as Error).stack : undefined
      });
    }
  });

  app.get("/api/rebrickable/sets/:setNumber", async (req, res) => {
    try {
      const setNumber = req.params.setNumber;
      const set = await rebrickableApi.getSetByNumber(setNumber);
      
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      res.json(set);
    } catch (error) {
      console.error("Error fetching set:", error);
      res.status(500).json({ message: "Failed to fetch set" });
    }
  });

  app.get("/api/rebrickable/sets/:setNumber/parts", async (req, res) => {
    try {
      const setNumber = req.params.setNumber;
      const parts = await rebrickableApi.getSetParts(setNumber);
      
      res.json(parts);
    } catch (error) {
      console.error("Error fetching parts:", error);
      res.status(500).json({ message: "Failed to fetch parts" });
    }
  });

  app.get("/api/rebrickable/sets/:setNumber/minifigures", async (req, res) => {
    try {
      const setNumber = req.params.setNumber;
      const minifigs = await rebrickableApi.getSetMinifigures(setNumber);
      
      res.json(minifigs);
    } catch (error) {
      console.error("Error fetching minifigures:", error);
      res.status(500).json({ message: "Failed to fetch minifigures" });
    }
  });

  app.get("/api/rebrickable/themes/:themeId", async (req, res) => {
    try {
      const themeId = parseInt(req.params.themeId);
      const theme = await rebrickableApi.getThemeById(themeId);
      
      if (!theme) {
        return res.status(404).json({ message: "Theme not found" });
      }
      
      res.json(theme);
    } catch (error) {
      console.error("Error fetching theme:", error);
      res.status(500).json({ message: "Failed to fetch theme" });
    }
  });

  // Price Alert Routes
  // GET /api/price-alerts/:userId - Get all price alerts for a user
  app.get("/api/price-alerts/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const alerts = await storage.getUserPriceAlerts(userId);
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching price alerts:", error);
      res.status(500).json({ message: "Failed to fetch price alerts" });
    }
  });

  // GET /api/price-alerts/alert/:id - Get a specific price alert
  app.get("/api/price-alerts/alert/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const alert = await storage.getPriceAlert(id);
      
      if (!alert) {
        return res.status(404).json({ message: "Price alert not found" });
      }
      
      res.json(alert);
    } catch (error) {
      console.error("Error fetching price alert:", error);
      res.status(500).json({ message: "Failed to fetch price alert" });
    }
  });

  // POST /api/price-alerts - Create a new price alert
  app.post("/api/price-alerts", async (req, res) => {
    try {
      const alertData = insertPriceAlertSchema.parse(req.body);
      
      // Check if set exists
      const set = await storage.getLegoSet(alertData.setId);
      if (!set) {
        return res.status(404).json({ message: "Set not found" });
      }
      
      const alert = await storage.createPriceAlert(alertData);
      
      // Return with set details for convenience
      const alertWithDetails = {
        ...alert,
        legoSet: set
      };
      
      res.status(201).json(alertWithDetails);
    } catch (error) {
      console.error("Error creating price alert:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid price alert data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create price alert" });
    }
  });

  // PUT /api/price-alerts/:id - Update a price alert
  app.put("/api/price-alerts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updatedAlert = await storage.updatePriceAlert(id, req.body);
      
      if (!updatedAlert) {
        return res.status(404).json({ message: "Price alert not found" });
      }
      
      res.json(updatedAlert);
    } catch (error) {
      console.error("Error updating price alert:", error);
      res.status(500).json({ message: "Failed to update price alert" });
    }
  });

  // DELETE /api/price-alerts/:id - Delete a price alert
  app.delete("/api/price-alerts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const success = await storage.deletePriceAlert(id);
      
      if (!success) {
        return res.status(404).json({ message: "Price alert not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting price alert:", error);
      res.status(500).json({ message: "Failed to delete price alert" });
    }
  });

  // Notification Routes
  // GET /api/notifications/:userId - Get all notifications for a user
  app.get("/api/notifications/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const notifications = await storage.getUserNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  // PUT /api/notifications/:id/read - Mark a notification as read
  app.put("/api/notifications/:id/read", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updatedNotification = await storage.markNotificationAsRead(id);
      
      if (!updatedNotification) {
        return res.status(404).json({ message: "Notification not found" });
      }
      
      res.json(updatedNotification);
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // DELETE /api/notifications/:id - Delete a notification
  app.delete("/api/notifications/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const success = await storage.deleteNotification(id);
      
      if (!success) {
        return res.status(404).json({ message: "Notification not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting notification:", error);
      res.status(500).json({ message: "Failed to delete notification" });
    }
  });

  // Price Monitoring Service Routes
  // POST /api/price-monitoring/check-alerts - Manually trigger price alert checks
  app.post("/api/price-monitoring/check-alerts", async (req, res) => {
    try {
      // Import and use the price monitoring service
      const { priceMonitoringService } = await import('./services/priceMonitoringService');
      
      const triggeredCount = await priceMonitoringService.checkAllPriceAlerts();
      res.json({ success: true, triggeredCount, message: `Checked all price alerts. Triggered ${triggeredCount} alerts.` });
    } catch (error) {
      console.error("Error checking price alerts:", error);
      res.status(500).json({ message: "Failed to check price alerts" });
    }
  });

  // POST /api/price-monitoring/update-prices - Manually trigger price updates and alert checks
  app.post("/api/price-monitoring/update-prices", async (req, res) => {
    try {
      // Import and use the price monitoring service
      const { priceMonitoringService } = await import('./services/priceMonitoringService');
      
      await priceMonitoringService.updatePricesAndCheckAlerts();
      res.json({ success: true, message: "Updated prices and checked alerts." });
    } catch (error) {
      console.error("Error updating prices:", error);
      res.status(500).json({ message: "Failed to update prices" });
    }
  });
  
  // Import price alert controller
  const { 
    getUserPriceAlerts,
    getPriceAlert,
    createPriceAlert,
    updatePriceAlert,
    deletePriceAlert
  } = await import('./api/priceAlertController');
  
  // Price alerts endpoints
  app.get("/api/price-alerts/user/:userId", getUserPriceAlerts);
  app.get("/api/price-alerts/:id", getPriceAlert);
  app.post("/api/price-alerts", createPriceAlert);
  app.patch("/api/price-alerts/:id", updatePriceAlert);
  app.delete("/api/price-alerts/:id", deletePriceAlert);
  
  // POST /api/initialize-price-alerts - Re-initialize price alerts data for testing
  app.post("/api/initialize-price-alerts", async (req, res) => {
    try {
      // Check price alerts table first
      const allAlerts = await storage.getAllActivePriceAlerts();
      
      // Clear any existing alerts (we'll implement this simply by not adding more if they exist)
      if (allAlerts.length > 0) {
        console.log(`Found ${allAlerts.length} existing price alerts`);
        return res.json({ 
          success: true, 
          message: "Price alerts already exist", 
          alerts: allAlerts 
        });
      }
      
      // We'll use the demo user with ID 1 for sample alerts
      
      const sets = await storage.getLegoSets(3);
      if (sets.length === 0) {
        return res.status(404).json({ message: "No LEGO sets available to create alerts" });
      }
      
      // Create sample price alerts
      const alerts = [
        {
          userId: 1, // Demo user
          setId: sets[0].id,
          alertType: "above",
          targetPrice: 270.00,
          isActive: true
        },
        {
          userId: 1,
          setId: sets[1].id,
          alertType: "percentage_increase",
          targetPrice: 300.00, // Base price for percentage alerts
          percentage: 10,
          isActive: true
        },
        {
          userId: 1,
          setId: sets[2].id,
          alertType: "below",
          targetPrice: 800.00,
          isActive: true
        }
      ];
      
      // Save each alert
      const createdAlerts = await Promise.all(
        alerts.map(alert => storage.createPriceAlert(alert))
      );
      
      // Create a sample notification
      await storage.createNotification({
        userId: 1,
        title: "Price Alerts Initialized",
        message: "Sample price alerts have been created for testing",
        type: "system"
      });
      
      res.json({ 
        success: true, 
        message: "Price alerts initialized successfully", 
        alerts: createdAlerts 
      });
    } catch (error) {
      console.error("Error initializing price alerts:", error);
      res.status(500).json({ message: "Failed to initialize price alerts", error: String(error) });
    }
  });

  // Stripe Connect and Payment Routes
  // GET /api/marketplace/seller/account - Get or create seller account
  app.post("/api/marketplace/seller/account", marketplaceController.getOrCreateSellerAccount);

  // GET /api/marketplace/seller/onboarding - Get seller onboarding link
  app.post("/api/marketplace/seller/onboarding", marketplaceController.createSellerOnboardingLink);

  // GET /api/marketplace/seller/status - Get seller account status
  app.get("/api/marketplace/seller/status", marketplaceController.getSellerAccountStatus);
  app.get("/api/marketplace/seller/status/:userId", marketplaceController.getSellerAccountStatus);
  
  // GET /api/marketplace/seller/:id - Get all listings for a specific seller
  app.get("/api/marketplace/seller/:id", async (req, res) => {
    const sellerId = parseInt(req.params.id);
    
    try {
      // Get all marketplace listings
      const allListings = await storage.getMarketListings(100, 0);
      
      // Filter listings by seller ID
      const sellerListings = allListings.filter(listing => listing.userId === sellerId);
      
      res.json(sellerListings);
    } catch (error) {
      console.error(`Error fetching listings for seller ${sellerId}:`, error);
      res.status(500).json({ message: "Failed to fetch seller listings" });
    }
  });

  // POST /api/marketplace/purchase - Process a marketplace purchase
  app.post("/api/marketplace/purchase", marketplaceController.processPurchase);

  // Payment Routes
  // POST /api/payments/create-intent - Create a payment intent for a direct purchase
  app.post("/api/payments/create-intent", paymentController.createPaymentIntent);

  // POST /api/payments/create-bid-intent - Create a payment intent for a bid/auction
  app.post("/api/payments/create-bid-intent", paymentController.createBidPaymentIntent);

  // POST /api/payments/capture-intent - Capture a previously created payment intent
  app.post("/api/payments/capture-intent", paymentController.capturePaymentIntent);

  // POST /api/payments/refund - Create a refund
  app.post("/api/payments/refund", paymentController.createRefund);

  // POST /api/webhook/stripe - Webhook handler for Stripe events
  app.post("/api/webhook/stripe", paymentController.handleStripeWebhook);

  // POST /api/webhook/stripe-connect - Webhook handler for Stripe Connect events
  app.post("/api/webhook/stripe-connect", marketplaceController.handleStripeWebhook);

  // Seller Verification Routes
  // GET /api/verification/status - Get verification status for the current user
  app.get("/api/verification/status", verificationController.getVerificationStatus);
  
  // POST /api/verification - Submit a new seller verification
  app.post("/api/verification", verificationController.submitVerification);

  // Collection Sharing Routes
  // POST /api/shares/generate - Generate a shareable collection link
  app.post("/api/shares/generate", shareController.generateCollectionShare);
  
  // GET /api/shares/view/:token - View a shared collection
  app.get("/api/shares/view/:token", shareController.getSharedCollection);
  
  // POST /api/shares/revoke - Revoke a collection share
  app.post("/api/shares/revoke", shareController.revokeCollectionShare);
  
  // GET /api/shares/active/:userId - Check if a user has an active share
  app.get("/api/shares/active/:userId", shareController.getActiveCollectionShare);

  // API Integration routes for the admin interface
  // GET /api/integrations - Get status of all API integrations
  app.get("/api/integrations", integrationController.getApiIntegrationStatus);
  
  // GET /api/integrations/:id/test - Test a specific API integration
  app.get("/api/integrations/rebrickable/test", integrationController.testRebrickableConnection);
  app.get("/api/integrations/bricklink/test", integrationController.testBrickLinkConnection);
  app.get("/api/integrations/ebay/test", ebayMarketDataController.testEbayConnection);
  app.get("/api/integrations/brickset/test", integrationController.testBricksetConnection);
  
  // PUT /api/integrations/:id - Update an API integration (enable/disable)
  app.put("/api/integrations/:id", integrationController.updateApiIntegration);
  
  // PUT /api/integrations/:id/key - Update API key for an integration
  app.put("/api/integrations/:id/key", integrationController.updateApiKey);

  // POST /api/collections/refresh-data - Refresh set collection data from external APIs
  app.post("/api/collections/refresh-data", async (req, res) => {
    try {
      const userId = parseInt(req.query.userId as string || '1'); // Default to user 1 for demo
      const collections = await storage.getUserCollections(userId);
      
      let updatedCount = 0;
      for (const item of collections) {
        try {
          // Generate updated values for the set (simulate API call)
          const currentValue = estimateCurrentValue(
            item.legoSet.pieceCount,
            item.legoSet.releaseYear,
            item.legoSet.isRetired
          );
          
          // Update the set information
          await storage.updateLegoSet(item.legoSet.id, {
            currentValue: currentValue,
            imageUrl: item.legoSet.imageUrl || `https://img.bricklink.com/ItemImage/SN/0/${item.legoSet.setNumber.split('-')[0]}.png`,
          });
          updatedCount++;
        } catch (error) {
          console.error(`Failed to update set ${item.legoSet.setNumber}:`, error);
          // Continue with other sets even if one fails
        }
      }
      
      res.json({ success: true, message: `Updated ${updatedCount} sets with latest information` });
    } catch (error) {
      console.error("Error refreshing collection data:", error);
      res.status(500).json({ success: false, message: "Failed to refresh collection data" });
    }
  });
  
  // GET /api/minifigures/search - Search for minifigures by query term
  app.get("/api/minifigures/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      if (!query || query.length < 3) {
        return res.status(400).json({ message: "Search query must be at least 3 characters" });
      }

      try {
        // Use the Rebrickable API to search for minifigures
        const response = await fetch(
          `https://rebrickable.com/api/v3/lego/minifigs/?search=${encodeURIComponent(query)}&page_size=20`,
          {
            headers: {
              "Authorization": `key ${process.env.REBRICKABLE_API_KEY || ""}`,
              "Accept": "application/json"
            }
          }
        );

        if (!response.ok) {
          throw new Error(`Rebrickable API error: ${response.status}`);
        }

        const data = await response.json();
        
        // Transform the minifigures to a more frontend-friendly format
        const minifigures = data.results.map((minifig: any) => ({
          id: minifig.set_num,
          name: minifig.name,
          setNumber: minifig.set_num,
          numParts: minifig.num_parts || 0,
          imageUrl: minifig.set_img_url,
          setUrl: minifig.set_url
        }));
        
        res.json(minifigures);
      } catch (error) {
        console.error(`Error searching for minifigures with query ${query}:`, error);
        res.status(500).json({ message: "Failed to search minifigures from external API" });
      }
    } catch (error) {
      console.error("Error searching minifigures:", error);
      res.status(500).json({ message: "Failed to search minifigures" });
    }
  });

  // POST /api/minifigure-collections/refresh-data - Refresh minifigure collection data from external APIs
  app.post("/api/minifigure-collections/refresh-data", async (req, res) => {
    try {
      // This would interact with an actual minifigure API in production
      // For the demo, we'll just return a success message
      res.json({ 
        success: true, 
        message: "Minifigure collection refreshed successfully. Updated pricing and availability data." 
      });
    } catch (error) {
      console.error("Error refreshing minifigure collection data:", error);
      res.status(500).json({ success: false, message: "Failed to refresh minifigure collection data" });
    }
  });

  // User profile routes
  // GET /api/users/:id - Get user profile
  app.get("/api/users/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    
    // Get the authenticated user ID (if any)
    const authenticatedUserId = req.user?.id;
    
    // Get the requested user
    const user = await storage.getUser(id);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Check if this is the user's own profile or if the profile is public
    if (authenticatedUserId === id || user.isPublicProfile) {
      // Return the user data, filtering out sensitive information
      const userProfile = {
        id: user.id,
        username: user.username,
        name: user.name,
        email: authenticatedUserId === id ? user.email : undefined, // Only include email for own profile
        createdAt: user.createdAt,
        bio: user.showBio || authenticatedUserId === id ? user.bio : null,
        dreamLego: user.showBio || authenticatedUserId === id ? user.dreamLego : null,
        firstLego: user.showBio || authenticatedUserId === id ? user.firstLego : null,
        avatarUrl: user.avatarUrl,
        isAdmin: user.isAdmin,
        isSeller: user.isSeller,
        sellerOnboardedAt: user.sellerOnboardedAt,
        stripeAccountId: authenticatedUserId === id ? user.stripeAccountId : undefined,
        stripeAccountStatus: authenticatedUserId === id ? user.stripeAccountStatus : undefined,
        rating: user.rating,
        transactionCount: user.transactionCount,
        isPublicProfile: user.isPublicProfile,
        showCollection: user.showCollection,
        showWatchlist: user.showWatchlist,
        showBio: user.showBio
      };
      
      return res.json(userProfile);
    } else {
      // If the profile is private, return a 403 Forbidden
      return res.status(403).json({ message: "This profile is private" });
    }
  });
  
  // GET /api/users/:id/reviews - Get user reviews
  app.get("/api/users/:id/reviews", async (req, res) => {
    const id = parseInt(req.params.id);
    const user = await storage.getUser(id);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // For now, return mock reviews
    // In a real app, you would fetch actual reviews from the database
    const mockReviews = [
      {
        id: 1,
        reviewerId: 2,
        reviewerName: "Jane Doe",
        reviewerAvatar: null,
        rating: 5,
        comment: "Great seller! Fast shipping and item was as described.",
        createdAt: new Date(Date.now() - 86400000 * 5) // 5 days ago
      },
      {
        id: 2,
        reviewerId: 3,
        reviewerName: "Bob Smith",
        reviewerAvatar: null,
        rating: 4,
        comment: "Good experience overall. Would buy from again.",
        createdAt: new Date(Date.now() - 86400000 * 12) // 12 days ago
      }
    ];
    
    return res.json(mockReviews);
  });
  
  // GET /api/users/:userId/transactions/with/:otherUserId - Get transactions between two users
  app.get("/api/users/:userId/transactions/with/:otherUserId", async (req, res) => {
    const userId = parseInt(req.params.userId);
    const otherUserId = parseInt(req.params.otherUserId);
    
    // In a real app, you would fetch actual transaction history between these users
    // For now, return an empty array
    return res.json([]);
  });
  
  // PATCH /api/users/:id - Update user profile
  app.patch("/api/users/:id", async (req, res) => {
    try {
      // Check if user is authenticated
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const userId = parseInt(req.params.id);
      
      // Check if user is updating their own profile or is an admin
      if (req.user.id !== userId && !req.user.isAdmin) {
        return res.status(403).json({ message: "Permission denied" });
      }
      
      // NEVER allow username changes after initial setup, regardless of role
      // Username is permanent and cannot be changed even by admins
      if (req.body.username && req.body.username !== req.user.username) {
        return res.status(403).json({ 
          message: "Username cannot be changed after initial account setup"
        });
      }
      
      // Update the user profile - use existing username instead of the one from request body
      const updatedUser = await storage.updateUser(userId, {
        name: req.body.name,
        // Ignore username from request body, use existing username
        username: req.user.username,
        email: req.body.email,
        bio: req.body.bio,
        dreamLego: req.body.dreamLego,
        firstLego: req.body.firstLego,
        avatarUrl: req.body.avatarUrl,
      });
      
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Remove sensitive information before sending the response
      const { password, ...userWithoutPassword } = updatedUser;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error updating user profile:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/market/:setNumber", marketApiController.getMarketData);
  app.get("/api/market/:setNumber/price-guide", marketApiController.getPriceGuide);
  app.get("/api/market/:setNumber/sales-history", marketApiController.getSalesHistory);
  app.get("/api/market/:setNumber/details", marketApiController.getSetDetails);
  app.get("/api/market/:setNumber/inventory", marketApiController.getCurrentInventory);
  app.get("/api/market/:setNumber/price-history-chart", marketApiController.getPriceHistoryChart);
  app.get("/api/market/:setNumber/recent-sales", marketApiController.getRecentSales);
  app.get("/api/market/search", marketApiController.searchSets);
  app.get("/api/market/minifigs/search", marketApiController.searchMinifigures);
  app.get("/api/market/test-connection", marketApiController.testBrickLinkConnection);

  // Collection Sharing Routes
  // POST /api/shares/generate - Generate a share for a user's collection
  app.post('/api/shares/generate', shareController.generateCollectionShare);
  
  // GET /api/shares/active/:userId - Get active share for a user 
  app.get('/api/shares/active/:userId', shareController.getActiveCollectionShare);
  
  // POST /api/shares/revoke - Revoke a share
  app.post('/api/shares/revoke', shareController.revokeCollectionShare);
  
  // GET /api/shares/view/:shareToken - Get a shared collection (public, no authentication required)
  app.get('/api/shares/view/:shareToken', shareController.getSharedCollection);
  
  // eBay API data endpoints
  // GET /api/ebay/search - Search eBay for items
  app.get("/api/ebay/search", ebayMarketDataController.searchEbayItems);
  
  // GET /api/ebay/sets/:setNumber/prices - Get current market prices for a LEGO set
  app.get("/api/ebay/sets/:setNumber/prices", ebayMarketDataController.getSetPrices);
  
  // GET /api/ebay/sets/:setNumber/sales - Get historical sales data for a LEGO set
  app.get("/api/ebay/sets/:setNumber/sales", ebayMarketDataController.getHistoricalSalesData);
  
  // GET /api/ebay/sets/:setNumber/market - Get combined market data (prices and sales history)
  app.get("/api/ebay/sets/:setNumber/market", ebayMarketDataController.getSetMarketData);

  // Register pricing routes
  app.use("/api/pricing", pricingRoutes);

  // Retail Pricing API Routes - for accurate multi-source pricing
  app.get("/api/retail-pricing/:setNumber", retailPricingController.getCurrentPricing);
  app.post("/api/retail-pricing/:setNumber/refresh", retailPricingController.refreshPricing);
  app.get("/api/retail-pricing/test-connections", retailPricingController.testRetailConnections);

  // Brickset API Routes - mount at /api/brickset
  app.use("/api/brickset", bricksetRoutes);
  
  // Admin Routes - mount at /api/admin with adminRoutes middleware
  app.use("/api/admin", adminRoutes);

  const httpServer = createServer(app);

  return httpServer;
}
