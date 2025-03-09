/**
 * Brickset API Controller
 * Handles routing and business logic for Brickset API integration
 */
import { Request, Response } from 'express';
import * as bricksetApi from './bricksetApi';
import { storage } from '../storage';

/**
 * Test the connection to the Brickset API
 * @param req Request object
 * @param res Response object
 */
export async function testBricksetConnection(req: Request, res: Response) {
  try {
    console.log('Testing Brickset API connection...');
    const result = await bricksetApi.testBricksetConnection();
    
    // Log result for debugging
    if (result.success) {
      console.log('Brickset API connection successful');
    } else {
      console.log('Brickset API connection failed:', result.message);
    }
    
    // Include API key status in the response
    const response = {
      ...result,
      apiKeyConfigured: !!process.env.BRICKSET_API_KEY,
      apiKeyValue: process.env.BRICKSET_API_KEY ? 
        `${process.env.BRICKSET_API_KEY.substring(0, 4)}...${process.env.BRICKSET_API_KEY.substring(process.env.BRICKSET_API_KEY.length - 4)}` : 
        'not configured'
    };
    
    res.json(response);
  } catch (error) {
    console.error('Error testing Brickset connection:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error testing Brickset connection',
      apiKeyConfigured: !!process.env.BRICKSET_API_KEY
    });
  }
}

/**
 * Search for LEGO sets on Brickset
 * @param req Request with query parameter
 * @param res Response object
 */
export async function searchSets(req: Request, res: Response) {
  try {
    const { query } = req.query;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ message: 'Query parameter is required' });
    }
    
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    
    const results = await bricksetApi.searchSets(query, limit);
    
    res.json({
      count: results.length,
      results: results.map(set => ({
        setNumber: set.number,
        name: set.name,
        theme: set.theme,
        year: set.year,
        pieceCount: set.pieces,
        minifigCount: set.minifigs,
        imageUrl: set.image?.imageURL || null,
        retailPrice: set.LEGOCom?.US?.retailPrice || null,
        retired: set.LEGOCom?.US?.dateLastAvailable !== null && set.LEGOCom?.US?.dateLastAvailable !== undefined,
        lastUpdated: new Date()
      }))
    });
  } catch (error) {
    console.error('Error searching Brickset:', error);
    res.status(500).json({
      message: 'Failed to search for sets',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get a LEGO set by set number, potentially fetching from Brickset if not in our database
 * @param req Request with setNumber parameter
 * @param res Response object
 */
export async function getSetByNumber(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ message: 'Set number is required' });
    }
    
    // First, check if we already have this set in our database
    const existingSet = await storage.getLegoSetByNumber(setNumber);
    
    if (existingSet) {
      // We have the set - check if data is stale (older than 7 days)
      const lastUpdated = existingSet.lastUpdated;
      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      
      // If data is fresh, return what we have
      if (lastUpdated && lastUpdated > sevenDaysAgo) {
        return res.json(existingSet);
      }
      
      // Data is stale, try to refresh it
      try {
        const bricksetSet = await bricksetApi.getSetByNumber(setNumber);
        
        if (bricksetSet) {
          // Update the existing set with fresh data 
          const pieceCount = bricksetSet.pieces || existingSet.pieceCount;
          const minifigCount = bricksetSet.minifigs || (existingSet.minifigCount || 0);
          
          const retailPrice = bricksetSet.LEGOCom?.US?.retailPrice || existingSet.retailPrice;
          
          // Determine if the set is retired
          const isRetired = bricksetSet.LEGOCom?.US?.dateLastAvailable !== null && 
            bricksetSet.LEGOCom?.US?.dateLastAvailable !== undefined;
          
          // Generate tags from set data
          const tags = [
            bricksetSet.theme,
            bricksetSet.subtheme,
            bricksetSet.themeGroup,
            bricksetSet.category,
            isRetired ? 'retired' : 'active',
            bricksetSet.year ? `${bricksetSet.year}` : ''
          ].filter(Boolean).join(',');
          
          // Update set with fresh data
          const updatedSet = await storage.updateLegoSet(existingSet.id, {
            pieceCount: pieceCount,
            minifigCount: minifigCount,
            retailPrice: retailPrice,
            tags: tags as any,
            lastUpdated: new Date() as any
          });
          
          return res.json(updatedSet || existingSet);
        }
      } catch (error) {
        console.error(`Error refreshing set ${setNumber} from Brickset:`, error);
        // Continue with the existing data if refresh fails
      }
      
      // Return the existing set even if we couldn't refresh it
      return res.json(existingSet);
    }
    
    // Set not in our database, try to fetch from Brickset
    const bricksetSet = await bricksetApi.getSetByNumber(setNumber);
    
    if (!bricksetSet) {
      return res.status(404).json({ message: 'Set not found in Brickset' });
    }
    
    // Convert to our format
    const legoSet = bricksetApi.convertToLegoSet(bricksetSet);
    
    // Save to our database
    try {
      const savedSet = await storage.createLegoSet(legoSet);
      res.json(savedSet);
    } catch (error) {
      console.error(`Error saving set ${setNumber} to database:`, error);
      // Return the data anyway, even if we couldn't save it
      res.json(legoSet);
    }
  } catch (error) {
    console.error('Error getting set by number:', error);
    res.status(500).json({
      message: 'Failed to get set details',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get sets by theme
 * @param req Request with theme parameter
 * @param res Response object
 */
export async function getSetsByTheme(req: Request, res: Response) {
  try {
    const { theme } = req.params;
    
    if (!theme) {
      return res.status(400).json({ message: 'Theme parameter is required' });
    }
    
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    
    const results = await bricksetApi.getSetsByTheme(theme, limit);
    
    res.json({
      count: results.length,
      results: results.map(set => ({
        setNumber: set.number,
        name: set.name,
        theme: set.theme,
        year: set.year,
        pieceCount: set.pieces,
        minifigCount: set.minifigs,
        imageUrl: set.image?.imageURL || null,
        retailPrice: set.LEGOCom?.US?.retailPrice || null,
        retired: set.LEGOCom?.US?.dateLastAvailable !== null && set.LEGOCom?.US?.dateLastAvailable !== undefined
      }))
    });
  } catch (error) {
    console.error(`Error getting sets for theme "${req.params.theme}":`, error);
    res.status(500).json({
      message: 'Failed to get sets by theme',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get recently retired sets
 * @param req Request object
 * @param res Response object
 */
export async function getRecentlyRetiredSets(req: Request, res: Response) {
  try {
    const months = req.query.months ? parseInt(req.query.months as string) : 6;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    
    const results = await bricksetApi.getRecentlyRetiredSets(months, limit);
    
    res.json({
      count: results.length,
      months: months,
      results: results.map(set => ({
        setNumber: set.number,
        name: set.name,
        theme: set.theme,
        year: set.year,
        pieceCount: set.pieces,
        minifigCount: set.minifigs,
        imageUrl: set.image?.imageURL || null,
        retailPrice: set.LEGOCom?.US?.retailPrice || null,
        retirementDate: set.LEGOCom?.US?.dateLastAvailable || null
      }))
    });
  } catch (error) {
    console.error('Error getting recently retired sets:', error);
    res.status(500).json({
      message: 'Failed to get recently retired sets',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Fetch and store set data from Brickset
 * @param req Request with setNumber parameter
 * @param res Response object
 */
export async function fetchAndStoreSet(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ message: 'Set number is required' });
    }
    
    // Check if we already have this set
    const existingSet = await storage.getLegoSetByNumber(setNumber);
    
    if (existingSet) {
      return res.status(409).json({
        message: 'Set already exists in database',
        set: existingSet
      });
    }
    
    // Fetch from Brickset
    const setData = await bricksetApi.fetchAndStoreSetData(setNumber);
    
    if (!setData) {
      return res.status(404).json({ message: 'Set not found in Brickset' });
    }
    
    // Store in our database
    const savedSet = await storage.createLegoSet(setData);
    
    res.json({
      message: 'Successfully fetched and stored set',
      set: savedSet
    });
  } catch (error) {
    console.error(`Error fetching and storing set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Failed to fetch and store set',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Populate database with recently updated sets from Brickset
 * @param req Request object
 * @param res Response object
 */
export async function populateRecentSets(req: Request, res: Response) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    
    // Get recently updated sets from Brickset
    const recentSets = await bricksetApi.getRecentlyUpdatedSets(limit);
    
    // Process each set
    const results = {
      total: recentSets.length,
      added: 0,
      errors: 0,
      sets: [] as any[]
    };
    
    for (const bricksetSet of recentSets) {
      try {
        // Check if we already have this set
        const existingSet = await storage.getLegoSetByNumber(bricksetSet.number);
        
        if (existingSet) {
          // Update existing set with fresh data
          const pieceCount = bricksetSet.pieces || existingSet.pieceCount;
          const minifigCount = bricksetSet.minifigs || (existingSet.minifigCount || 0);
          
          const retailPrice = bricksetSet.LEGOCom?.US?.retailPrice || existingSet.retailPrice;
          
          // Determine if the set is retired
          const isRetired = bricksetSet.LEGOCom?.US?.dateLastAvailable !== null && 
            bricksetSet.LEGOCom?.US?.dateLastAvailable !== undefined;
          
          // Generate tags from set data
          const tags = [
            bricksetSet.theme,
            bricksetSet.subtheme,
            bricksetSet.themeGroup,
            bricksetSet.category,
            isRetired ? 'retired' : 'active',
            bricksetSet.year ? `${bricksetSet.year}` : ''
          ].filter(Boolean).join(',');
          
          // Update set with fresh data
          const updatedSet = await storage.updateLegoSet(existingSet.id, {
            pieceCount: pieceCount,
            minifigCount: minifigCount,
            retailPrice: retailPrice,
            tags: tags as any,
            lastUpdated: new Date() as any
          });
          
          results.sets.push({
            setNumber: bricksetSet.number,
            name: bricksetSet.name,
            status: 'updated'
          });
        } else {
          // Convert to our format
          const legoSet = bricksetApi.convertToLegoSet(bricksetSet);
          
          // Save to our database
          const savedSet = await storage.createLegoSet(legoSet);
          
          results.added++;
          results.sets.push({
            setNumber: bricksetSet.number,
            name: bricksetSet.name,
            status: 'added'
          });
        }
      } catch (error) {
        console.error(`Error processing set ${bricksetSet.number}:`, error);
        results.errors++;
        results.sets.push({
          setNumber: bricksetSet.number,
          name: bricksetSet.name,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
    
    res.json(results);
  } catch (error) {
    console.error('Error populating recent sets:', error);
    res.status(500).json({
      message: 'Failed to populate recent sets',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get all LEGO themes from Brickset
 * @param req Request object
 * @param res Response object
 */
export async function getThemes(req: Request, res: Response) {
  try {
    const themes = await bricksetApi.getThemes();
    
    res.json({
      count: themes.length,
      themes: themes
    });
  } catch (error) {
    console.error('Error getting themes from Brickset:', error);
    res.status(500).json({
      message: 'Failed to get themes',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get Brickset API status information
 * @param req Request object
 * @param res Response object
 */
export async function getApiStatus(req: Request, res: Response) {
  try {
    const status = await bricksetApi.getApiStatus();
    
    // Add API key information but mask the actual key
    const statusWithKey = {
      ...status,
      apiKeyConfigured: !!process.env.BRICKSET_API_KEY,
      apiKeyValue: process.env.BRICKSET_API_KEY ? 
        `${process.env.BRICKSET_API_KEY.substring(0, 4)}...${process.env.BRICKSET_API_KEY.substring(process.env.BRICKSET_API_KEY.length - 4)}` : 
        'not configured'
    };
    
    res.json(statusWithKey);
  } catch (error) {
    console.error('Error getting Brickset API status:', error);
    res.status(500).json({
      message: 'Failed to get API status',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}