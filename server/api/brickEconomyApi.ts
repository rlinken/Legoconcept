/**
 * Brick Economy API Integration
 * Provides real-time and historical market data for LEGO sets
 */

import axios from 'axios';
import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';

// API Configuration
const API_KEY = process.env.BRICK_ECONOMY_API_KEY;
const BASE_URL = 'https://www.brickeconomy.com/api/';
const CACHE_DIR = path.join(process.cwd(), 'cache', 'brick-economy');
const CACHE_EXPIRATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

// Ensure cache directory exists
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

// Schema for Brick Economy set data
const brickEconomySetSchema = z.object({
  setNumber: z.string(),
  name: z.string(),
  theme: z.string().optional(),
  releaseYear: z.number().optional(),
  pieceCount: z.number().optional(),
  retailPrice: z.number().optional(),
  currentValue: z.number(),
  minMarketPrice: z.number().optional(),
  maxMarketPrice: z.number().optional(),
  valueChangePercent30Days: z.number().optional(),
  valueChangePercent90Days: z.number().optional(),
  valueChangePercent12Months: z.number().optional(),
  isRetired: z.boolean().optional(),
  lastUpdated: z.string().optional(),
  salesVelocity: z.number().optional(),
});

// Type for Brick Economy set data
type BrickEconomySetData = z.infer<typeof brickEconomySetSchema>;

// Cache helper functions
function getCacheFilePath(setNumber: string, endpoint: string): string {
  const sanitizedSetNumber = setNumber.replace(/\//g, '-');
  return path.join(CACHE_DIR, `${sanitizedSetNumber}_${endpoint}.json`);
}

function isCacheExpired(filepath: string): boolean {
  if (!fs.existsSync(filepath)) {
    return true;
  }
  
  const stats = fs.statSync(filepath);
  const ageInMs = Date.now() - stats.mtimeMs;
  return ageInMs > CACHE_EXPIRATION;
}

function saveToCache(filepath: string, data: any): void {
  try {
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Failed to write to cache:', err);
  }
}

function getFromCache(filepath: string): any | null {
  try {
    if (fs.existsSync(filepath) && !isCacheExpired(filepath)) {
      const data = fs.readFileSync(filepath, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Failed to read from cache:', err);
  }
  return null;
}

/**
 * Makes an authenticated request to Brick Economy API with caching
 * @param endpoint API endpoint
 * @param params Query parameters
 * @returns Promise with response data
 */
async function apiRequest<T>(endpoint: string, params: Record<string, any> = {}, cacheKey?: string): Promise<T> {
  // Check cache if cacheKey is provided
  if (cacheKey) {
    const cachePath = getCacheFilePath(cacheKey, endpoint);
    const cachedData = getFromCache(cachePath);
    if (cachedData) {
      console.log(`[brick-economy] Cache hit for ${endpoint} with key ${cacheKey}`);
      return cachedData;
    }
  }

  try {
    const url = `${BASE_URL}${endpoint}`;
    const response = await axios.get(url, {
      params,
      headers: {
        'X-API-Key': API_KEY,
        'Accept': 'application/json'
      }
    });

    // Cache the response if cacheKey is provided
    if (cacheKey) {
      const cachePath = getCacheFilePath(cacheKey, endpoint);
      saveToCache(cachePath, response.data);
    }

    return response.data as T;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(`[brick-economy] API request failed: ${error.message}`);
      if (error.response) {
        console.error(`[brick-economy] Status: ${error.response.status}, Data:`, error.response.data);
      }
    } else {
      console.error(`[brick-economy] Unexpected error:`, error);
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
    // Extract the base set number without suffix
    const baseSetNumber = setNumber.split('-')[0];
    
    // Make API request with caching
    const data = await apiRequest<any>(`sets/${baseSetNumber}`, {}, setNumber);
    
    // Transform API response to our schema
    const transformedData: BrickEconomySetData = {
      setNumber: data.setNumber || setNumber,
      name: data.name || '',
      theme: data.theme || '',
      releaseYear: data.releaseYear || 0,
      pieceCount: data.pieceCount || 0,
      retailPrice: data.retailPrice || 0,
      currentValue: data.currentValue || 0,
      minMarketPrice: data.minMarketPrice || 0,
      maxMarketPrice: data.maxMarketPrice || 0,
      valueChangePercent30Days: data.valueChangePercent30Days || 0,
      valueChangePercent90Days: data.valueChangePercent90Days || 0,
      valueChangePercent12Months: data.valueChangePercent12Months || 0, 
      isRetired: data.isRetired || false,
      lastUpdated: data.lastUpdated || new Date().toISOString(),
      salesVelocity: data.salesVelocity || 0
    };
    
    return transformedData;
  } catch (error) {
    console.error(`[brick-economy] Failed to get market data for set ${setNumber}:`, error);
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
    // Extract the base set number without suffix
    const baseSetNumber = setNumber.split('-')[0];
    
    // Make API request with caching
    const data = await apiRequest<any>(`sets/${baseSetNumber}/pricehistory`, {}, `${setNumber}_history`);
    
    return data;
  } catch (error) {
    console.error(`[brick-economy] Failed to get price history for set ${setNumber}:`, error);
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
  data?: any;
}> {
  try {
    // Try to get data for a popular set as a connectivity test
    const testSetNumber = '75192';
    const data = await apiRequest<any>(`sets/${testSetNumber}`, {}, 'connection_test');
    
    return {
      success: true,
      message: 'Successfully connected to Brick Economy API',
      data
    };
  } catch (error) {
    let message = 'Failed to connect to Brick Economy API';
    
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 401) {
        message = 'Authentication failed. Please check your API key.';
      } else if (error.response?.status === 429) {
        message = 'Rate limit exceeded. Please try again later.';
      }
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
    // Make API request without caching for searches
    const data = await apiRequest<any[]>('sets/search', { q: query, limit });
    
    // Transform and validate each result
    const transformedData = data.map(item => ({
      setNumber: item.setNumber || '',
      name: item.name || '',
      theme: item.theme || '',
      releaseYear: item.releaseYear || 0,
      pieceCount: item.pieceCount || 0,
      retailPrice: item.retailPrice || 0,
      currentValue: item.currentValue || 0,
      minMarketPrice: item.minMarketPrice || 0,
      maxMarketPrice: item.maxMarketPrice || 0,
      valueChangePercent30Days: item.valueChangePercent30Days || 0,
      valueChangePercent90Days: item.valueChangePercent90Days || 0,
      valueChangePercent12Months: item.valueChangePercent12Months || 0,
      isRetired: item.isRetired || false,
      lastUpdated: item.lastUpdated || new Date().toISOString(),
      salesVelocity: item.salesVelocity || 0
    }));
    
    return transformedData;
  } catch (error) {
    console.error(`[brick-economy] Failed to search for sets with query ${query}:`, error);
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
    // Extract the base set number without suffix
    const baseSetNumber = setNumber.split('-')[0];
    
    // Make API request with caching
    const data = await apiRequest<any>(`sets/${baseSetNumber}/investment`, {}, `${setNumber}_investment`);
    
    return data;
  } catch (error) {
    console.error(`[brick-economy] Failed to get investment metrics for set ${setNumber}:`, error);
    return null;
  }
}