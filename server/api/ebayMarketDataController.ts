import { Request, Response } from 'express';
import * as ebayApi from './ebayApi';

/**
 * Test connection to eBay API
 * @param req Request object
 * @param res Response object
 */
export async function testEbayConnection(req: Request, res: Response) {
  try {
    const result = await ebayApi.testEbayConnection();
    res.json(result);
  } catch (error) {
    console.error('Error testing eBay connection:', error);
    res.status(500).json({ 
      error: 'Failed to test eBay API connection',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Search for items on eBay
 * @param req Request with search query
 * @param res Response object
 */
export async function searchEbayItems(req: Request, res: Response) {
  try {
    const { query, limit, offset } = req.query;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Search query is required' });
    }
    
    const parsedLimit = limit ? parseInt(limit as string) : 10;
    const parsedOffset = offset ? parseInt(offset as string) : 0;
    
    const results = await ebayApi.searchEbayItems(
      query, 
      parsedLimit, 
      parsedOffset
    );
    
    res.json(results);
  } catch (error) {
    console.error('Error searching eBay items:', error);
    res.status(500).json({ 
      error: 'Failed to search eBay items',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get current market prices for a LEGO set from eBay
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetPrices(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    const priceData = await ebayApi.getEbayPriceData(setNumber);
    res.json(priceData);
  } catch (error) {
    console.error('Error getting set prices from eBay:', error);
    res.status(500).json({ 
      error: 'Failed to get eBay price data',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get historical sales data for a LEGO set from eBay
 * @param req Request with set number
 * @param res Response object
 */
export async function getHistoricalSalesData(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    const salesData = await ebayApi.getHistoricalSalesData(setNumber);
    res.json(salesData);
  } catch (error) {
    console.error('Error getting historical sales data from eBay:', error);
    res.status(500).json({ 
      error: 'Failed to get eBay historical sales data',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get combined market data for a LEGO set (current prices and sales history)
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetMarketData(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    // Get both price data and sales history in parallel
    const [priceData, salesData] = await Promise.all([
      ebayApi.getEbayPriceData(setNumber),
      ebayApi.getHistoricalSalesData(setNumber)
    ]);
    
    // Determine the data source
    const isUsingCachedData = salesData.isFromCache || false;
    const dataTimestamp = salesData.cacheTimestamp || new Date().toISOString();
    const isGeneratedData = (salesData as any).isGenerated || false;
    
    // Combine the data with source information
    const marketData = {
      currentMarket: priceData,
      salesHistory: {
        completedSales: salesData.completedSales,
        averageSalePrice: salesData.averageSalePrice,
        salesVolume: salesData.salesVolume
      },
      dataSource: {
        isLiveData: !isUsingCachedData && !isGeneratedData,
        isCachedData: isUsingCachedData,
        isGeneratedData: isGeneratedData,
        timestamp: dataTimestamp
      },
      lastUpdated: new Date().toISOString()
    };
    
    res.json(marketData);
  } catch (error) {
    console.error('Error getting market data from eBay:', error);
    res.status(500).json({ 
      error: 'Failed to get eBay market data',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}