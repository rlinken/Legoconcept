import axios from 'axios';
import { log } from '../vite';
import { InsertLegoSet } from '@shared/schema';

// API configuration
const REBRICKABLE_API_BASE_URL = 'https://rebrickable.com/api/v3';
const REBRICKABLE_API_KEY = process.env.REBRICKABLE_API_KEY;

// Initialize axios instance for Rebrickable API
const rebrickableClient = axios.create({
  baseURL: REBRICKABLE_API_BASE_URL,
  headers: {
    'Authorization': `key ${REBRICKABLE_API_KEY}`,
    'Accept': 'application/json',
  },
});

// Log API key availability during startup
console.log(`Rebrickable API Key available: ${Boolean(REBRICKABLE_API_KEY)}`);
if (!REBRICKABLE_API_KEY) {
  console.warn('WARNING: REBRICKABLE_API_KEY environment variable is not set. API requests will fail.');
}

// Rate limiting and caching logic
const requestCache = new Map();
const REQUEST_CACHE_TTL = 3600000; // 1 hour in milliseconds

// Cache for verified LEGO themes
const themesCache = new Map<number, string>();

// Known LEGO theme IDs for validation
(async function initializeThemeCache() {
  // Common LEGO themes - these would ideally be loaded from Rebrickable on startup
  const coreThemes = [1, 18, 22, 158, 494, 246, 577, 601, 576]; // Star Wars, City, Creator, etc.
  for (const themeId of coreThemes) {
    themesCache.set(themeId, 'Verified');
  }
})();

/**
 * Makes a request to the Rebrickable API with caching and rate limiting
 * @param endpoint The API endpoint to call
 * @param params URL parameters
 * @returns The API response data
 */
async function cachedApiRequest(endpoint: string, params: Record<string, any> = {}) {
  const cacheKey = `${endpoint}?${new URLSearchParams(params).toString()}`;
  
  // Check if we have a cached response
  const cachedResponse = requestCache.get(cacheKey);
  if (cachedResponse && (Date.now() - cachedResponse.timestamp) < REQUEST_CACHE_TTL) {
    log(`[CACHE HIT] ${cacheKey}`, 'rebrickable');
    return cachedResponse.data;
  }
  
  try {
    // Make the API request
    log(`[API REQUEST] ${cacheKey}`, 'rebrickable');
    const response = await rebrickableClient.get(endpoint, { params });
    
    // Cache the response
    requestCache.set(cacheKey, {
      data: response.data,
      timestamp: Date.now()
    });
    
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      log(`[API ERROR] ${error.response?.status} - ${error.response?.data?.detail || error.message}`, 'rebrickable');
      
      if (error.response?.status === 429) {
        // Rate limit hit - implement backoff strategy
        log('Rate limit hit, implementing backoff', 'rebrickable');
        // In a real implementation, we would wait and retry
      }
    } else {
      log(`[API ERROR] ${error}`, 'rebrickable');
    }
    
    throw error;
  }
}

// API Interface Types
export interface RebrickableSet {
  set_num: string;
  name: string;
  year: number;
  theme_id: number;
  num_parts: number;
  set_img_url: string;
  last_modified_dt: string;
}

export interface RebrickableTheme {
  id: number;
  name: string;
  parent_id: number | null;
}

export interface RebrickablePart {
  id: string;
  name: string;
  part_num: string;
  part_cat_id: number;
  part_url: string;
  part_img_url: string;
  color_id: number;
  color_name: string;
  quantity: number;
}

export interface RebrickableMinifig {
  set_num: string;
  name: string;
  num_parts: number;
  set_img_url: string;
  set_url: string;
}

export interface RebrickablePriceData {
  avg_price: number;
  max_price: number;
  min_price: number;
  total_quantity: number;
  currency_code: string;
  date_last_updated: string;
}

/**
 * Get a LEGO set by set number
 * @param setNumber The LEGO set number (e.g., "75192-1")
 * @returns Set details or null if not found
 */
export async function getSetByNumber(setNumber: string): Promise<RebrickableSet | null> {
  try {
    const data = await cachedApiRequest(`/lego/sets/${setNumber}/`);
    return data as RebrickableSet;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Search for LEGO sets by name or keywords
 * @param query The search query
 * @param page Page number for pagination
 * @param pageSize Number of results per page
 * @returns List of matching sets
 */
export async function searchSets(query: string, page: number = 1, pageSize: number = 20): Promise<{ count: number, results: RebrickableSet[] }> {
  try {
    // Use min_parts parameter to favor building sets over merchandise
    const data = await cachedApiRequest('/lego/sets/', {
      search: query,
      page,
      page_size: pageSize * 2, // Request more results so we can filter
      ordering: '-num_parts', // Order by part count (descending) to prioritize building sets
    });
  
    // Filter out merchandise items and non-official LEGO items
    const excludedKeywords = [
      'key chain', 'keychain', 'stationery', 'pencil', 'eraser', 'pen',
      'watch', 'clock', 'bag', 'backpack', 'video game', 'game', 'mug',
      't-shirt', 'shirt', 'costume', 'blanket', 'towel', 'storage',
      'adidas', 'promotional', 'nike', 'footshop', 'cube', 'soccer practice',
      'stephanie', 'mia', 'emma', 'friends'
    ];
  
    if (!data || !data.results) {
      log('[API ERROR] Invalid data returned from Rebrickable API', 'rebrickable');
      return { count: 0, results: [] };
    }
  
    const filteredResults = data.results.filter((set: RebrickableSet) => {
      if (!set || !set.name) return false;
      
      // Verify it's a genuine LEGO set by checking set number format
      // Official LEGO set numbers typically follow patterns like: 
      // - Standard sets: 75192-1 or 10297
      // - Special sets: 4002019 (employee gift) or 30420 (polybag)
      const isValidSetNumber = /^\d{4,6}(-\d+)?$/.test(set.set_num);
      
      // Check if it's likely merchandise or non-LEGO item
      const nameLower = set.name.toLowerCase();
      const isMerchandise = excludedKeywords.some(keyword => nameLower.includes(keyword.toLowerCase()));
    
      // Real LEGO sets almost always have parts, while merchandise often has 0
      const hasParts = set.num_parts > 20; // Sets with at least some parts
      
      // Additional validation: Exclude non-LEGO stuff like "Friends" toys (unless it's the LEGO Friends theme)
      const isExplicitlyLego = set.name.includes('LEGO') || 
                             themesCache.has(set.theme_id) ||
                             // Common LEGO themes that might not have "LEGO" in name
                             ['Star Wars', 'City', 'Creator', 'Technic', 'Architecture'].some(
                                theme => set.name.includes(theme)
                             );
    
      // Must have a valid set number, have sufficient parts, AND not be merchandise
      return isValidSetNumber && hasParts && !isMerchandise && isExplicitlyLego;
    });
  
    // Log the filtering operation using the existing log helper
    log(`Found ${data.count} sets, filtered to ${filteredResults.length}`, 'rebrickable');
  
    return {
      count: data.count || 0, // Keep original count for reference
      results: filteredResults.slice(0, pageSize) // Return requested page size
    };
  } catch (error) {
    log(`Error in searchSets: ${error}`, 'rebrickable');
    return { count: 0, results: [] };
  }
}

/**
 * Get a theme by its ID
 * @param themeId The theme ID
 * @returns Theme details or null if not found
 */
export async function getThemeById(themeId: number): Promise<RebrickableTheme | null> {
  try {
    const data = await cachedApiRequest(`/lego/themes/${themeId}/`);
    return data as RebrickableTheme;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Get all parts for a LEGO set
 * @param setNumber The LEGO set number
 * @returns List of parts in the set
 */
export async function getSetParts(setNumber: string): Promise<{ count: number, results: RebrickablePart[] }> {
  const data = await cachedApiRequest(`/lego/sets/${setNumber}/parts/`, {
    page_size: 1000, // Get as many parts as possible
  });
  
  return {
    count: data.count,
    results: data.results,
  };
}

/**
 * Get minifigures included in a LEGO set
 * @param setNumber The LEGO set number
 * @returns List of minifigures
 */
export async function getSetMinifigures(setNumber: string): Promise<{ count: number, results: RebrickableMinifig[] }> {
  const data = await cachedApiRequest(`/lego/sets/${setNumber}/minifigs/`, {
    page_size: 100,
  });
  
  return {
    count: data.count,
    results: data.results,
  };
}

/**
 * Get price information for a LEGO set
 * @param setNumber The LEGO set number
 * @returns Price data or null if not available
 */
export async function getSetPriceData(setNumber: string): Promise<RebrickablePriceData | null> {
  try {
    // Note: Rebrickable doesn't actually provide price data in their public API
    // This would be implemented with actual data from another source like BrickLink
    // For now, we'll generate some mock data based on set details
    
    const setData = await getSetByNumber(setNumber);
    if (!setData) return null;
    
    // Calculate a plausible price based on piece count and age
    const currentYear = new Date().getFullYear();
    const setAge = currentYear - setData.year;
    
    // Base price - roughly $0.10 per piece as a starting point
    const basePricePerPiece = 0.10;
    const basePrice = setData.num_parts * basePricePerPiece;
    
    // Add premium for older sets (5% per year of age, up to 50%)
    const ageFactor = Math.min(setAge * 0.05, 0.5);
    
    const avgPrice = basePrice * (1 + ageFactor);
    
    return {
      avg_price: avgPrice,
      max_price: avgPrice * 1.3, // 30% above average
      min_price: avgPrice * 0.7, // 30% below average
      total_quantity: Math.floor(Math.random() * 100) + 20,
      currency_code: 'USD',
      date_last_updated: new Date().toISOString(),
    };
  } catch (error) {
    log(`Failed to get price data for set ${setNumber}: ${error}`, 'rebrickable');
    return null;
  }
}

/**
 * Convert Rebrickable set data to our application's LegoSet format
 * @param rebrickableSet The set data from Rebrickable
 * @returns Formatted set data for our application
 */
export async function convertToLegoSet(rebrickableSet: RebrickableSet): Promise<InsertLegoSet> {
  // Get the theme name
  let themeName = 'Unknown';
  try {
    const theme = await getThemeById(rebrickableSet.theme_id);
    if (theme) {
      themeName = theme.name;
    }
  } catch (error) {
    log(`Failed to get theme for set ${rebrickableSet.set_num}: ${error}`, 'rebrickable');
  }
  
  // Get price information
  const priceData = await getSetPriceData(rebrickableSet.set_num);
  
  // Calculate retail price and current value
  // In a real implementation, these would come from more accurate sources
  const retailPrice = rebrickableSet.num_parts * 0.10; // Simple approximation
  const currentValue = priceData?.avg_price || retailPrice * 1.1;
  
  // Determine if the set is retired based on age
  const currentYear = new Date().getFullYear();
  const isRetired = currentYear - rebrickableSet.year > 2; // Assume sets older than 2 years are retired
  
  return {
    setNumber: rebrickableSet.set_num,
    name: rebrickableSet.name,
    theme: themeName,
    retailPrice: retailPrice,
    currentValue: currentValue,
    releaseYear: rebrickableSet.year,
    isRetired: isRetired,
    pieceCount: rebrickableSet.num_parts,
    imageUrl: rebrickableSet.set_img_url || '/static/default-lego-image.svg',
  };
}

/**
 * Fetch full details for a set including parts and minifigures
 * @param setNumber The LEGO set number
 * @returns Complete set data with parts and minifigures
 */
export async function getCompleteSetData(setNumber: string) {
  const setData = await getSetByNumber(setNumber);
  if (!setData) {
    throw new Error(`Set ${setNumber} not found`);
  }
  
  // Get parts data
  const parts = await getSetParts(setNumber);
  
  // Get minifigure data
  const minifigures = await getSetMinifigures(setNumber);
  
  // Convert to our application's format
  const legoSet = await convertToLegoSet(setData);
  
  return {
    ...legoSet,
    parts: parts.results,
    minifigures: minifigures.results,
  };
}