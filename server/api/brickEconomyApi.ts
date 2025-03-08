/**
 * Brick Economy API Integration
 * Provides real-time and historical market data for LEGO sets
 */

import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

// Constants
const API_BASE_URL = 'https://www.brickeconomy.com/api/v1'; // Updated to correct domain and path
const API_KEY = process.env.BRICK_ECONOMY_API_KEY;
const CACHE_DIR = path.join(process.cwd(), 'cache', 'brick-economy');
const CACHE_EXPIRATION_HOURS = 24; // Cache data for 24 hours

// Schema for validating Brick Economy API responses
const brickEconomySetSchema = z.object({
  setNumber: z.string(),
  name: z.string(),
  currentValue: z.number(),
  retailPrice: z.number().optional().nullable(),
  minMarketPrice: z.number().optional().nullable(),
  maxMarketPrice: z.number().optional().nullable(),
  lastUpdated: z.string().optional(),
  salesVelocity: z.number().optional().nullable(),
  isRetired: z.boolean().optional(),
  releaseYear: z.number().optional(),
  valueChangePercent30Days: z.number().optional().nullable(),
  valueChangePercent90Days: z.number().optional().nullable(),
  retailValue: z.number().optional().nullable(),
  partCount: z.number().optional().nullable(),
  theme: z.string().optional().nullable()
});

type BrickEconomySetData = z.infer<typeof brickEconomySetSchema>;

// Helper functions for caching
function getCacheFilePath(setNumber: string, endpoint: string): string {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
  return path.join(CACHE_DIR, `${setNumber}_${endpoint}.json`);
}

function isCacheExpired(filepath: string): boolean {
  try {
    if (!fs.existsSync(filepath)) return true;
    
    const stats = fs.statSync(filepath);
    const fileAge = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60); // Age in hours
    return fileAge > CACHE_EXPIRATION_HOURS;
  } catch (err) {
    console.error('Error checking cache expiration:', err);
    return true;
  }
}

function saveToCache(filepath: string, data: any): void {
  try {
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Error saving to cache:', err);
  }
}

function getFromCache(filepath: string): any | null {
  try {
    if (!fs.existsSync(filepath) || isCacheExpired(filepath)) {
      return null;
    }
    
    const data = fs.readFileSync(filepath, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading from cache:', err);
    return null;
  }
}

/**
 * Makes an authenticated request to Brick Economy API with caching
 * @param endpoint API endpoint
 * @param params Query parameters
 * @returns Promise with response data
 */
async function apiRequest<T>(endpoint: string, params: Record<string, any> = {}, cacheKey?: string): Promise<T> {
  if (!API_KEY) {
    throw new Error('Brick Economy API key is not configured');
  }
  
  // Check cache if cacheKey is provided
  if (cacheKey) {
    const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
    const cachedData = getFromCache(cacheFilePath);
    if (cachedData) {
      return cachedData as T;
    }
  }
  
  try {
    console.log(`Making Brick Economy API request to ${endpoint} with params:`, params);
    
    const response = await axios.get(`${API_BASE_URL}${endpoint}`, {
      params,
      headers: {
        'x-apikey': API_KEY, // Using x-apikey header format as specified in the docs
        'Accept': 'application/json'
      },
      // Add longer timeout for API calls
      timeout: 10000
    });
    
    console.log(`Brick Economy API response for ${endpoint}:`, {
      status: response.status,
      hasData: !!response.data,
      dataSize: JSON.stringify(response.data).length
    });
    
    // Cache the response if cacheKey is provided
    if (cacheKey) {
      const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
      saveToCache(cacheFilePath, response.data);
    }
    
    return response.data as T;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(`Brick Economy API error (${endpoint}):`, {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message
      });
      
      // Check if it's a rate limit error
      if (error.response?.status === 429) {
        throw new Error('Brick Economy API rate limit exceeded. Please try again later.');
      }
      
      // Add specific error for authentication issues
      if (error.response?.status === 401 || error.response?.status === 403) {
        throw new Error('Brick Economy API authentication failed. Please check your API key.');
      }
    } else {
      console.error(`Brick Economy API unknown error (${endpoint}):`, error);
    }
    
    throw error;
  }
}

/**
 * Get current market value for a LEGO set
 * @param setNumber LEGO set number (e.g. "75192-1")
 * @returns Current market data for the set
 */
export async function getSetMarketData(setNumber: string): Promise<BrickEconomySetData | null> {
  try {
    console.log(`Fetching Brick Economy market data for set ${setNumber}`);
    
    // Normalize set number format (strip variant if present)
    const baseSetNumber = setNumber.split('-')[0];
    console.log(`Using normalized set number: ${baseSetNumber}`);
    
    // Check cache first
    const cacheFilePath = getCacheFilePath(baseSetNumber, `/sets/${baseSetNumber}`);
    const cachedData = getFromCache(cacheFilePath);
    
    if (cachedData) {
      console.log(`Using cached Brick Economy data for set ${baseSetNumber}`);
      
      // Log cached data summary
      console.log('Cached data summary:', {
        hasMarketData: !!cachedData.marketData,
        hasDetails: !!cachedData.details,
        setNumber: cachedData.number,
        name: cachedData.name,
        currentValue: cachedData.marketData?.currentValue
      });
      
      // Process this cached data
      if (cachedData && cachedData.marketData) {
        const transformedData: BrickEconomySetData = {
          setNumber: cachedData.number || baseSetNumber,
          name: cachedData.name || `Set ${baseSetNumber}`,
          currentValue: Number(cachedData.marketData.currentValue) || 0,
          retailPrice: cachedData.details?.retailPrice ? Number(cachedData.details.retailPrice) : null,
          minMarketPrice: cachedData.marketData.minPrice ? Number(cachedData.marketData.minPrice) : null,
          maxMarketPrice: cachedData.marketData.maxPrice ? Number(cachedData.marketData.maxPrice) : null,
          lastUpdated: cachedData.marketData.lastUpdated || new Date().toISOString(),
          salesVelocity: cachedData.marketData.salesVelocity ? Number(cachedData.marketData.salesVelocity) : null,
          isRetired: !!cachedData.details?.retired,
          releaseYear: cachedData.details?.year ? Number(cachedData.details.year) : null,
          valueChangePercent30Days: cachedData.marketData.valueChange30Days ? Number(cachedData.marketData.valueChange30Days) : null,
          valueChangePercent90Days: cachedData.marketData.valueChange90Days ? Number(cachedData.marketData.valueChange90Days) : null,
          retailValue: cachedData.details?.retailPrice ? Number(cachedData.details.retailPrice) : null,
          partCount: cachedData.details?.pieces ? Number(cachedData.details.pieces) : null,
          theme: cachedData.details?.theme || null
        };
        
        console.log(`Returning cached Brick Economy data for set ${baseSetNumber}:`, transformedData);
        
        return brickEconomySetSchema.parse(transformedData);
      }
    }
    
    // Try to get fresh data from the API
    const response = await apiRequest<any>(
      `/set/${baseSetNumber}`,
      {},
      baseSetNumber
    );
    
    console.log(`Received API response for set ${baseSetNumber}:`, {
      hasData: !!response,
      hasResponseData: response && !!response.data
    });
    
    if (!response || !response.data) {
      console.log(`No valid data found for set ${baseSetNumber}`);
      return null;
    }
    
    const apiData = response.data;
    
    // Transform the API response to our schema based on the new structure
    const transformedData: BrickEconomySetData = {
      setNumber: apiData.set_number || baseSetNumber,
      name: apiData.name || `Set ${baseSetNumber}`,
      currentValue: Number(apiData.current_value_new) || 0,
      retailPrice: apiData.retail_price_us ? Number(apiData.retail_price_us) : undefined,
      minMarketPrice: undefined, // Not provided in this API response
      maxMarketPrice: undefined, // Not provided in this API response
      lastUpdated: new Date().toISOString(), // Not provided in API, use current date
      salesVelocity: undefined, // Not provided in this API response
      isRetired: apiData.released_date ? new Date(apiData.released_date).getFullYear() < new Date().getFullYear() - 2 : false,
      releaseYear: apiData.year ? Number(apiData.year) : undefined,
      valueChangePercent30Days: undefined, // Not provided in this API response
      valueChangePercent90Days: undefined, // Not provided in this API response
      retailValue: apiData.retail_price_us ? Number(apiData.retail_price_us) : undefined,
      partCount: apiData.pieces_count ? Number(apiData.pieces_count) : undefined,
      theme: apiData.theme || null
    };
    
    console.log(`Transformed Brick Economy data for set ${baseSetNumber}:`, transformedData);
    
    return brickEconomySetSchema.parse(transformedData);
  } catch (error) {
    console.error(`Error fetching market data for set ${setNumber}:`, error);
    return null;
  }
}

/**
 * Get historical price data for a LEGO set
 * @param setNumber LEGO set number (e.g. "75192-1")
 * @returns Historical price data for the set
 */
export async function getSetPriceHistory(setNumber: string): Promise<any | null> {
  try {
    // Normalize set number format
    const baseSetNumber = setNumber.split('-')[0];
    
    // Get price history from API
    const response = await apiRequest<any>(
      `/set/${baseSetNumber}/price-history`,
      { period: '1year' },
      `${baseSetNumber}_history`
    );
    
    if (!response || !response.data || !Array.isArray(response.data)) {
      return null;
    }
    
    // Transform to a standardized format
    return response.data.map((point: any) => ({
      date: point.date,
      price: Number(point.price) || 0
    }));
  } catch (error) {
    console.error(`Error fetching price history for set ${setNumber}:`, error);
    return null;
  }
}

/**
 * Test the connection to Brick Economy API
 * @returns Object with connection status and sample data if available
 */
export async function testBrickEconomyConnection(): Promise<{
  success: boolean;
  message: string;
  sampleData?: any;
}> {
  if (!API_KEY) {
    return {
      success: false,
      message: 'Brick Economy API key is not configured'
    };
  }
  
  try {
    // Use a popular set for testing
    const testSetNumber = '75192'; // UCS Millennium Falcon
    const data = await getSetMarketData(testSetNumber);
    
    if (data) {
      return {
        success: true,
        message: 'Successfully connected to Brick Economy API',
        sampleData: {
          setNumber: data.setNumber,
          name: data.name,
          currentValue: data.currentValue
        }
      };
    } else {
      return {
        success: false,
        message: 'Connected to API but received no data'
      };
    }
  } catch (error) {
    let message = 'Failed to connect to Brick Economy API';
    
    if (error instanceof Error) {
      message += `: ${error.message}`;
    }
    
    return {
      success: false,
      message
    };
  }
}

/**
 * Search for sets on Brick Economy
 * @param query Search query
 * @param limit Maximum number of results to return
 * @returns Array of matching sets
 */
export async function searchSets(query: string, limit: number = 20): Promise<BrickEconomySetData[]> {
  try {
    if (!query) {
      return [];
    }
    
    const response = await apiRequest<any>(
      '/search/sets',
      { query, limit }
    );
    
    if (!response || !response.data || !Array.isArray(response.data)) {
      return [];
    }
    
    // Transform results to our schema
    return response.data
      .slice(0, limit)
      .map((item: any) => ({
        setNumber: item.set_number,
        name: item.name,
        currentValue: Number(item.current_value_new) || 0,
        retailPrice: item.retail_price_us ? Number(item.retail_price_us) : undefined,
        lastUpdated: new Date().toISOString(),
        releaseYear: item.year ? Number(item.year) : undefined,
        theme: item.theme || null
      }))
      .filter((item: any) => item.setNumber && item.name); // Filter out incomplete items
  } catch (error) {
    console.error('Error searching sets on Brick Economy:', error);
    return [];
  }
}

/**
 * Get investment metrics for a LEGO set
 * @param setNumber LEGO set number
 * @returns Investment metrics for the set
 */
export async function getInvestmentMetrics(setNumber: string): Promise<any | null> {
  try {
    // Normalize set number format
    const baseSetNumber = setNumber.split('-')[0];
    
    // This endpoint would be replaced with the actual investment metrics endpoint
    // when it becomes available in the Brick Economy API
    const response = await apiRequest<any>(
      `/set/${baseSetNumber}/investment`,
      {},
      `${baseSetNumber}_investment`
    );
    
    if (!response || !response.data) {
      return null;
    }
    
    const data = response.data;
    
    // Calculate ROI based on current value vs retail price
    const currentValue = data.current_value_new || 0;
    const retailPrice = data.retail_price_us || 0;
    const estimatedROI = retailPrice > 0 ? ((currentValue - retailPrice) / retailPrice) * 100 : 0;
    
    // Use forecast values to determine recommended action
    const twoYearForecast = data.forecast_value_new_2_years || currentValue;
    const fiveYearForecast = data.forecast_value_new_5_years || currentValue;
    const shortTermGrowth = retailPrice > 0 ? ((twoYearForecast - currentValue) / currentValue) * 100 : 0;
    const longTermGrowth = retailPrice > 0 ? ((fiveYearForecast - currentValue) / currentValue) * 100 : 0;
    
    let recommendedAction = 'hold';
    if (longTermGrowth > 20) {
      recommendedAction = 'buy';
    } else if (longTermGrowth < 5) {
      recommendedAction = 'sell';
    }
    
    return {
      estimatedROI: estimatedROI || 0,
      salesRank: 0, // Not provided in API
      demandIndex: 0, // Not provided in API
      retirementRisk: 0, // Not provided in API
      investmentRating: longTermGrowth > 15 ? 'Excellent' : longTermGrowth > 10 ? 'Good' : longTermGrowth > 5 ? 'Fair' : 'Poor',
      priceVolatility: 0, // Not provided in API
      recommendedAction,
      twoYearForecast,
      fiveYearForecast,
      shortTermGrowth,
      longTermGrowth,
      similarSetsPerformance: [] // Not provided in API
    };
  } catch (error) {
    console.error(`Error fetching investment metrics for set ${setNumber}:`, error);
    return null;
  }
}