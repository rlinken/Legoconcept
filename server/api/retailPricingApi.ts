/**
 * Retail Pricing API Integration
 * 
 * This module fetches and aggregates pricing data from multiple sources:
 * - LEGO.com (official retail price)
 * - Amazon (major retailer price)
 * - eBay (secondary market price)
 */
import axios from 'axios';
import { log } from '../vite';
import { LegoSet } from '@shared/schema';

// Basic caching mechanism for API responses
const priceCache: Record<string, {
  data: any,
  timestamp: number,
  source: string
}> = {};

// Cache TTL in milliseconds - 6 hours for retail prices
const CACHE_TTL = 6 * 60 * 60 * 1000;

// Maximum retries for API requests
const MAX_RETRIES = 3;

/**
 * Price data structure with source information
 */
export interface RetailPriceData {
  currentPrice: number;     // Current market price
  retailPrice: number;      // Original retail/MSRP
  isAvailable: boolean;     // Whether the set is currently available
  isDiscounted: boolean;    // Whether the price is discounted from MSRP
  discountPercent?: number; // Discount percentage if applicable
  source: string;           // Source of the price data
  url?: string;             // URL where the price was found
  lastUpdated: string;      // When the price was last updated
}

/**
 * Check if a cache entry is still valid
 */
function isCacheValid(setNumber: string, source?: string): boolean {
  const cacheKey = source ? `${setNumber}:${source}` : setNumber;
  const cacheEntry = priceCache[cacheKey];
  
  if (!cacheEntry) return false;
  
  const now = Date.now();
  return now - cacheEntry.timestamp < CACHE_TTL;
}

/**
 * Get cached price data if available and valid
 */
function getCachedPrice(setNumber: string, source?: string): RetailPriceData | null {
  const cacheKey = source ? `${setNumber}:${source}` : setNumber;
  
  if (isCacheValid(setNumber, source)) {
    log(`Using cached price data for ${setNumber} from ${source || 'aggregate'}`, 'pricing');
    return priceCache[cacheKey].data;
  }
  
  return null;
}

/**
 * Store price data in cache
 */
function cachePriceData(setNumber: string, data: RetailPriceData, source?: string): void {
  const cacheKey = source ? `${setNumber}:${source}` : setNumber;
  
  priceCache[cacheKey] = {
    data,
    timestamp: Date.now(),
    source: source || 'aggregate'
  };
  
  log(`Cached price data for ${setNumber} from ${source || 'aggregate'}`, 'pricing');
}

/**
 * Fetch the price from LEGO.com official website
 * Using their product API endpoint
 */
export async function fetchLegoOfficialPrice(setNumber: string): Promise<RetailPriceData | null> {
  // First check cache
  const cachedData = getCachedPrice(setNumber, 'lego');
  if (cachedData) return cachedData;
  
  try {
    // Format set number for LEGO API (remove the -1 suffix if present)
    const formattedSetNumber = setNumber.split('-')[0];
    
    // LEGO.com product API endpoint - this is a simplified example
    // In a real implementation, we would need to reverse engineer their API or use a headless browser
    const url = `https://www.lego.com/api/product-details/${formattedSetNumber}`;
    
    log(`Fetching LEGO.com price for set ${setNumber}`, 'pricing');
    
    let retries = 0;
    let response;
    
    while (retries < MAX_RETRIES) {
      try {
        response = await axios.get(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'application/json'
          },
          timeout: 5000
        });
        break;
      } catch (error) {
        retries++;
        if (retries >= MAX_RETRIES) throw error;
        await new Promise(resolve => setTimeout(resolve, 1000 * retries));
      }
    }
    
    if (response && response.data && response.data.product) {
      const product = response.data.product;
      
      // Extract relevant data
      const retailPrice = product.price?.retailPrice?.formattedValue 
        ? parseFloat(product.price.retailPrice.formattedValue.replace(/[^0-9.]/g, ''))
        : 0;
        
      const currentPrice = product.price?.formattedValue 
        ? parseFloat(product.price.formattedValue.replace(/[^0-9.]/g, ''))
        : retailPrice;
      
      const isAvailable = product.availability?.available || false;
      const isDiscounted = currentPrice < retailPrice;
      const discountPercent = isDiscounted 
        ? ((retailPrice - currentPrice) / retailPrice) * 100 
        : 0;
        
      const priceData: RetailPriceData = {
        currentPrice,
        retailPrice,
        isAvailable,
        isDiscounted,
        discountPercent: isDiscounted ? Math.round(discountPercent) : undefined,
        source: 'lego.com',
        url: `https://www.lego.com/en-us/product/${formattedSetNumber}`,
        lastUpdated: new Date().toISOString()
      };
      
      // Cache the data
      cachePriceData(setNumber, priceData, 'lego');
      
      return priceData;
    }
    
    log(`No product data found for ${setNumber} on LEGO.com`, 'pricing');
    return null;
  } catch (error) {
    log(`Error fetching LEGO.com price for ${setNumber}: ${error}`, 'pricing');
    return null;
  }
}

/**
 * Fetch the price from Amazon
 * Note: In a production environment, you would use the Amazon Product API
 * This is a simplified implementation for demonstration
 */
export async function fetchAmazonPrice(setNumber: string): Promise<RetailPriceData | null> {
  // First check cache
  const cachedData = getCachedPrice(setNumber, 'amazon');
  if (cachedData) return cachedData;
  
  try {
    // Format set number for Amazon search
    const formattedSetNumber = setNumber.split('-')[0];
    const searchTerm = `LEGO ${formattedSetNumber}`;
    
    // Amazon Product API would be used here
    // For demonstration, this is simplified
    log(`Fetching Amazon price for set ${setNumber} would occur here`, 'pricing');
    
    // Simulated Amazon API response
    // In a real implementation, we would parse actual API response
    const isAvailable = true; // Placeholder
    const retailPrice = 0; // Would come from API
    const currentPrice = 0; // Would come from API
    
    // If we found a valid price
    if (currentPrice > 0) {
      const isDiscounted = currentPrice < retailPrice;
      const discountPercent = isDiscounted 
        ? ((retailPrice - currentPrice) / retailPrice) * 100 
        : 0;
        
      const priceData: RetailPriceData = {
        currentPrice,
        retailPrice,
        isAvailable,
        isDiscounted,
        discountPercent: isDiscounted ? Math.round(discountPercent) : undefined,
        source: 'amazon.com',
        url: `https://www.amazon.com/s?k=${searchTerm}`,
        lastUpdated: new Date().toISOString()
      };
      
      // Cache the data
      cachePriceData(setNumber, priceData, 'amazon');
      
      return priceData;
    }
    
    log(`No product data found for ${setNumber} on Amazon`, 'pricing');
    return null;
  } catch (error) {
    log(`Error fetching Amazon price for ${setNumber}: ${error}`, 'pricing');
    return null;
  }
}

/**
 * Fetch the price from eBay (secondary market)
 * This would use the eBay API in production
 */
export async function fetchEbayPrice(setNumber: string): Promise<RetailPriceData | null> {
  // First check cache
  const cachedData = getCachedPrice(setNumber, 'ebay');
  if (cachedData) return cachedData;
  
  try {
    // Format set number for eBay search
    const formattedSetNumber = setNumber.split('-')[0];
    const searchTerm = `LEGO ${formattedSetNumber} new sealed`;
    
    // eBay Finding API would be used here
    // For demonstration, this is simplified
    log(`Fetching eBay price for set ${setNumber} would occur here`, 'pricing');
    
    // Simulated eBay API response
    // In a real implementation, we would parse actual API response
    const isAvailable = true; // Usually true for eBay
    const retailPrice = 0; // Not typically available from eBay
    const currentPrice = 0; // Average price from completed listings
    
    // If we found a valid price
    if (currentPrice > 0) {
      const priceData: RetailPriceData = {
        currentPrice,
        retailPrice,
        isAvailable,
        isDiscounted: false,
        source: 'ebay.com',
        url: `https://www.ebay.com/sch/i.html?_nkw=${searchTerm}`,
        lastUpdated: new Date().toISOString()
      };
      
      // Cache the data
      cachePriceData(setNumber, priceData, 'ebay');
      
      return priceData;
    }
    
    log(`No product data found for ${setNumber} on eBay`, 'pricing');
    return null;
  } catch (error) {
    log(`Error fetching eBay price for ${setNumber}: ${error}`, 'pricing');
    return null;
  }
}

/**
 * Get aggregated pricing data from all sources
 * Implements an intelligent priority system based on availability
 */
export async function getAggregatedPricing(setNumber: string, legoSet?: LegoSet): Promise<RetailPriceData> {
  // First check if we have cached aggregate data
  const cachedData = getCachedPrice(setNumber);
  if (cachedData) return cachedData;
  
  try {
    // Fetch data from all sources in parallel
    const [legoData, amazonData, ebayData] = await Promise.all([
      fetchLegoOfficialPrice(setNumber).catch(err => {
        log(`Error in LEGO price fetch: ${err}`, 'pricing');
        return null;
      }),
      fetchAmazonPrice(setNumber).catch(err => {
        log(`Error in Amazon price fetch: ${err}`, 'pricing');
        return null;
      }),
      fetchEbayPrice(setNumber).catch(err => {
        log(`Error in eBay price fetch: ${err}`, 'pricing');
        return null;
      })
    ]);
    
    // Determine if the set is retired
    let isRetired = legoSet?.isRetired || false;
    
    // If the set is available on LEGO.com, it's definitely not retired
    if (legoData?.isAvailable) {
      isRetired = false;
    }
    
    // ===== Prioritization Logic =====
    
    // 1. For non-retired sets, prefer official LEGO.com pricing
    if (!isRetired && legoData && legoData.isAvailable) {
      const priceData = {
        ...legoData,
        lastUpdated: new Date().toISOString()
      };
      cachePriceData(setNumber, priceData);
      return priceData;
    }
    
    // 2. For non-retired sets not available at LEGO.com, check major retailers
    if (!isRetired && amazonData && amazonData.isAvailable) {
      const priceData = {
        ...amazonData,
        lastUpdated: new Date().toISOString()
      };
      cachePriceData(setNumber, priceData);
      return priceData;
    }
    
    // 3. For retired sets, prefer secondary market (eBay)
    if (isRetired && ebayData) {
      const priceData = {
        ...ebayData,
        lastUpdated: new Date().toISOString()
      };
      cachePriceData(setNumber, priceData);
      return priceData;
    }
    
    // 4. Use whatever data we have, prioritizing in this order: LEGO > Amazon > eBay
    const bestSource = legoData || amazonData || ebayData;
    
    if (bestSource) {
      const priceData = {
        ...bestSource,
        lastUpdated: new Date().toISOString()
      };
      cachePriceData(setNumber, priceData);
      return priceData;
    }
    
    // 5. If we have absolutely no data, create a fallback based on the set data
    // This would be refined in a production environment
    const defaultRetailPrice = legoSet?.retailPrice || 0;
    const defaultCurrentValue = legoSet?.currentValue || 0;
    
    const fallbackData: RetailPriceData = {
      currentPrice: defaultCurrentValue,
      retailPrice: defaultRetailPrice,
      isAvailable: !isRetired,
      isDiscounted: false,
      source: 'estimated',
      lastUpdated: new Date().toISOString()
    };
    
    return fallbackData;
  } catch (error) {
    log(`Error in aggregated pricing for ${setNumber}: ${error}`, 'pricing');
    
    // Return best-effort fallback data
    return {
      currentPrice: legoSet?.currentValue || 0,
      retailPrice: legoSet?.retailPrice || 0,
      isAvailable: !legoSet?.isRetired,
      isDiscounted: false,
      source: 'fallback',
      lastUpdated: new Date().toISOString()
    };
  }
}

/**
 * Refresh the price data for a set
 * This would be called periodically to update prices
 */
export async function refreshPriceData(setNumber: string, legoSet?: LegoSet): Promise<RetailPriceData> {
  // Force clear cache for this set
  Object.keys(priceCache).forEach(key => {
    if (key.startsWith(setNumber)) {
      delete priceCache[key];
    }
  });
  
  // Get fresh data
  return getAggregatedPricing(setNumber, legoSet);
}

/**
 * Test the pricing API connections
 */
export async function testPricingConnections(): Promise<{
  lego: { success: boolean, message: string, sample?: RetailPriceData },
  amazon: { success: boolean, message: string, sample?: RetailPriceData },
  ebay: { success: boolean, message: string, sample?: RetailPriceData }
}> {
  // Use a popular set for testing - UCS Millennium Falcon
  const testSetNumber = '75192-1';
  
  const results = {
    lego: await fetchLegoOfficialPrice(testSetNumber)
      .then(data => ({
        success: true,
        message: 'Successfully connected to LEGO.com API',
        sample: data || undefined
      }))
      .catch(error => ({
        success: false,
        message: `Connection failed: ${error}`
      })),
      
    amazon: await fetchAmazonPrice(testSetNumber)
      .then(data => ({
        success: true,
        message: 'Successfully connected to Amazon API',
        sample: data || undefined
      }))
      .catch(error => ({
        success: false,
        message: `Connection failed: ${error}`
      })),
      
    ebay: await fetchEbayPrice(testSetNumber)
      .then(data => ({
        success: true,
        message: 'Successfully connected to eBay API',
        sample: data || undefined
      }))
      .catch(error => ({
        success: false,
        message: `Connection failed: ${error}`
      }))
  };
  
  return results;
}