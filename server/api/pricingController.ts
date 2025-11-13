/**
 * Pricing Controller
 * Handles requests for pricing data from various sources
 */

import { Request, Response } from 'express';
import * as brickEconomyApi from './brickEconomyApi';
import * as brickLinkApi from './brickLinkApi';
import * as unifiedPricingService from '../services/unifiedPricingService';
import * as dataAccuracyService from './dataAccuracyService';

/**
 * Search for LEGO sets using BrickEconomy API
 * @param req Request with query parameter
 * @param res Response object
 */
export async function searchSets(req: Request, res: Response) {
  try {
    const query = req.query.q as string;
    const limit = parseInt(req.query.limit as string) || 20;
    
    if (!query) {
      return res.status(400).json({
        message: 'Search query is required'
      });
    }
    
    console.log(`[PricingController] Searching for sets matching "${query}"...`);
    const results = await brickEconomyApi.searchSets(query, limit);
    
    res.json({
      query,
      results,
      count: results.length,
      source: 'brick-economy'
    });
  } catch (error) {
    console.error(`Error searching for sets:`, error);
    res.status(500).json({
      message: 'Error searching for sets',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get details for a specific LEGO set using the unified pricing service
 * @param req Request with set number parameter
 * @param res Response object
 */
export async function getSetDetails(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    
    if (!setNumber) {
      return res.status(400).json({
        message: 'Set number is required'
      });
    }
    
    console.log(`[PricingController] Getting details for set ${setNumber}...`);
    
    // Use the unified pricing service to get comprehensive data
    const unifiedData = await unifiedPricingService.getUnifiedPriceData(setNumber);
    
    if (!unifiedData || !unifiedData.currentValue) {
      // Try getting data directly from BrickEconomy as a fallback
      const brickEconomyData = await brickEconomyApi.getSetMarketData(setNumber);
      
      if (!brickEconomyData) {
        return res.status(404).json({
          message: `No data found for set ${setNumber}`
        });
      }
      
      return res.json({
        ...brickEconomyData,
        source: 'brick-economy'
      });
    }
    
    // Get investment metrics if available
    let investmentData = null;
    try {
      investmentData = await unifiedPricingService.getUnifiedInvestmentMetrics(setNumber);
    } catch (err) {
      console.warn(`Could not get investment metrics for set ${setNumber}:`, err);
      // Continue without investment metrics
    }
    
    // Get price history if available
    let priceHistory = null;
    try {
      priceHistory = await unifiedPricingService.getUnifiedPriceHistory(setNumber);
    } catch (err) {
      console.warn(`Could not get price history for set ${setNumber}:`, err);
      // Continue without price history
    }
    
    // Return comprehensive set data
    res.json({
      ...unifiedData,
      investmentMetrics: investmentData,
      priceHistory: priceHistory && priceHistory.length > 0 ? priceHistory.slice(0, 30) : [], // Limit to 30 data points
      source: 'unified'
    });
  } catch (error) {
    console.error(`Error getting details for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting set details',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get status of all pricing APIs with data accuracy assessment
 * @param req Request object
 * @param res Response object
 */
export async function getApiStatus(req: Request, res: Response) {
  try {
    // Get comprehensive data source status
    const dataSourceStatus = await dataAccuracyService.getDataSourceStatus();
    
    // BrickEconomy status - preserve actual error messages
    let brickEconomyStatus;
    try {
      brickEconomyStatus = await brickEconomyApi.testBrickEconomyConnection();
    } catch (error) {
      brickEconomyStatus = {
        success: false,
        message: error instanceof Error ? error.message : 'Connection failed with unknown error'
      };
    }
    
    // BrickLink status - preserve actual error messages
    let brickLinkStatus;
    try {
      brickLinkStatus = await brickLinkApi.testBrickLinkConnection();
    } catch (error) {
      brickLinkStatus = {
        connected: false,
        message: error instanceof Error ? error.message : 'Connection failed with unknown error'
      };
    }
    
    // Return comprehensive status including data accuracy
    res.json({
      dataAccuracy: {
        overall: dataSourceStatus.overall,
        qualityDescription: dataSourceStatus.dataQuality,
        recommendations: dataSourceStatus.recommendations
      },
      brickEconomy: {
        connected: brickEconomyStatus.success,
        message: brickEconomyStatus.message,
        apiKey: process.env.BRICK_ECONOMY_API_KEY ? 'Configured' : 'Missing',
        reliability: 'Medium - supplementary pricing data'
      },
      brickLink: {
        connected: brickLinkStatus.connected,
        message: brickLinkStatus.message,
        consumerKey: process.env.BRICKLINK_CONSUMER_KEY ? 'Configured' : 'Missing',
        consumerSecret: process.env.BRICKLINK_CONSUMER_SECRET ? 'Configured' : 'Missing',
        tokenValue: process.env.BRICKLINK_TOKEN_VALUE ? 'Configured' : 'Missing',
        tokenSecret: process.env.BRICKLINK_TOKEN_SECRET ? 'Configured' : 'Missing',
        reliability: 'High - primary marketplace data'
      }
    });
  } catch (error) {
    console.error('Error getting API status:', error);
    res.status(500).json({
      message: 'Error checking API status',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Test pricing APIs
 * @param req Request object
 * @param res Response object
 */
export async function testAllApis(req: Request, res: Response) {
  try {
    const brickEconomyTest = await brickEconomyApi.testBrickEconomyConnection()
      .catch(() => ({ success: false, message: 'Connection failed' }));
    
    // Sample data if connection successful
    let sampleData = null;
    if (brickEconomyTest.success) {
      try {
        const sampleSet = '75192'; // UCS Millennium Falcon
        const data = await brickEconomyApi.getSetMarketData(sampleSet);
        if (data) {
          sampleData = {
            setNumber: data.setNumber,
            name: data.name,
            currentValue: data.currentValue
          };
        }
      } catch (err) {
        console.error('Error getting sample data:', err);
      }
    }
    
    res.json({
      brickEconomy: {
        success: brickEconomyTest.success,
        message: brickEconomyTest.message,
        sampleData
      }
    });
  } catch (error) {
    console.error('Error testing APIs:', error);
    res.status(500).json({
      message: 'Error testing APIs',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Test connection specifically to Brick Economy API and get sample price data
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
        source: 'brick-economy'
      } : null
    });
  } catch (error) {
    console.error('Error testing Brick Economy API:', error);
    res.status(500).json({
      message: 'Error testing Brick Economy API',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Test connection to BrickLink API
 * @param req Request object
 * @param res Response object
 */
export async function testBrickLinkApi(req: Request, res: Response) {
  try {
    console.log('[PricingController] Testing BrickLink API connection...');
    
    // Test the connection
    const connectionTest = await brickLinkApi.testBrickLinkConnection();
    
    // If connection successful, try to get data for a popular set
    let priceData = null;
    if (connectionTest.connected) {
      try {
        const testSet = '75192'; // UCS Millennium Falcon
        priceData = await brickLinkApi.getPriceGuide(testSet);
      } catch (err) {
        console.error('[PricingController] Error getting BrickLink price data:', err);
      }
    }
    
    res.json({
      connection: connectionTest,
      consumerKey: process.env.BRICKLINK_CONSUMER_KEY ? 'Configured' : 'Missing',
      consumerSecret: process.env.BRICKLINK_CONSUMER_SECRET ? 'Configured' : 'Missing',
      tokenValue: process.env.BRICKLINK_TOKEN_VALUE ? 'Configured' : 'Missing', 
      tokenSecret: process.env.BRICKLINK_TOKEN_SECRET ? 'Configured' : 'Missing',
      priceData: priceData
    });
  } catch (error) {
    console.error('Error testing BrickLink API:', error);
    res.status(500).json({
      message: 'Error testing BrickLink API',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get BrickEconomy price data for a set
 * @param req Request with set number
 * @param res Response object
 */
export async function getBrickEconomySetData(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await brickEconomyApi.getSetMarketData(setNumber);
    
    if (!data) {
      return res.status(404).json({
        message: `No BrickEconomy data found for set ${setNumber}`,
        source: 'brick-economy'
      });
    }
    
    res.json({
      ...data,
      source: 'brick-economy'
    });
  } catch (error) {
    console.error(`Error getting BrickEconomy data for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting BrickEconomy data',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get BrickEconomy price history for a set
 * @param req Request with set number
 * @param res Response object
 */
export async function getBrickEconomyPriceHistory(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await brickEconomyApi.getSetPriceHistory(setNumber);
    
    if (!data) {
      return res.status(404).json({
        message: `No BrickEconomy price history found for set ${setNumber}`,
        source: 'brick-economy'
      });
    }
    
    res.json({
      setNumber,
      history: data,
      source: 'brick-economy'
    });
  } catch (error) {
    console.error(`Error getting BrickEconomy price history for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting BrickEconomy price history',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get BrickLink set data
 * @param req Request with set number
 * @param res Response object
 */
export async function getBrickLinkSetData(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await brickLinkApi.getSetDetails(setNumber);
    
    if (!data) {
      return res.status(404).json({
        message: `No BrickLink data found for set ${setNumber}`,
        source: 'bricklink'
      });
    }
    
    res.json({
      ...data,
      source: 'bricklink'
    });
  } catch (error) {
    console.error(`Error getting BrickLink data for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting BrickLink data',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get BrickLink price guide for a set
 * @param req Request with set number
 * @param res Response object
 */
export async function getBrickLinkPriceGuide(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await brickLinkApi.getPriceGuide(setNumber);
    
    res.json({
      ...data,
      source: 'bricklink'
    });
  } catch (error) {
    console.error(`Error getting BrickLink price guide for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting BrickLink price guide',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get unified price data from all sources
 * @param req Request with set number
 * @param res Response object
 */
export async function getUnifiedPriceData(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await unifiedPricingService.getUnifiedPriceData(setNumber);
    
    res.json(data);
  } catch (error) {
    console.error(`Error getting unified price data for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting unified price data',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get unified price history from all sources
 * @param req Request with set number
 * @param res Response object
 */
export async function getUnifiedPriceHistory(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await unifiedPricingService.getUnifiedPriceHistory(setNumber);
    
    res.json({
      setNumber,
      history: data,
      source: 'unified'
    });
  } catch (error) {
    console.error(`Error getting unified price history for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting unified price history',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get investment metrics for a set
 * @param req Request with set number
 * @param res Response object
 */
export async function getInvestmentMetrics(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await unifiedPricingService.getUnifiedInvestmentMetrics(setNumber);
    
    if (!data) {
      return res.status(404).json({
        message: `No investment metrics found for set ${setNumber}`,
        source: 'unified'
      });
    }
    
    res.json({
      setNumber,
      metrics: data,
      source: 'unified'
    });
  } catch (error) {
    console.error(`Error getting investment metrics for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting investment metrics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Update a set's price in the database using the unified pricing service
 * @param req Request with set number
 * @param res Response object
 */
export async function updateSetPriceInDatabase(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const updatedSet = await unifiedPricingService.updateSetPriceInDatabase(setNumber);
    
    if (!updatedSet) {
      return res.status(404).json({
        message: `Set ${setNumber} not found in database`
      });
    }
    
    res.json({
      message: `Successfully updated price for set ${setNumber}`,
      setId: updatedSet.id,
      setNumber: updatedSet.setNumber,
      currentValue: updatedSet.currentValue,
      retailPrice: updatedSet.retailPrice
    });
  } catch (error) {
    console.error(`Error updating price for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error updating price in database',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get authentic pricing data with quality assessment
 * @param req Request with set number
 * @param res Response object
 */
export async function getAuthenticPriceData(req: Request, res: Response) {
  try {
    const setNumber = req.params.setNumber;
    const data = await dataAccuracyService.getAuthenticPriceData(setNumber);
    
    res.json(data);
  } catch (error) {
    console.error(`Error getting authentic price data for set ${req.params.setNumber}:`, error);
    res.status(500).json({
      message: 'Error getting authentic price data',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}