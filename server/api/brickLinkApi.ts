/**
 * BrickLink API Integration
 * Provides real pricing data for LEGO sets from BrickLink marketplace
 */

import axios from 'axios';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import OAuth from 'oauth-1.0a';

// Constants
const API_BASE_URL = 'https://api.bricklink.com/api/store/v1';
const CACHE_DIR = path.join(process.cwd(), 'cache', 'bricklink');
const CACHE_EXPIRATION_HOURS = 12; // Cache data for 12 hours

// Authentication credentials
const CONSUMER_KEY = process.env.BRICKLINK_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.BRICKLINK_CONSUMER_SECRET;
const TOKEN_VALUE = process.env.BRICKLINK_TOKEN_VALUE;
const TOKEN_SECRET = process.env.BRICKLINK_TOKEN_SECRET;

// Schemas for BrickLink API responses
const brickLinkPriceGuideSchema = z.object({
  item: z.object({
    no: z.string(),
    type: z.string(),
  }),
  new_or_used: z.string(),
  currency_code: z.string(),
  min_price: z.number().nullable().optional(),
  max_price: z.number().nullable().optional(),
  avg_price: z.number().nullable().optional(),
  qty_avg_price: z.number().nullable().optional(),
  unit_quantity: z.number(),
  total_quantity: z.number(),
  price_detail: z.array(z.object({
    quantity: z.number(),
    unit_price: z.number(),
    shipping_available: z.boolean().optional(),
  })).optional(),
});

const brickLinkItemSchema = z.object({
  no: z.string(),
  name: z.string(),
  type: z.string(),
  category_id: z.number(),
  alternate_no: z.string().optional(),
  year_released: z.number().optional(),
  image_url: z.string().optional(),
  thumbnail_url: z.string().optional(),
  weight: z.number().optional(),
  dim_x: z.number().optional(),
  dim_y: z.number().optional(),
  dim_z: z.number().optional(),
  is_obsolete: z.boolean().optional(),
  description: z.string().optional(),
});

// Types based on schemas
type BrickLinkPriceGuide = z.infer<typeof brickLinkPriceGuideSchema>;
type BrickLinkItem = z.infer<typeof brickLinkItemSchema>;

// Export a more user-friendly type for our application
export interface BrickLinkPriceData {
  setNumber: string;
  newAvg: number;
  usedAvg: number;
  newMin: number;
  newMax: number;
  usedMin: number;
  usedMax: number;
  newQty: number;
  usedQty: number;
  currencyCode: string;
  lastUpdated: string;
}

export interface BrickLinkSetData {
  setNumber: string;
  name: string;
  year: number | null;
  imageUrl: string | null;
  categoryId: number;
}

// Initialize OAuth 1.0a
const oauth = new OAuth({
  consumer: {
    key: CONSUMER_KEY || '',
    secret: CONSUMER_SECRET || '',
  },
  signature_method: 'HMAC-SHA1',
  hash_function(baseString, key) {
    return crypto
      .createHmac('sha1', key)
      .update(baseString)
      .digest('base64');
  },
});

// Cache helper functions
function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function getCacheFilePath(cacheKey: string, endpoint: string) {
  ensureCacheDir();
  
  // Sanitize the endpoint to create a valid filename
  const sanitizedEndpoint = endpoint.replace(/[/?&=:]/g, '_');
  
  return path.join(CACHE_DIR, `${cacheKey}${sanitizedEndpoint}.json`);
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
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
    console.log(`Cached BrickLink data saved to ${filepath}`);
  } catch (err) {
    console.error('Error saving to BrickLink cache:', err);
  }
}

function getFromCache(filepath: string): any | null {
  try {
    if (!fs.existsSync(filepath)) {
      return null;
    }
    
    if (isCacheExpired(filepath)) {
      console.log(`BrickLink cache expired at ${filepath}`);
      return null;
    }
    
    const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
    console.log(`Using cached BrickLink data from ${filepath}`);
    return data;
  } catch (err) {
    console.error(`Error reading from BrickLink cache ${filepath}:`, err);
    return null;
  }
}

/**
 * Make an authenticated request to the BrickLink API
 */
async function apiRequest<T>(endpoint: string, params: Record<string, any> = {}, method = 'GET', cacheKey?: string): Promise<T> {
  // Check if credentials are available
  if (!CONSUMER_KEY || !CONSUMER_SECRET || !TOKEN_VALUE || !TOKEN_SECRET) {
    throw new Error('BrickLink API credentials are not configured');
  }
  
  // Check cache if cacheKey is provided
  if (method === 'GET' && cacheKey) {
    const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
    const cachedData = getFromCache(cacheFilePath);
    if (cachedData) {
      return cachedData as T;
    }
  }

  const url = `${API_BASE_URL}${endpoint}`;
  
  // For OAuth 1.0a, we need to include the params in the signature
  const requestData = {
    url,
    method,
    data: method === 'POST' ? params : {},
    query: method === 'GET' ? params : {}
  };

  // Get authorization header
  const authorization = oauth.authorize(requestData, {
    key: TOKEN_VALUE || '',
    secret: TOKEN_SECRET || '',
  });

  // Convert authorization to headers
  const headers = oauth.toHeader(authorization);

  try {
    console.log(`Making BrickLink API request: ${method} ${endpoint}`);
    
    const response = await axios({
      url,
      method,
      params: method === 'GET' ? params : undefined,
      data: method === 'POST' ? params : undefined,
      headers: {
        ...headers,
        'Accept': 'application/json',
      },
      timeout: 10000, // 10 second timeout
    });
    
    // Check for successful response
    if (response.data && response.data.meta && response.data.meta.code === 200) {
      const responseData = response.data.data;
      
      // Cache GET requests
      if (method === 'GET' && cacheKey) {
        const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
        saveToCache(cacheFilePath, responseData);
      }
      
      return responseData as T;
    } else {
      console.error('BrickLink API error response:', response.data);
      throw new Error(`BrickLink API error: ${response.data?.meta?.message || 'Unknown error'}`);
    }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('BrickLink API request failed:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message
      });
      
      throw new Error(`BrickLink API request failed: ${error.message}`);
    }
    
    console.error('Unknown error in BrickLink API request:', error);
    throw error;
  }
}

/**
 * Get price guide for a set (new and used)
 */
export async function getPriceGuide(setNumber: string): Promise<BrickLinkPriceData> {
  try {
    // Normalize set number format (removing variants like -1)
    const normalizedSetNumber = setNumber.split('-')[0];
    
    // Get price guide for new sets
    const newPriceGuide = await apiRequest<BrickLinkPriceGuide>(
      `/items/SET/${normalizedSetNumber}/price`,
      { guide_type: 'sold', new_or_used: 'N' },
      'GET',
      `${normalizedSetNumber}_price_new`
    );
    
    // Get price guide for used sets
    const usedPriceGuide = await apiRequest<BrickLinkPriceGuide>(
      `/items/SET/${normalizedSetNumber}/price`,
      { guide_type: 'sold', new_or_used: 'U' },
      'GET',
      `${normalizedSetNumber}_price_used`
    );
    
    // Format the response in our standard format
    return {
      setNumber: normalizedSetNumber,
      newAvg: newPriceGuide?.avg_price || 0,
      usedAvg: usedPriceGuide?.avg_price || 0,
      newMin: newPriceGuide?.min_price || 0,
      newMax: newPriceGuide?.max_price || 0,
      usedMin: usedPriceGuide?.min_price || 0,
      usedMax: usedPriceGuide?.max_price || 0,
      newQty: newPriceGuide?.total_quantity || 0,
      usedQty: usedPriceGuide?.total_quantity || 0,
      currencyCode: newPriceGuide?.currency_code || 'USD',
      lastUpdated: new Date().toISOString()
    };
  } catch (error) {
    console.error(`Error getting BrickLink price guide for set ${setNumber}:`, error);
    
    // Return default values on error
    return {
      setNumber,
      newAvg: 0,
      usedAvg: 0,
      newMin: 0,
      newMax: 0,
      usedMin: 0,
      usedMax: 0,
      newQty: 0,
      usedQty: 0,
      currencyCode: 'USD',
      lastUpdated: new Date().toISOString()
    };
  }
}

/**
 * Get set details from BrickLink
 */
export async function getSetDetails(setNumber: string): Promise<BrickLinkSetData | null> {
  try {
    // Normalize set number format (removing variants like -1)
    const normalizedSetNumber = setNumber.split('-')[0];
    
    // Get set details
    const itemDetails = await apiRequest<BrickLinkItem>(
      `/items/SET/${normalizedSetNumber}`,
      {},
      'GET',
      `${normalizedSetNumber}_details`
    );
    
    if (!itemDetails) {
      return null;
    }
    
    // Format the response in our standard format
    return {
      setNumber: normalizedSetNumber,
      name: itemDetails.name,
      year: itemDetails.year_released || null,
      imageUrl: itemDetails.image_url || null,
      categoryId: itemDetails.category_id
    };
  } catch (error) {
    console.error(`Error getting BrickLink set details for set ${setNumber}:`, error);
    return null;
  }
}

/**
 * Get current inventory for a set (available for sale)
 */
export async function getCurrentInventory(setNumber: string): Promise<{ quantity: number, minPrice: number, maxPrice: number }> {
  try {
    // Normalize set number format (removing variants like -1)
    const normalizedSetNumber = setNumber.split('-')[0];
    
    // Get current inventory
    const inventory = await apiRequest<{
      price_detail?: Array<{ unit_price: number }>;
      total_quantity?: number;
    }>(
      `/items/SET/${normalizedSetNumber}/price`,
      { guide_type: 'stock', new_or_used: 'N' },
      'GET',
      `${normalizedSetNumber}_inventory`
    );
    
    if (!inventory || !Array.isArray(inventory.price_detail)) {
      return { quantity: 0, minPrice: 0, maxPrice: 0 };
    }
    
    // Calculate min and max prices
    const prices = inventory.price_detail.map((item: { unit_price: number }) => item.unit_price);
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
    
    return {
      quantity: inventory.total_quantity || 0,
      minPrice,
      maxPrice
    };
  } catch (error) {
    console.error(`Error getting BrickLink inventory for set ${setNumber}:`, error);
    return { quantity: 0, minPrice: 0, maxPrice: 0 };
  }
}

/**
 * Search for sets on BrickLink
 */
export async function searchSets(query: string, limit: number = 20): Promise<BrickLinkSetData[]> {
  try {
    if (!query) {
      return [];
    }
    
    // Use the catalog items search endpoint
    const results = await apiRequest<Array<{
      no: string;
      name: string;
      year_released?: number;
      image_url?: string;
      category_id: number;
    }>>(
      '/items',
      { 
        type: 'SET', 
        q: query,
        max_results: limit 
      },
      'GET',
      `search_${query.toLowerCase().replace(/\s+/g, '_')}`
    );
    
    if (!results || !Array.isArray(results)) {
      return [];
    }
    
    // Transform to our standard format
    return results.map(item => ({
      setNumber: item.no,
      name: item.name,
      year: item.year_released || null,
      imageUrl: item.image_url || null,
      categoryId: item.category_id
    }));
  } catch (error) {
    console.error(`Error searching BrickLink for "${query}":`, error);
    return [];
  }
}

/**
 * Test the BrickLink API connection
 */
export async function testBrickLinkConnection(): Promise<{
  connected: boolean,
  message: string,
  data?: any
}> {
  try {
    if (!CONSUMER_KEY || !CONSUMER_SECRET || !TOKEN_VALUE || !TOKEN_SECRET) {
      return {
        connected: false,
        message: 'BrickLink API credentials are not configured'
      };
    }
    
    // Use a popular set for testing - UCS Millennium Falcon
    const testSetNumber = '75192';
    
    // Test with a simple request to get set details
    const setDetails = await apiRequest<BrickLinkItem>(
      `/items/SET/${testSetNumber}`,
      {},
      'GET',
      `test_connection`
    );
    
    if (setDetails) {
      return {
        connected: true,
        message: 'Successfully connected to BrickLink API',
        data: {
          setNumber: testSetNumber,
          name: setDetails.name,
          year: setDetails.year_released
        }
      };
    } else {
      return {
        connected: false,
        message: 'Connected to BrickLink API but received no data'
      };
    }
  } catch (error) {
    let message = 'Failed to connect to BrickLink API';
    
    if (error instanceof Error) {
      message += `: ${error.message}`;
    }
    
    return {
      connected: false,
      message
    };
  }
}