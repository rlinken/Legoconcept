/**
 * Brick Economy API Integration
 * Provides real-time and historical market data for LEGO sets
 */

import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

// Constants
const API_BASE_URL = 'https://api.brickeconomy.com/v1'; // Updated to correct domain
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
    const response = await axios.get(`${API_BASE_URL}${endpoint}`, {
      params,
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Accept': 'application/json'
      }
    });
    
    // Cache the response if cacheKey is provided
    if (cacheKey) {
      const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
      saveToCache(cacheFilePath, response.data);
    }
    
    return response.data as T;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(`Brick Economy API error (${endpoint}):`, error.response?.status, error.response?.data);
      
      // Check if it's a rate limit error
      if (error.response?.status === 429) {
        throw new Error('Brick Economy API rate limit exceeded. Please try again later.');
      }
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
    // Normalize set number format (strip variant if present)
    const baseSetNumber = setNumber.split('-')[0];
    
    // Try to get data from the API
    const data = await apiRequest<any>(
      `/sets/${baseSetNumber}`,
      { include: 'marketData,details' },
      baseSetNumber
    );
    
    if (!data || !data.marketData) {
      return null;
    }
    
    // Transform the API response to our schema
    const transformedData: BrickEconomySetData = {
      setNumber: data.number || baseSetNumber,
      name: data.name || `Set ${baseSetNumber}`,
      currentValue: Number(data.marketData.currentValue) || 0,
      retailPrice: data.details?.retailPrice ? Number(data.details.retailPrice) : null,
      minMarketPrice: data.marketData.minPrice ? Number(data.marketData.minPrice) : null,
      maxMarketPrice: data.marketData.maxPrice ? Number(data.marketData.maxPrice) : null,
      lastUpdated: data.marketData.lastUpdated || new Date().toISOString(),
      salesVelocity: data.marketData.salesVelocity ? Number(data.marketData.salesVelocity) : null,
      isRetired: !!data.details?.retired,
      releaseYear: data.details?.year ? Number(data.details.year) : null,
      valueChangePercent30Days: data.marketData.valueChange30Days ? Number(data.marketData.valueChange30Days) : null,
      valueChangePercent90Days: data.marketData.valueChange90Days ? Number(data.marketData.valueChange90Days) : null,
      retailValue: data.details?.retailPrice ? Number(data.details.retailPrice) : null,
      partCount: data.details?.pieces ? Number(data.details.pieces) : null,
      theme: data.details?.theme || null
    };
    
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
    const data = await apiRequest<any>(
      `/sets/${baseSetNumber}/priceHistory`,
      { period: '1year' },
      `${baseSetNumber}_history`
    );
    
    if (!data || !Array.isArray(data)) {
      return null;
    }
    
    // Transform to a standardized format
    return data.map((point: any) => ({
      date: point.date,
      price: Number(point.value) || 0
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
    
    const data = await apiRequest<any>(
      '/sets/search',
      { query, limit }
    );
    
    if (!data || !Array.isArray(data.results)) {
      return [];
    }
    
    // Transform results to our schema
    return data.results
      .slice(0, limit)
      .map(item => ({
        setNumber: item.number,
        name: item.name,
        currentValue: Number(item.marketValue) || 0,
        retailPrice: item.retailPrice ? Number(item.retailPrice) : null,
        lastUpdated: new Date().toISOString(),
        releaseYear: item.year ? Number(item.year) : null,
        theme: item.theme || null
      }))
      .filter(item => item.setNumber && item.name); // Filter out incomplete items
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
    const data = await apiRequest<any>(
      `/sets/${baseSetNumber}/investment`,
      {},
      `${baseSetNumber}_investment`
    );
    
    if (!data) {
      return null;
    }
    
    return {
      estimatedROI: data.estimatedROI || 0,
      salesRank: data.salesRank || 0,
      demandIndex: data.demandIndex || 0,
      retirementRisk: data.retirementRisk || 0,
      investmentRating: data.investmentRating || 'Unknown',
      priceVolatility: data.priceVolatility || 0,
      recommendedAction: data.recommendedAction || 'hold',
      similarSetsPerformance: Array.isArray(data.similarSets) ? data.similarSets : []
    };
  } catch (error) {
    console.error(`Error fetching investment metrics for set ${setNumber}:`, error);
    return null;
  }
}