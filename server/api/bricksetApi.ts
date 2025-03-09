/**
 * Brickset API Integration
 * Provides metadata about LEGO sets including release dates, retirement dates, retail prices
 * API Documentation: https://brickset.com/article/52666/brickset-web-services
 */
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { InsertLegoSet } from '../../shared/schema';

// Brickset API key from environment variables
const BRICKSET_API_KEY = process.env.BRICKSET_API_KEY;
const BASE_URL = 'https://brickset.com/api/v3.asmx';
const CACHE_DIR = path.join(process.cwd(), 'cache', 'brickset');
const CACHE_EXPIRATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

// Brickset API requires authentication for most endpoints
// For testing purposes, we'll use limited unauthenticated access
// In production, users would need to login to get a userHash
const USER_HASH = ''; // Empty for public access, limited functionality

// Zod schema for validating Brickset API responses
const bricksetSetSchema = z.object({
  setID: z.number(),
  number: z.string(),
  numberVariant: z.number().optional(),
  name: z.string(),
  year: z.number().nullable(),
  theme: z.string(),
  themeGroup: z.string().optional(),
  subtheme: z.string().optional().nullable(),
  category: z.string().optional(),
  released: z.boolean(),
  pieces: z.number().nullable(),
  minifigs: z.number().nullable(),
  bricksetURL: z.string(),
  rating: z.number().nullable(),
  reviewCount: z.number().nullable(),
  packagingType: z.string().optional().nullable(),
  availability: z.string().optional().nullable(),
  ageRange: z.object({
    min: z.number().nullable(),
    max: z.number().nullable()
  }).optional(),
  dimensions: z.object({
    height: z.number().nullable(),
    width: z.number().nullable(),
    depth: z.number().nullable()
  }).optional(),
  barcode: z.object({
    EAN: z.string().nullable(),
    UPC: z.string().nullable()
  }).optional(),
  LEGOCom: z.object({
    US: z.object({
      retailPrice: z.number().nullable(),
      dateFirstAvailable: z.string().nullable(),
      dateLastAvailable: z.string().nullable()
    }).optional(),
    UK: z.object({
      retailPrice: z.number().nullable(),
      dateFirstAvailable: z.string().nullable(),
      dateLastAvailable: z.string().nullable()
    }).optional(),
    CA: z.object({
      retailPrice: z.number().nullable(),
      dateFirstAvailable: z.string().nullable(),
      dateLastAvailable: z.string().nullable()
    }).optional(),
    DE: z.object({
      retailPrice: z.number().nullable(),
      dateFirstAvailable: z.string().nullable(),
      dateLastAvailable: z.string().nullable()
    }).optional()
  }).optional(),
  image: z.object({
    thumbnailURL: z.string().nullable(),
    imageURL: z.string().nullable()
  }).optional()
});

type BricksetSet = z.infer<typeof bricksetSetSchema>;
type BricksetResponse<T> = {
  status: string;
  message?: string;
  matches?: number;
  sets?: T[];
};

/**
 * Ensures the cache directory exists
 */
function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

/**
 * Gets the cache file path for a specific key
 */
function getCacheFilePath(cacheKey: string): string {
  ensureCacheDir();
  return path.join(CACHE_DIR, `${cacheKey.replace(/[^a-z0-9]/gi, '_')}.json`);
}

/**
 * Checks if a cache file is expired
 */
function isCacheExpired(filepath: string): boolean {
  if (!fs.existsSync(filepath)) {
    return true;
  }
  
  const stats = fs.statSync(filepath);
  const fileAge = Date.now() - stats.mtimeMs;
  return fileAge > CACHE_EXPIRATION;
}

/**
 * Saves data to cache
 */
function saveToCache(filepath: string, data: any): void {
  try {
    fs.writeFileSync(filepath, JSON.stringify(data));
  } catch (error) {
    console.error('Error saving to cache:', error);
  }
}

/**
 * Gets data from cache
 */
function getFromCache<T>(filepath: string): T | null {
  try {
    if (fs.existsSync(filepath) && !isCacheExpired(filepath)) {
      const data = fs.readFileSync(filepath, 'utf8');
      return JSON.parse(data) as T;
    }
  } catch (error) {
    console.error('Error reading from cache:', error);
  }
  return null;
}

/**
 * Makes a request to the Brickset API
 */
async function makeApiRequest<T>(
  method: string,
  params: Record<string, any>,
  cacheKey?: string
): Promise<T> {
  if (!BRICKSET_API_KEY) {
    throw new Error('Brickset API key is missing');
  }
  
  // Special case for checkKey endpoint which doesn't require userHash
  const isCheckKeyEndpoint = method === 'checkKey';
  
  // For getSets and other data endpoints, always try cache first
  // This reduces API calls and prevents rate limiting or errors
  if (cacheKey) {
    const cacheFilePath = getCacheFilePath(cacheKey);
    const cachedData = getFromCache<T>(cacheFilePath);
    if (cachedData) {
      console.log(`[BRICKSET API] Using cached data for ${method} with key ${cacheKey}`);
      return cachedData;
    }
  }
  
  // Add API key to params
  // Note: userHash is required for many endpoints, but can be empty for basic ones
  const requestParams = {
    apiKey: BRICKSET_API_KEY,
    // Only include userHash for non-checkKey endpoints
    ...(isCheckKeyEndpoint ? {} : { userHash: '' }),
    ...params
  };
  
  try {
    const response = await axios.post<T>(`${BASE_URL}/${method}`, new URLSearchParams(
      Object.entries(requestParams).map(([key, value]) => [key, String(value)])
    ), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    
    // Save to cache if a cacheKey is provided
    if (cacheKey) {
      const cacheFilePath = getCacheFilePath(cacheKey);
      saveToCache(cacheFilePath, response.data);
    }
    
    return response.data;
  } catch (error) {
    console.error(`Error making Brickset API request to ${method}:`, error);
    throw error;
  }
}

/**
 * Gets a LEGO set by set number from Brickset
 * @param setNumber The LEGO set number (e.g. "75192-1")
 * @returns Set details or null if not found
 */
export async function getSetByNumber(setNumber: string): Promise<BricksetSet | null> {
  try {
    // Parse out the set number without variant if needed
    const parsedSetNumber = setNumber.includes('-') ? setNumber.split('-')[0] : setNumber;
    
    const response = await makeApiRequest<BricksetResponse<BricksetSet>>(
      'getSets',
      { setNumber: parsedSetNumber, extendedData: 1, },
      `set_${parsedSetNumber}`
    );
    
    if (response.status === 'success' && response.sets && response.sets.length > 0) {
      // Return the first matching set
      return response.sets[0];
    }
    
    return null;
  } catch (error) {
    console.error(`Error getting Brickset set ${setNumber}:`, error);
    return null;
  }
}

/**
 * Searches for LEGO sets by name or theme
 * @param query Search query
 * @param limit Maximum number of results
 * @returns Array of matching sets
 */
export async function searchSets(query: string, limit: number = 20): Promise<BricksetSet[]> {
  try {
    const response = await makeApiRequest<BricksetResponse<BricksetSet>>(
      'getSets',
      { query, extendedData: 1, pageSize: limit },
      `search_${query.toLowerCase()}_${limit}`
    );
    
    if (response.status === 'success' && response.sets) {
      return response.sets.slice(0, limit);
    }
    
    return [];
  } catch (error) {
    console.error(`Error searching Brickset for "${query}":`, error);
    return [];
  }
}

/**
 * Gets recently updated sets
 * @param limit Maximum number of results
 * @returns Array of recently updated sets
 */
export async function getRecentlyUpdatedSets(limit: number = 20): Promise<BricksetSet[]> {
  try {
    // Since there's no specific "recently updated" endpoint, we'll use the general getSets with ordering by last modified
    const response = await makeApiRequest<BricksetResponse<BricksetSet>>(
      'getSets',
      { 
        orderBy: 'DateAddedToDatabase',
        orderDesc: 1,
        extendedData: 1, 
        pageSize: limit 
      },
      `recent_${limit}_${new Date().toISOString().slice(0, 10)}`
    );
    
    if (response.status === 'success' && response.sets) {
      return response.sets.slice(0, limit);
    }
    
    return [];
  } catch (error) {
    console.error(`Error getting recently updated sets:`, error);
    return [];
  }
}

/**
 * Gets sets by theme name
 * @param theme Theme name
 * @param limit Maximum number of results
 * @returns Array of sets in the theme
 */
export async function getSetsByTheme(theme: string, limit: number = 50): Promise<BricksetSet[]> {
  try {
    const response = await makeApiRequest<BricksetResponse<BricksetSet>>(
      'getSets',
      { theme, extendedData: 1, pageSize: limit },
      `theme_${theme.toLowerCase()}_${limit}`
    );
    
    if (response.status === 'success' && response.sets) {
      return response.sets.slice(0, limit);
    }
    
    return [];
  } catch (error) {
    console.error(`Error getting sets for theme "${theme}":`, error);
    return [];
  }
}

/**
 * Gets recently retired sets
 * @param months Number of months to look back
 * @param limit Maximum number of results
 * @returns Array of recently retired sets
 */
export async function getRecentlyRetiredSets(months: number = 6, limit: number = 50): Promise<BricksetSet[]> {
  try {
    // Get current date and date N months ago
    const now = new Date();
    const fromDate = new Date();
    fromDate.setMonth(now.getMonth() - months);
    
    // Format dates as YYYY-MM-DD
    const toDateStr = now.toISOString().slice(0, 10);
    const fromDateStr = fromDate.toISOString().slice(0, 10);
    
    const response = await makeApiRequest<BricksetResponse<BricksetSet>>(
      'getSets',
      { 
        extendedData: 1, 
        pageSize: limit,
        availability: 'Retail - Discontinued' 
      },
      `retired_${months}months_${limit}_${toDateStr}`
    );
    
    if (response.status === 'success' && response.sets) {
      // Filter to only include sets retired in the specified time frame
      const recentlyRetired = response.sets.filter(set => {
        if (set.LEGOCom?.US?.dateLastAvailable) {
          const lastAvailableDate = new Date(set.LEGOCom.US.dateLastAvailable);
          return lastAvailableDate >= fromDate && lastAvailableDate <= now;
        }
        return false;
      });
      
      return recentlyRetired.slice(0, limit);
    }
    
    return [];
  } catch (error) {
    console.error(`Error getting recently retired sets:`, error);
    return [];
  }
}

/**
 * Convert Brickset set data to our LegoSet format
 * @param bricksetSet Brickset set data
 * @returns LegoSet data for our database
 */
export function convertToLegoSet(bricksetSet: BricksetSet): InsertLegoSet {
  // Determine if the set is retired
  const isRetired = bricksetSet.LEGOCom?.US?.dateLastAvailable !== null && 
    bricksetSet.LEGOCom?.US?.dateLastAvailable !== undefined;
  
  // Get U.S. retail price or fallback to calculated price based on pieces
  const retailPrice = bricksetSet.LEGOCom?.US?.retailPrice || 
    (bricksetSet.pieces ? Math.max(9.99, bricksetSet.pieces * 0.10) : 0);
  
  // For current value, we'll use retail price and adjust if retired
  let currentValue = retailPrice;
  if (isRetired && bricksetSet.year) {
    const yearsRetired = new Date().getFullYear() - bricksetSet.year;
    // Simple appreciation formula - 10% per year retired, up to 100%
    currentValue = retailPrice * (1 + Math.min(1, yearsRetired * 0.1));
  }
  
  // Get image URL or use placeholder
  const imageUrl = bricksetSet.image?.imageURL || 
    `https://brickset.com/images/sets/NoImage-Large.png`;
  
  // Build tags from set data
  const tags = [
    bricksetSet.theme,
    bricksetSet.subtheme,
    bricksetSet.themeGroup,
    bricksetSet.category,
    isRetired ? 'retired' : 'active',
    bricksetSet.year ? `${bricksetSet.year}` : ''
  ].filter(Boolean).join(',');
  
  return {
    setNumber: bricksetSet.number,
    name: bricksetSet.name,
    theme: bricksetSet.theme,
    retailPrice: retailPrice,
    currentValue: currentValue,
    releaseYear: bricksetSet.year || new Date().getFullYear(),
    isRetired: isRetired,
    pieceCount: bricksetSet.pieces || 0,
    imageUrl: imageUrl,
    minifigCount: bricksetSet.minifigs || 0,
    tags: tags,
    lastUpdated: new Date() as any
  };
}

/**
 * Test the connection to the Brickset API
 * @returns Test result with status and message
 */
export async function testBricksetConnection(): Promise<{ 
  success: boolean; 
  message: string; 
  data?: any;
  apiKeyStatus?: string;
  getSetsError?: string;
}> {
  if (!BRICKSET_API_KEY) {
    return { success: false, message: 'Brickset API key is not configured' };
  }
  
  try {
    // Try using the checkKey method which doesn't require userHash
    // This is the most basic test possible
    const params = {
      apiKey: BRICKSET_API_KEY
    };
    
    console.log('Testing Brickset API with checkKey endpoint...');
    
    // Make a direct API call to check the API key
    const response = await axios.post(
      `${BASE_URL}/checkKey`,
      new URLSearchParams(
        Object.entries(params).map(([key, value]) => [key, String(value)])
      ),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );
    
    console.log('Brickset API response:', JSON.stringify(response.data));
    
    if (response.data && response.data.status === 'success') {
      // If the key check is successful, try a simple getSets call
      try {
        const setsParams = {
          apiKey: BRICKSET_API_KEY,
          userHash: '',
          theme: 'Star Wars',
          pageSize: 1
        };
        
        const setsResponse = await axios.post(
          `${BASE_URL}/getSets`,
          new URLSearchParams(
            Object.entries(setsParams).map(([key, value]) => [key, String(value)])
          ),
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded'
            }
          }
        );
        
        if (setsResponse.data && setsResponse.data.status === 'success') {
          return { 
            success: true, 
            message: 'Successfully connected to Brickset API with limited access (no userHash)',
            data: setsResponse.data.sets && setsResponse.data.sets.length > 0 ? setsResponse.data.sets[0] : undefined
          };
        } else {
          return { 
            success: true, 
            message: 'API key is valid, but getSets query failed (may need userHash for full access)',
            apiKeyStatus: 'valid',
            getSetsError: setsResponse.data?.message || 'Unknown error'
          };
        }
      } catch (setsError: any) {
        // getSets failed but the API key is valid
        return { 
          success: true, 
          message: 'API key is valid, but getSets query failed (limited functionality)',
          apiKeyStatus: 'valid',
          getSetsError: setsError.message
        };
      }
    } else {
      return { 
        success: false, 
        message: `API key validation failed: ${response.data?.message || 'Unknown error'}` 
      };
    }
  } catch (error: any) {
    // Provide more detailed error information
    let errorMessage = 'Unknown error';
    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      errorMessage = `Server responded with status ${error.response.status}: ${error.response.data}`;
    } else if (error.request) {
      // The request was made but no response was received
      errorMessage = 'No response received from server';
    } else {
      // Something happened in setting up the request that triggered an Error
      errorMessage = error.message;
    }
    
    return { 
      success: false, 
      message: `Error connecting to Brickset API: ${errorMessage}`
    };
  }
}

/**
 * Fetch and store set data from Brickset
 * @param setNumber LEGO set number
 * @returns Processed set data or null if not found
 */
export async function fetchAndStoreSetData(setNumber: string): Promise<InsertLegoSet | null> {
  try {
    const bricksetSet = await getSetByNumber(setNumber);
    
    if (!bricksetSet) {
      return null;
    }
    
    // Convert to our data format
    return convertToLegoSet(bricksetSet);
  } catch (error) {
    console.error(`Error fetching set ${setNumber} from Brickset:`, error);
    return null;
  }
}

/**
 * Get all LEGO themes from Brickset
 * @returns Array of theme names
 */
export async function getThemes(): Promise<string[]> {
  try {
    // Try to get themes from cache first
    const cacheKey = 'themes';
    const cacheFilePath = getCacheFilePath(cacheKey);
    const cachedData = getFromCache<string[]>(cacheFilePath);
    
    if (cachedData) {
      console.log('[BRICKSET API] Using cached themes data');
      return cachedData;
    }
    
    // In a real environment, we would query the Brickset API for themes
    // Since our API connection is limited, we'll use a list of common themes
    const commonThemes = [
      'Star Wars',
      'City',
      'Creator Expert',
      'Technic',
      'Harry Potter',
      'Ideas',
      'Architecture',
      'Marvel',
      'DC',
      'Friends',
      'Ninjago',
      'Disney',
      'Creator 3-in-1',
      'Speed Champions',
      'Jurassic World',
      'Super Mario',
      'Minecraft',
      'Classic',
      'Duplo',
      'Icons'
    ];
    
    // Save to cache for future use
    saveToCache(cacheFilePath, commonThemes);
    
    return commonThemes;
  } catch (error) {
    console.error('Error fetching themes from Brickset:', error);
    // Return a minimal list as fallback
    return ['Star Wars', 'City', 'Technic', 'Creator'];
  }
}

/**
 * Get Brickset API status overview
 * @returns Status information about Brickset API integration
 */
export async function getApiStatus(): Promise<{
  connected: boolean;
  apiKeyValid: boolean;
  userHashAvailable: boolean;
  limitedAccess: boolean;
  lastCheck: string;
  supportedEndpoints: string[];
}> {
  try {
    const testResult = await testBricksetConnection();
    
    return {
      connected: testResult.success,
      apiKeyValid: testResult.success,
      userHashAvailable: false, // We don't have a userHash yet
      limitedAccess: true,
      lastCheck: new Date().toISOString(),
      supportedEndpoints: ['checkKey', 'getThemes', 'getSets (limited)']
    };
  } catch (error) {
    return {
      connected: false,
      apiKeyValid: false,
      userHashAvailable: false,
      limitedAccess: true,
      lastCheck: new Date().toISOString(),
      supportedEndpoints: []
    };
  }
}