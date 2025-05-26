/**
 * Market API Controller
 * Handles requests for LEGO set market data from BrickLink
 */

import { Request, Response } from "express";
import * as brickLinkApi from './brickLinkApi';

/**
 * Get complete market data for a set
 * GET /api/market/:setNumber
 */
export async function getMarketData(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ 
        success: false, 
        message: 'Set number is required' 
      });
    }
    
    console.log(`Getting market data for set ${setNumber}`);
    
    // Use the BrickLink API to get complete market data
    const marketData = await brickLinkApi.getCompleteMarketData(setNumber);
    
    // Return the market data
    res.json(marketData);
  } catch (error) {
    console.error(`Error getting market data for set ${req.params.setNumber}:`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get market data',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get price guide for a set
 * GET /api/market/:setNumber/price-guide
 */
export async function getPriceGuide(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ 
        success: false, 
        message: 'Set number is required' 
      });
    }
    
    // Use the BrickLink API to get price guide
    const priceGuide = await brickLinkApi.getPriceGuide(setNumber);
    
    // Return the price guide data
    res.json(priceGuide);
  } catch (error) {
    console.error(`Error getting price guide for set ${req.params.setNumber}:`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get price guide',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get sales history for a set
 * GET /api/market/:setNumber/sales-history
 */
export async function getSalesHistory(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ 
        success: false, 
        message: 'Set number is required' 
      });
    }
    
    // Use the BrickLink API to get sales history
    const salesHistory = await brickLinkApi.getSalesHistory(setNumber);
    
    // Return the sales history data
    res.json(salesHistory);
  } catch (error) {
    console.error(`Error getting sales history for set ${req.params.setNumber}:`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get sales history',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get set details from BrickLink
 * GET /api/market/:setNumber/details
 */
export async function getSetDetails(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ 
        success: false, 
        message: 'Set number is required' 
      });
    }
    
    // Use the BrickLink API to get set details
    const setDetails = await brickLinkApi.getSetDetails(setNumber);
    
    if (!setDetails) {
      return res.status(404).json({ 
        success: false, 
        message: 'Set not found in BrickLink database' 
      });
    }
    
    // Return the set details
    res.json(setDetails);
  } catch (error) {
    console.error(`Error getting set details for set ${req.params.setNumber}:`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get set details',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get current inventory for a set
 * GET /api/market/:setNumber/inventory
 */
export async function getCurrentInventory(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ 
        success: false, 
        message: 'Set number is required' 
      });
    }
    
    // Use the BrickLink API to get current inventory
    const inventory = await brickLinkApi.getCurrentInventory(setNumber);
    
    // Return the inventory data
    res.json(inventory);
  } catch (error) {
    console.error(`Error getting current inventory for set ${req.params.setNumber}:`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get current inventory',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get price history chart data for a set
 * GET /api/market/:setNumber/price-history-chart
 */
export async function getPriceHistoryChart(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ 
        success: false, 
        message: 'Set number is required' 
      });
    }
    
    // Use the BrickLink API to get price history chart data
    const priceHistoryChart = await brickLinkApi.getPriceHistoryForCharts(setNumber);
    
    // Return the price history chart data
    res.json(priceHistoryChart);
  } catch (error) {
    console.error(`Error getting price history chart for set ${req.params.setNumber}:`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get price history chart',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get recent sales formatted for display
 * GET /api/market/:setNumber/recent-sales
 */
export async function getRecentSales(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    
    if (!setNumber) {
      return res.status(400).json({ 
        success: false, 
        message: 'Set number is required' 
      });
    }
    
    // Use the BrickLink API to get recent sales
    const recentSales = await brickLinkApi.getRecentSalesForDisplay(setNumber, limit);
    
    // Return the recent sales data
    res.json(recentSales);
  } catch (error) {
    console.error(`Error getting recent sales for set ${req.params.setNumber}:`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get recent sales',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Search for sets on BrickLink
 * GET /api/market/search
 */
export async function searchSets(req: Request, res: Response) {
  try {
    const query = req.query.q as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    
    if (!query) {
      return res.status(400).json({ 
        success: false, 
        message: 'Search query is required' 
      });
    }
    
    // Use the BrickLink API to search for sets
    const searchResults = await brickLinkApi.searchSets(query, limit);
    
    // Return the search results
    res.json(searchResults);
  } catch (error) {
    console.error(`Error searching sets with query "${req.query.q}":`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to search sets',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Search for minifigures on BrickLink
 * GET /api/market/minifigs/search
 */
export async function searchMinifigures(req: Request, res: Response) {
  try {
    const query = req.query.q as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    
    if (!query) {
      return res.status(400).json({ 
        success: false, 
        message: 'Search query is required' 
      });
    }
    
    // Use the BrickLink API to search for minifigures
    const searchResults = await brickLinkApi.searchMinifigures(query, limit);
    
    // Return the search results
    res.json(searchResults);
  } catch (error) {
    console.error(`Error searching minifigures with query "${req.query.q}":`, error);
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to search minifigures',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Test BrickLink API connection
 * GET /api/market/test-connection
 */
export async function testBrickLinkConnection(req: Request, res: Response) {
  try {
    console.log('Testing BrickLink API connection...');
    
    // Use the BrickLink API to test the connection
    const testResult = await brickLinkApi.testBrickLinkConnection();
    
    // Return the test result
    res.json(testResult);
  } catch (error) {
    console.error('Error testing BrickLink API connection:', error);
    
    res.status(500).json({ 
      success: false, 
      connected: false,
      message: 'Failed to test BrickLink API connection',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}