import { Request, Response } from 'express';
import axios from 'axios';
import { storage } from '../storage';
import { 
  getCompleteSetData, 
  updateLegoSetMarketValue 
} from './externalApis';
import { 
  simulatePriceHistory, 
  getPriceHistory,
  calculateGrowthPercentage 
} from './priceTrackingApi';

/**
 * Tests an API integration by making a sample request
 * @param req Request object with API name in params
 * @param res Response object
 */
export async function testApiIntegration(req: Request, res: Response) {
  const { apiName } = req.params;
  
  try {
    let result: any = { success: true };
    
    switch (apiName.toLowerCase()) {
      case 'bricklink':
        // For now, we'll simulate a BrickLink API response
        result.data = {
          apiName: 'BrickLink',
          status: 'Connected',
          sample: {
            setNumber: '10283',
            name: 'NASA Space Shuttle Discovery',
            currentValue: 279.99,
            lastUpdated: new Date().toISOString()
          }
        };
        break;
        
      case 'rebrickable':
        // For now, we'll simulate a Rebrickable API response
        result.data = {
          apiName: 'Rebrickable',
          status: 'Connected',
          sample: {
            set_num: '10283-1',
            name: 'NASA Space Shuttle Discovery',
            year: 2021,
            theme_id: 576,
            num_parts: 2354
          }
        };
        break;
        
      case 'ebay':
        // For now, we'll simulate an eBay API response
        result.data = {
          apiName: 'eBay',
          status: 'Connected',
          sample: {
            searchQuery: 'LEGO 10283',
            total: 48,
            averagePrice: 235.99,
            lowestPrice: 189.99,
            highestPrice: 299.99
          }
        };
        break;
        
      case 'brickset':
        // For now, we'll simulate a Brickset API response
        result.data = {
          apiName: 'Brickset',
          status: 'Connected',
          sample: {
            setNumber: '10283-1',
            name: 'NASA Space Shuttle Discovery',
            year: 2021,
            theme: 'Creator Expert',
            subtheme: 'Space',
            pieces: 2354,
            minifigs: 0,
            retailPrice: 199.99,
            currentValue: 279.99,
            ageRange: {
              min: 18
            },
            packaging: {
              height: 58.2,
              width: 48.0,
              depth: 12.4,
              weight: 4.1
            },
            availability: 'Retail - limited',
            retired: false
          }
        };
        break;
        
      default:
        return res.status(400).json({
          success: false,
          message: `Unknown API: ${apiName}`
        });
    }
    
    res.json(result);
  } catch (error) {
    console.error(`Error testing ${apiName} API:`, error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error',
      api: apiName
    });
  }
}

/**
 * Updates the current market value of a LEGO set from external sources
 * @param req Request object with set ID in params
 * @param res Response object
 */
export async function updateSetValue(req: Request, res: Response) {
  const { id } = req.params;
  const setId = parseInt(id);
  
  try {
    const set = await storage.getLegoSet(setId);
    if (!set) {
      return res.status(404).json({ success: false, message: 'Set not found' });
    }
    
    // Get current market value data
    const marketData = await updateLegoSetMarketValue(set.setNumber);
    
    // Update the set in the database
    const updatedSet = await storage.updateLegoSet(setId, {
      currentValue: marketData.currentValue
    });
    
    // Add a price point to the history
    simulatePriceHistory(set.setNumber, marketData.currentValue, 30);
    
    res.json({
      success: true,
      previousValue: set.currentValue,
      newValue: marketData.currentValue,
      set: updatedSet,
      valueChange: ((marketData.currentValue - set.currentValue) / set.currentValue) * 100
    });
  } catch (error) {
    console.error('Error updating set value:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Fetches and adds a new LEGO set from external APIs
 * @param req Request object with set number in body
 * @param res Response object
 */
export async function fetchAndAddSet(req: Request, res: Response) {
  const { setNumber } = req.body;
  
  if (!setNumber) {
    return res.status(400).json({
      success: false,
      message: 'Set number is required'
    });
  }
  
  try {
    // Check if set already exists
    const existingSet = await storage.getLegoSetByNumber(setNumber);
    if (existingSet) {
      return res.status(200).json({
        success: true,
        message: 'Set already exists in database',
        set: existingSet
      });
    }
    
    // Fetch set data from external APIs
    const setData = await getCompleteSetData(setNumber);
    
    // Add to database
    const newSet = await storage.createLegoSet(setData);
    
    // Generate price history
    simulatePriceHistory(setNumber, newSet.currentValue, 90);
    
    res.status(201).json({
      success: true,
      message: 'Set added successfully',
      set: newSet
    });
  } catch (error) {
    console.error('Error fetching and adding set:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Gets investment performance metrics for a LEGO set
 * @param req Request object with set ID in params
 * @param res Response object
 */
export async function getSetInvestmentMetrics(req: Request, res: Response) {
  const { id } = req.params;
  const { period = '30' } = req.query;
  const setId = parseInt(id);
  const periodDays = parseInt(period as string);
  
  try {
    const set = await storage.getLegoSet(setId);
    if (!set) {
      return res.status(404).json({ success: false, message: 'Set not found' });
    }
    
    // Get or generate price history
    let priceHistory = getPriceHistory(set.setNumber);
    if (!priceHistory) {
      simulatePriceHistory(set.setNumber, set.currentValue, 90);
      priceHistory = getPriceHistory(set.setNumber);
    }
    
    // Calculate growth percentage
    const growthPercentage = calculateGrowthPercentage(set.setNumber, periodDays);
    
    // Calculate return compared to retail price
    const returnOnRetail = ((set.currentValue - set.retailPrice) / set.retailPrice) * 100;
    
    // Calculate average annual growth rate
    const setAgeYears = new Date().getFullYear() - set.releaseYear;
    const annualGrowthRate = setAgeYears > 0 
      ? Math.pow((set.currentValue / set.retailPrice), 1 / setAgeYears) - 1 
      : 0;
    
    res.json({
      success: true,
      setNumber: set.setNumber,
      name: set.name,
      metrics: {
        currentValue: set.currentValue,
        retailPrice: set.retailPrice,
        periodGrowth: growthPercentage,
        periodDays,
        returnOnRetail,
        annualGrowthRate: annualGrowthRate * 100,
        age: setAgeYears,
        isRetired: set.isRetired
      },
      priceHistory: priceHistory ? priceHistory.pricePoints.slice(-periodDays) : []
    });
  } catch (error) {
    console.error('Error getting set investment metrics:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}