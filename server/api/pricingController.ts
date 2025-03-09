/**
 * Pricing Controller
 * Exposes API endpoints for unified pricing data
 */

import { Request, Response } from 'express';
import * as unifiedPricingService from '../services/unifiedPricingService';
import * as brickEconomyApi from './brickEconomyApi';
import { storage } from '../storage';

/**
 * Get current price data for a LEGO set
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetPriceData(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    console.log(`[PricingController] Getting price data for set ${setNumber}`);
    
    // First verify if Brick Economy API is responsive
    const testResult = await brickEconomyApi.testBrickEconomyConnection();
    console.log(`[PricingController] Brick Economy API test result:`, {
      success: testResult.success,
      message: testResult.message,
      sampleData: testResult.sampleData ? 'Available' : 'None'
    });
    
    // Get the unified price data
    const priceData = await unifiedPricingService.getUnifiedPriceData(setNumber);
    console.log(`[PricingController] Unified price data for set ${setNumber}:`, {
      currentValue: priceData.currentValue,
      source: priceData.source,
      confidence: priceData.confidence
    });
    
    res.json({
      setNumber,
      ...priceData
    });
  } catch (error) {
    console.error('[PricingController] Error getting set price data:', error);
    res.status(500).json({ error: 'Failed to get price data' });
  }
}

/**
 * Get price history for a LEGO set
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetPriceHistory(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    const historyData = await unifiedPricingService.getUnifiedPriceHistory(setNumber);
    
    res.json({
      setNumber,
      history: historyData
    });
  } catch (error) {
    console.error('Error getting price history:', error);
    res.status(500).json({ error: 'Failed to get price history' });
  }
}

/**
 * Get investment metrics for a LEGO set
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetInvestmentMetrics(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    const metrics = await unifiedPricingService.getUnifiedInvestmentMetrics(setNumber);
    
    if (!metrics) {
      return res.status(404).json({ error: 'Set not found or no investment data available' });
    }
    
    res.json({
      setNumber,
      ...metrics
    });
  } catch (error) {
    console.error('Error getting investment metrics:', error);
    res.status(500).json({ error: 'Failed to get investment metrics' });
  }
}

/**
 * Update the price data for a LEGO set in the database
 * @param req Request with set number
 * @param res Response object
 */
export async function updateSetPrice(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    const updatedSet = await unifiedPricingService.updateSetPriceInDatabase(setNumber);
    
    if (!updatedSet) {
      return res.status(404).json({ error: 'Set not found' });
    }
    
    res.json(updatedSet);
  } catch (error) {
    console.error('Error updating set price:', error);
    res.status(500).json({ error: 'Failed to update set price' });
  }
}

/**
 * Test connections to all pricing data sources
 * @param req Request object
 * @param res Response object
 */
export async function testPricingConnections(req: Request, res: Response) {
  try {
    const results = await unifiedPricingService.testAllPricingConnections();
    
    // Check for successful connections in the results
    const anySuccessful = Object.entries(results).some(([source, result]) => {
      // BrickEconomy returns { success, message, sampleData? }
      if (source === 'brickEconomy' && 'success' in result) {
        return result.success;
      }
      // eBay returns { connected, message, data? }
      if (source === 'ebay' && 'connected' in result) {
        return result.connected;
      }
      return false;
    });
    
    res.json({
      success: anySuccessful,
      sources: results
    });
  } catch (error) {
    console.error('Error testing price connections:', error);
    res.status(500).json({ error: 'Failed to test pricing connections' });
  }
}

/**
 * Test connection specifically to Brick Economy API and get sample price data
 * This endpoint is useful for validating the Brick Economy API integration directly
 * @param req Request object
 * @param res Response object
 */
export async function testBrickEconomyApi(req: Request, res: Response) {
  try {
    console.log('[PricingController] Testing Brick Economy API connection...');
    
    // Test the connection
    const connectionTest = await brickEconomyApi.testBrickEconomyConnection();
    
    // If connection successful, try to get data for a popular set
    let setData = null;
    const sampleSets = ['75192', '10294', '10305', '76389']; // Popular LEGO sets
    
    if (connectionTest.success) {
      // Try each set until we get data
      for (const setNumber of sampleSets) {
        try {
          console.log(`[PricingController] Trying to get data for set ${setNumber}...`);
          const data = await brickEconomyApi.getSetMarketData(setNumber);
          if (data && data.currentValue > 0) {
            setData = data;
            break;
          }
        } catch (err) {
          console.error(`[PricingController] Error getting data for set ${setNumber}:`, err);
          // Continue to the next set
        }
      }
    }
    
    res.json({
      connection: connectionTest,
      apiKey: process.env.BRICK_ECONOMY_API_KEY ? 'Configured' : 'Missing',
      setData: setData ? {
        setNumber: setData.setNumber,
        name: setData.name,
        currentValue: setData.currentValue,
        retailPrice: setData.retailPrice,
        lastUpdated: setData.lastUpdated
      } : null
    });
  } catch (error) {
    console.error('[PricingController] Error testing Brick Economy API:', error);
    res.status(500).json({ 
      error: 'Failed to test Brick Economy API',
      message: error instanceof Error ? error.message : 'Unknown error',
      apiKeyConfigured: !!process.env.BRICK_ECONOMY_API_KEY
    });
  }
}

/**
 * Get price data for multiple sets in a batch
 * @param req Request with array of set numbers
 * @param res Response object
 */
export async function getBatchPriceData(req: Request, res: Response) {
  try {
    const { setNumbers } = req.body;
    
    if (!Array.isArray(setNumbers) || setNumbers.length === 0) {
      return res.status(400).json({ error: 'Valid array of set numbers is required' });
    }
    
    // Limit batch size to prevent abuse
    const limitedSetNumbers = setNumbers.slice(0, 20);
    
    // Process each set in parallel
    const results = await Promise.all(
      limitedSetNumbers.map(async (setNumber) => {
        const priceData = await unifiedPricingService.getUnifiedPriceData(setNumber);
        return {
          setNumber,
          ...priceData
        };
      })
    );
    
    res.json(results);
  } catch (error) {
    console.error('Error getting batch price data:', error);
    res.status(500).json({ error: 'Failed to get batch price data' });
  }
}

/**
 * Update prices for all sets in a user's collection
 * @param req Request with user ID
 * @param res Response object
 */
export async function updateCollectionPrices(req: Request, res: Response) {
  try {
    const userId = parseInt(req.params.userId);
    
    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Valid user ID is required' });
    }
    
    // Get all sets in the user's collection
    const collection = await storage.getUserCollections(userId);
    
    if (!collection || collection.length === 0) {
      return res.json({ 
        message: 'No sets in collection to update',
        updatedCount: 0
      });
    }
    
    // Update each set's price (limit to 5 concurrent updates to prevent API rate limits)
    const updateResults = [];
    const concurrencyLimit = 5;
    let processed = 0;
    
    while (processed < collection.length) {
      const batch = collection.slice(processed, processed + concurrencyLimit);
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          const updatedSet = await unifiedPricingService.updateSetPriceInDatabase(item.legoSet.setNumber);
          return {
            setNumber: item.legoSet.setNumber,
            success: !!updatedSet,
            previousValue: item.legoSet.currentValue,
            newValue: updatedSet?.currentValue
          };
        })
      );
      
      updateResults.push(...batchResults);
      processed += concurrencyLimit;
    }
    
    res.json({
      message: 'Collection prices updated',
      updatedCount: updateResults.filter(r => r.success).length,
      results: updateResults
    });
  } catch (error) {
    console.error('Error updating collection prices:', error);
    res.status(500).json({ error: 'Failed to update collection prices' });
  }
}