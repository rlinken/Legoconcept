/**
 * Retail Pricing Controller
 * Handles API requests for retail pricing data
 */
import { Request, Response } from 'express';
import { log } from '../vite';
import * as retailPricingApi from './retailPricingApi';
import { storage } from '../storage';

/**
 * Get current pricing data for a set from retail sources
 * @param req Request with set number
 * @param res Response object
 */
export async function getCurrentPricing(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    // Get current set data from database if available
    const set = await storage.getLegoSetByNumber(setNumber);
    
    // Get pricing data from retail sources
    const pricingData = await retailPricingApi.getAggregatedPricing(setNumber, set);
    
    // If we have set data and the pricing data is significantly different, update the database
    if (set && pricingData) {
      const currentValueDiff = Math.abs((set.currentValue - pricingData.currentPrice) / set.currentValue);
      const retailPriceDiff = set.retailPrice ? Math.abs((set.retailPrice - pricingData.retailPrice) / set.retailPrice) : 1;
      
      // If either price differs by more than 5%, update the database
      if ((currentValueDiff as number) > 0.05 || (retailPriceDiff as number) > 0.05) {
        await storage.updateLegoSet(set.id, {
          currentValue: pricingData.currentPrice,
          retailPrice: pricingData.retailPrice > 0 ? pricingData.retailPrice : set.retailPrice,
          // If a set is available at LEGO or a major retailer, it's not retired
          isRetired: set.isRetired && !pricingData.isAvailable
        });
        
        log(`Updated prices for set ${setNumber} in database`, 'pricing');
      }
    }
    
    res.json({
      setNumber,
      currentValue: pricingData.currentPrice,
      retailPrice: pricingData.retailPrice,
      isAvailable: pricingData.isAvailable,
      isDiscounted: pricingData.isDiscounted,
      discountPercent: pricingData.discountPercent,
      source: pricingData.source,
      sourceUrl: pricingData.url,
      lastUpdated: pricingData.lastUpdated
    });
  } catch (error) {
    log(`Error fetching retail pricing for ${req.params.setNumber}: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to fetch retail pricing' });
  }
}

/**
 * Refresh pricing data for a set from retail sources
 * @param req Request with set number
 * @param res Response object
 */
export async function refreshPricing(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    // Get current set data from database if available
    const set = await storage.getLegoSetByNumber(setNumber);
    
    // Force refresh pricing data
    const pricingData = await retailPricingApi.refreshPriceData(setNumber, set);
    
    // Always update the database with refreshed data
    if (set) {
      await storage.updateLegoSet(set.id, {
        currentValue: pricingData.currentPrice,
        retailPrice: pricingData.retailPrice > 0 ? pricingData.retailPrice : set.retailPrice,
        isRetired: set.isRetired && !pricingData.isAvailable
      });
      
      log(`Updated prices for set ${setNumber} in database after refresh`, 'pricing');
    }
    
    res.json({
      setNumber,
      currentValue: pricingData.currentPrice,
      retailPrice: pricingData.retailPrice,
      isAvailable: pricingData.isAvailable,
      isDiscounted: pricingData.isDiscounted,
      discountPercent: pricingData.discountPercent,
      source: pricingData.source,
      sourceUrl: pricingData.url,
      lastUpdated: pricingData.lastUpdated,
      refreshed: true
    });
  } catch (error) {
    log(`Error refreshing retail pricing for ${req.params.setNumber}: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to refresh retail pricing' });
  }
}

/**
 * Test retail pricing API connections
 * @param req Request object
 * @param res Response object
 */
export async function testRetailConnections(req: Request, res: Response) {
  try {
    const results = await retailPricingApi.testPricingConnections();
    res.json(results);
  } catch (error) {
    log(`Error testing retail connections: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to test retail connections' });
  }
}