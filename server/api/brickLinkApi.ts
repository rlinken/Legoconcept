/**
 * BrickLink API Integration
 * Provides real pricing data for LEGO sets from BrickLink marketplace
 */

import axios from "axios";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { z } from "zod";

// Constants
const API_BASE_URL = "https://api.bricklink.com/api/store/v1";
const CACHE_DIR = path.join(process.cwd(), "cache", "bricklink");
const CACHE_EXPIRATION_HOURS = 12; // Cache data for 12 hours

// Authentication credentials
const CONSUMER_KEY = process.env.BRICKLINK_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.BRICKLINK_CONSUMER_SECRET;
const TOKEN_VALUE = process.env.BRICKLINK_TOKEN_VALUE;
const TOKEN_SECRET = process.env.BRICKLINK_TOKEN_SECRET;

// Schemas for BrickLink API responses (unchanged from original)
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
  price_detail: z
    .array(
      z.object({
        quantity: z.number(),
        unit_price: z.number(),
        shipping_available: z.boolean().optional(),
      }),
    )
    .optional(),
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

// Sale history schema
const saleHistoryItemSchema = z.object({
  inventory_id: z.number(),
  lot_id: z.number().optional(),
  set_number: z.string(),
  set_name: z.string().optional(),
  condition: z.string(),
  quantity: z.number(),
  unit_price: z.number(),
  currency_code: z.string(),
  date_ordered: z.string(),
  color_id: z.number().optional(),
  seller: z
    .object({
      username: z.string().optional(),
      country_code: z.string().optional(),
      rating: z.number().optional(),
    })
    .optional(),
  buyer: z
    .object({
      username: z.string().optional(),
      country_code: z.string().optional(),
      rating: z.number().optional(),
    })
    .optional(),
  shipping_cost: z.number().optional(),
  shipping_method: z.string().optional(),
  remarks: z.string().optional(),
});

const inventoryItemSchema = z.object({
  inventory_id: z.number(),
  item: z.object({
    no: z.string(),
    name: z.string(),
    type: z.string(),
    category_id: z.number(),
  }),
  color_id: z.number().optional(),
  color_name: z.string().optional(),
  quantity: z.number(),
  new_or_used: z.string(),
  completeness: z.string().optional(),
  unit_price: z.number(),
  bind_id: z.number().optional(),
  description: z.string().optional(),
  remarks: z.string().optional(),
  bulk: z.number().optional(),
  is_retain: z.boolean().optional(),
  is_stock_room: z.boolean().optional(),
  stock_room_id: z.number().optional(),
  date_created: z.string(),
  my_cost: z.number().optional(),
  sale_rate: z.number().optional(),
  tier_quantity1: z.number().optional(),
  tier_quantity2: z.number().optional(),
  tier_quantity3: z.number().optional(),
  tier_price1: z.number().optional(),
  tier_price2: z.number().optional(),
  tier_price3: z.number().optional(),
});

// Sub-set and related items schema
const relatedItemSchema = z.object({
  no: z.string(),
  name: z.string(),
  type: z.string(),
  category_id: z.number(),
  image_url: z.string().optional(),
  thumbnail_url: z.string().optional(),
  year_released: z.number().optional(),
  relationship: z.string(), // 'Alternate', 'Counterpart', etc.
});

// Minifigure schema
const minifigureSchema = z.object({
  fig_num: z.string(),
  name: z.string(),
  num_parts: z.number().optional(),
  image_url: z.string().optional(),
  appears_in: z
    .array(
      z.object({
        set_num: z.string(),
        set_name: z.string(),
        year_released: z.number(),
        quantity: z.number(),
      }),
    )
    .optional(),
});

// Types based on schemas
type BrickLinkPriceGuide = z.infer<typeof brickLinkPriceGuideSchema>;
type BrickLinkItem = z.infer<typeof brickLinkItemSchema>;
type SaleHistoryItem = z.infer<typeof saleHistoryItemSchema>;
type InventoryItem = z.infer<typeof inventoryItemSchema>;
type RelatedItem = z.infer<typeof relatedItemSchema>;
type Minifigure = z.infer<typeof minifigureSchema>;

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
  priceVolatility?: number;
  priceTrend?: string;
  salesHistory?: SaleHistoryData[];
  projections?: {
    threeMonth: number;
    sixMonth: number;
    oneYear: number;
  };
}

export interface BrickLinkSetData {
  setNumber: string;
  name: string;
  year: number | null;
  imageUrl: string | null;
  categoryId: number;
  description?: string;
  weight?: number;
  dimensions?: {
    x: number;
    y: number;
    z: number;
  } | null;
  isObsolete?: boolean;
  relatedSets?: RelatedSetData[];
  minifigures?: MinifigureData[];
}

export interface SaleHistoryData {
  date: string;
  price: number;
  condition: string;
  countryCode?: string;
  quantity: number;
}

export interface CurrentInventoryData {
  quantity: number;
  minPrice: number;
  maxPrice: number;
  listings: {
    price: number;
    quantity: number;
    condition: string;
    seller?: {
      username?: string;
      countryCode?: string;
      rating?: number;
    };
    shipping?: {
      available: boolean;
      cost?: number;
    };
  }[];
}

export interface RelatedSetData {
  setNumber: string;
  name: string;
  year?: number | null;
  imageUrl?: string | null;
  relationshipType: string;
}

export interface MinifigureData {
  id: string;
  name: string;
  partCount?: number;
  imageUrl?: string;
  quantity: number;
}

/**
 * Parse a LEGO set number into its components and return the properly formatted BrickLink identifier
 * @param setNumber Set number input (e.g., "71043-1" or "71043")
 * @returns Object containing parsed set number components
 */
function parseSetNumber(setNumber: string): {
  baseNumber: string;
  sequentialNumber: string;
  fullSetNumber: string;
} {
  // Extract the base set number and sequential number
  const parts = setNumber.split("-");
  const baseNumber = parts[0];
  const sequentialNumber = parts.length > 1 ? parts[1] : "1"; // Default to 1 if no sequential number

  // Construct the full set identifier for BrickLink API
  const fullSetNumber = `${baseNumber}-${sequentialNumber}`;

  return {
    baseNumber,
    sequentialNumber,
    fullSetNumber,
  };
}

/**
 * Cache helper functions
 */
function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function getCacheFilePath(cacheKey: string, endpoint: string) {
  ensureCacheDir();

  // Sanitize the endpoint to create a valid filename
  const sanitizedEndpoint = endpoint.replace(/[/?&=:]/g, "_");

  return path.join(CACHE_DIR, `${cacheKey}${sanitizedEndpoint}.json`);
}

function isCacheExpired(filepath: string): boolean {
  try {
    if (!fs.existsSync(filepath)) return true;

    const stats = fs.statSync(filepath);
    const fileAge = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60); // Age in hours
    return fileAge > CACHE_EXPIRATION_HOURS;
  } catch (err) {
    console.error("Error checking cache expiration:", err);
    return true;
  }
}

function saveToCache(filepath: string, data: any): void {
  try {
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2), "utf8");
    console.log(`Cached BrickLink data saved to ${filepath}`);
  } catch (err) {
    console.error("Error saving to BrickLink cache:", err);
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

    const data = JSON.parse(fs.readFileSync(filepath, "utf8"));
    console.log(`Using cached BrickLink data from ${filepath}`);
    return data;
  } catch (err) {
    console.error(`Error reading from BrickLink cache ${filepath}:`, err);
    return null;
  }
}

/**
 * Properly encode parameters according to RFC3986 (required by OAuth)
 */
function rfc3986Encode(str: string): string {
  return encodeURIComponent(str)
    .replace(/!/g, "%21")
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/\*/g, "%2A");
}

/**
 * Generate OAuth signature for BrickLink API
 * Following BrickLink's specific OAuth implementation
 */
function generateOAuthSignature(
  method: string,
  url: string,
  params: Record<string, any> = {},
): Record<string, string> {
  // Step 1: Create OAuth parameters
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString("hex");

  const oauthParams = {
    oauth_consumer_key: CONSUMER_KEY || "",
    oauth_token: TOKEN_VALUE || "",
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: "1.0",
  };

  // Step 2: Combine all parameters (OAuth params + request params)
  const allParams = { ...params, ...oauthParams };

  // Step 3: Create parameter string (sorted alphabetically)
  const paramString = Object.keys(allParams)
    .sort()
    .map((key) => {
      const value = allParams[key]?.toString() || "";
      return `${rfc3986Encode(key)}=${rfc3986Encode(value)}`;
    })
    .join("&");

  // Step 4: Create signature base string
  const signatureBaseString = [
    method.toUpperCase(),
    rfc3986Encode(url),
    rfc3986Encode(paramString),
  ].join("&");

  // Step 5: Create signing key
  const signingKey = `${rfc3986Encode(CONSUMER_SECRET || "")}&${rfc3986Encode(TOKEN_SECRET || "")}`;

  // Step 6: Generate signature
  const signature = crypto
    .createHmac("sha1", signingKey)
    .update(signatureBaseString)
    .digest("base64");

  return {
    ...oauthParams,
    oauth_signature: signature,
  };
}

/**
 * Make an authenticated request to the BrickLink API
 */
async function apiRequest<T>(
  endpoint: string,
  params: Record<string, any> = {},
  method = "GET",
  cacheKey?: string,
): Promise<T> {
  // Check if credentials are available
  if (!CONSUMER_KEY || !CONSUMER_SECRET || !TOKEN_VALUE || !TOKEN_SECRET) {
    throw new Error("BrickLink API credentials are not configured");
  }

  // Check cache if cacheKey is provided
  if (method === "GET" && cacheKey) {
    const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
    const cachedData = getFromCache(cacheFilePath);
    if (cachedData) {
      return cachedData as T;
    }
  }

  const url = `${API_BASE_URL}${endpoint}`;

  // Generate OAuth parameters including signature
  const oauthParams = generateOAuthSignature(
    method,
    url,
    method === "GET" ? params : {},
  );

  // Build Authorization header in format required by BrickLink
  const authHeader =
    "OAuth " +
    Object.keys(oauthParams)
      .map(
        (key) =>
          `${encodeURIComponent(key)}="${encodeURIComponent(oauthParams[key])}"`,
      )
      .join(", ");

  try {
    console.log(`Making BrickLink API request: ${method} ${endpoint}`);
    // Debug log
    // console.log(`Auth Header: ${authHeader}`);
    // console.log(`URL: ${url}`);
    // console.log(`Params: ${JSON.stringify(params)}`);

    const response = await axios({
      url,
      method,
      params: method === "GET" ? params : undefined,
      data: method === "POST" ? params : undefined,
      headers: {
        Authorization: authHeader,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      timeout: 10000, // 10 second timeout
    });

    // Check for successful response
    if (
      response.data &&
      response.data.meta &&
      response.data.meta.code === 200
    ) {
      const responseData = response.data.data;

      // Cache successful GET requests
      if (method === "GET" && cacheKey) {
        const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
        saveToCache(cacheFilePath, responseData);
      }

      return responseData as T;
    } else {
      console.error("BrickLink API error response:", response.data);
      throw new Error(
        `BrickLink API error: ${response.data?.meta?.message || "Unknown error"}`,
      );
    }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error("BrickLink API request failed:", {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
      });

      throw new Error(`BrickLink API request failed: ${error.message}`);
    }

    console.error("Unknown error in BrickLink API request:", error);
    throw error;
  }
}

/**
 * Get price guide for a set (new and used)
 */
export async function getPriceGuide(
  setNumber: string,
): Promise<BrickLinkPriceData> {
  try {
    // Parse the set number
    const { fullSetNumber } = parseSetNumber(setNumber);

    // Get price guide for new sets
    const newPriceGuide = await apiRequest<BrickLinkPriceGuide>(
      `/items/SET/${fullSetNumber}/price`,
      { guide_type: "sold", new_or_used: "N" },
      "GET",
      `${fullSetNumber}_price_new`,
    );

    // Get price guide for used sets
    const usedPriceGuide = await apiRequest<BrickLinkPriceGuide>(
      `/items/SET/${fullSetNumber}/price`,
      { guide_type: "sold", new_or_used: "U" },
      "GET",
      `${fullSetNumber}_price_used`,
    );

    // Get sales history for price trend analysis
    const salesHistory = await getSalesHistory(setNumber); // FIXED: using setNumber instead of normalizedSetNumber

    // Calculate price volatility and trend
    const priceVolatility = calculatePriceVolatility(salesHistory);
    const priceTrend = calculatePriceTrend(salesHistory);

    // Calculate price projections
    const projections = calculatePriceProjections(
      salesHistory,
      newPriceGuide?.avg_price || 0,
      usedPriceGuide?.avg_price || 0,
    );

    // Format the response in our standard format
    return {
      setNumber: setNumber, // Keep the original set number with sequential number
      newAvg: newPriceGuide?.avg_price || 0,
      usedAvg: usedPriceGuide?.avg_price || 0,
      newMin: newPriceGuide?.min_price || 0,
      newMax: newPriceGuide?.max_price || 0,
      usedMin: usedPriceGuide?.min_price || 0,
      usedMax: usedPriceGuide?.max_price || 0,
      newQty: newPriceGuide?.total_quantity || 0,
      usedQty: usedPriceGuide?.total_quantity || 0,
      currencyCode: newPriceGuide?.currency_code || "USD",
      lastUpdated: new Date().toISOString(),
      priceVolatility,
      priceTrend,
      salesHistory,
      projections,
    };
  } catch (error) {
    console.error(
      `Error getting BrickLink price guide for set ${setNumber}:`,
      error,
    );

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
      currencyCode: "USD",
      lastUpdated: new Date().toISOString(),
    };
  }
}

/**
 * Get set details from BrickLink
 */
export async function getSetDetails(
  setNumber: string,
): Promise<BrickLinkSetData | null> {
  try {
    // Parse the set number
    const { fullSetNumber } = parseSetNumber(setNumber);

    // Get set details
    const itemDetails = await apiRequest<BrickLinkItem>(
      `/items/SET/${fullSetNumber}`,
      {},
      "GET",
      `${fullSetNumber}_details`,
    );

    if (!itemDetails) {
      return null;
    }

    // Get related sets (optional)
    let relatedSets: RelatedSetData[] = [];
    try {
      const related = await apiRequest<RelatedItem[]>(
        `/items/SET/${fullSetNumber}/subsets`,
        {},
        "GET",
        `${fullSetNumber}_subsets`,
      );

      if (related && Array.isArray(related)) {
        relatedSets = related.map((item) => ({
          setNumber: item.no,
          name: item.name,
          year: item.year_released || null,
          imageUrl: item.image_url || null,
          relationshipType: item.relationship || "Related",
        }));
      }
    } catch (error) {
      console.error(`Error getting related sets for ${setNumber}:`, error); // FIXED: using setNumber instead of normalizedSetNumber
      // Continue without related sets data
    }

    // Get minifigures that appear in this set (optional)
    let minifigures: MinifigureData[] = [];
    try {
      // BrickLink doesn't have a direct API for minifigures in sets,
      // so we would typically need to implement this separately or
      // use a different API (like Rebrickable) for this data
      // This is a placeholder for where you would integrate that
    } catch (error) {
      console.error(`Error getting minifigures for ${setNumber}:`, error); // FIXED: using setNumber instead of normalizedSetNumber
      // Continue without minifigure data
    }

    // Format the response in our standard format
    return {
      setNumber: setNumber, // Keep the original set number with sequential number
      name: itemDetails.name,
      year: itemDetails.year_released || null,
      imageUrl: itemDetails.image_url || null,
      categoryId: itemDetails.category_id,
      description: itemDetails.description,
      weight: itemDetails.weight,
      dimensions:
        itemDetails.dim_x && itemDetails.dim_y && itemDetails.dim_z
          ? { x: itemDetails.dim_x, y: itemDetails.dim_y, z: itemDetails.dim_z }
          : null,
      isObsolete: itemDetails.is_obsolete,
      relatedSets,
      minifigures,
    };
  } catch (error) {
    console.error(
      `Error getting BrickLink set details for set ${setNumber}:`,
      error,
    );
    return null;
  }
}

/**
 * Get current inventory for a set (available for sale)
 */
export async function getCurrentInventory(
  setNumber: string,
): Promise<CurrentInventoryData> {
  try {
    // Parse the set number
    const { fullSetNumber } = parseSetNumber(setNumber);

    // Get current inventory
    const stockData = await apiRequest<{
      price_detail?: Array<{
        quantity: number;
        unit_price: number;
        shipping_available?: boolean;
        seller?: {
          username?: string;
          country_code?: string;
          rating?: number;
        };
      }>;
      total_quantity?: number;
    }>(
      `/items/SET/${fullSetNumber}/price`,
      { guide_type: "stock", new_or_used: "N" },
      "GET",
      `${fullSetNumber}_inventory`,
    );

    // Also get used inventory
    const usedStockData = await apiRequest<{
      price_detail?: Array<{
        quantity: number;
        unit_price: number;
        shipping_available?: boolean;
        seller?: {
          username?: string;
          country_code?: string;
          rating?: number;
        };
      }>;
      total_quantity?: number;
    }>(
      `/items/SET/${fullSetNumber}/price`,
      { guide_type: "stock", new_or_used: "U" },
      "GET",
      `${fullSetNumber}_used_inventory`,
    );

    // Combine the listings
    const allListings: {
      price: number;
      quantity: number;
      condition: string;
      seller?: {
        username?: string;
        countryCode?: string;
        rating?: number;
      };
      shipping?: {
        available: boolean;
        cost?: number;
      };
    }[] = [];

    // Add new condition listings
    if (stockData && Array.isArray(stockData.price_detail)) {
      stockData.price_detail.forEach((item) => {
        allListings.push({
          price: item.unit_price,
          quantity: item.quantity,
          condition: "New",
          seller: item.seller
            ? {
                username: item.seller.username,
                countryCode: item.seller.country_code,
                rating: item.seller.rating,
              }
            : undefined,
          shipping: {
            available: !!item.shipping_available,
          },
        });
      });
    }

    // Add used condition listings
    if (usedStockData && Array.isArray(usedStockData.price_detail)) {
      usedStockData.price_detail.forEach((item) => {
        allListings.push({
          price: item.unit_price,
          quantity: item.quantity,
          condition: "Used",
          seller: item.seller
            ? {
                username: item.seller.username,
                countryCode: item.seller.country_code,
                rating: item.seller.rating,
              }
            : undefined,
          shipping: {
            available: !!item.shipping_available,
          },
        });
      });
    }

    // Calculate statistics
    const allPrices = allListings.map((item) => item.price);
    const minPrice = allPrices.length > 0 ? Math.min(...allPrices) : 0;
    const maxPrice = allPrices.length > 0 ? Math.max(...allPrices) : 0;
    const totalQuantity =
      (stockData?.total_quantity || 0) + (usedStockData?.total_quantity || 0);

    return {
      quantity: totalQuantity,
      minPrice,
      maxPrice,
      listings: allListings,
    };
  } catch (error) {
    console.error(
      `Error getting BrickLink inventory for set ${setNumber}:`,
      error,
    );
    return {
      quantity: 0,
      minPrice: 0,
      maxPrice: 0,
      listings: [],
    };
  }
}

/**
 * Get sales history for a set
 */
export async function getSalesHistory(
  setNumber: string,
): Promise<SaleHistoryData[]> {
  try {
    // Parse the set number
    const { fullSetNumber } = parseSetNumber(setNumber);

    // Get sales history for new condition
    const newSalesHistory = await apiRequest<SaleHistoryItem[]>(
      `/items/SET/${fullSetNumber}/price`,
      { guide_type: "sold", new_or_used: "N", country_code: "US" },
      "GET",
      `${fullSetNumber}_sales_history_new`,
    );

    // Get sales history for used condition
    const usedSalesHistory = await apiRequest<SaleHistoryItem[]>(
      `/items/SET/${fullSetNumber}/price`,
      { guide_type: "sold", new_or_used: "U", country_code: "US" },
      "GET",
      `${fullSetNumber}_sales_history_used`,
    );

    // Transform to our format and combine
    const salesHistory: SaleHistoryData[] = [];

    if (newSalesHistory && Array.isArray(newSalesHistory)) {
      newSalesHistory.forEach((sale) => {
        salesHistory.push({
          date: sale.date_ordered,
          price: sale.unit_price,
          condition: "New",
          countryCode: sale.seller?.country_code,
          quantity: sale.quantity,
        });
      });
    }

    if (usedSalesHistory && Array.isArray(usedSalesHistory)) {
      usedSalesHistory.forEach((sale) => {
        salesHistory.push({
          date: sale.date_ordered,
          price: sale.unit_price,
          condition: "Used",
          countryCode: sale.seller?.country_code,
          quantity: sale.quantity,
        });
      });
    }

    // Sort by date, most recent first
    return salesHistory.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  } catch (error) {
    console.error(`Error getting sales history for set ${setNumber}:`, error);
    return [];
  }
}

/**
 * Calculate price volatility (as a percentage)
 */
function calculatePriceVolatility(salesHistory: SaleHistoryData[]): number {
  if (!salesHistory || salesHistory.length < 3) {
    return 0;
  }

  // Filter to recent sales (last 30 days) and new condition only for simplicity
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const recentSales = salesHistory
    .filter(
      (sale) =>
        new Date(sale.date) >= thirtyDaysAgo && sale.condition === "New",
    )
    .map((sale) => sale.price);

  if (recentSales.length < 3) {
    return 0;
  }

  // Calculate standard deviation
  const mean =
    recentSales.reduce((sum, price) => sum + price, 0) / recentSales.length;
  const variance =
    recentSales.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) /
    recentSales.length;
  const stdDev = Math.sqrt(variance);

  // Return coefficient of variation as percentage
  return Math.round((stdDev / mean) * 100 * 10) / 10; // Round to 1 decimal place
}

/**
 * Calculate price trend (as a string: "Strong Upward", "Moderate Upward", "Stable", etc.)
 */
function calculatePriceTrend(salesHistory: SaleHistoryData[]): string {
  if (!salesHistory || salesHistory.length < 5) {
    return "Unknown";
  }

  // Filter to recent sales (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const recentSales = salesHistory
    .filter((sale) => new Date(sale.date) >= thirtyDaysAgo)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()); // Sort by date, oldest first

  if (recentSales.length < 5) {
    return "Unknown";
  }

  // Split into first half and second half
  const midpoint = Math.floor(recentSales.length / 2);
  const firstHalf = recentSales.slice(0, midpoint);
  const secondHalf = recentSales.slice(midpoint);

  // Calculate average price for each half
  const firstHalfAvg =
    firstHalf.reduce((sum, sale) => sum + sale.price, 0) / firstHalf.length;
  const secondHalfAvg =
    secondHalf.reduce((sum, sale) => sum + sale.price, 0) / secondHalf.length;

  // Calculate percentage change
  const percentChange = ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100;

  // Determine trend based on percentage change
  if (percentChange > 15) return "Strong Upward";
  if (percentChange > 5) return "Moderate Upward";
  if (percentChange < -15) return "Strong Downward";
  if (percentChange < -5) return "Moderate Downward";
  return "Stable";
}

/**
 * Get price history data for charts and analysis
 */
export async function getPriceHistoryForCharts(setNumber: string): Promise<{
  dates: string[];
  newPrices: number[];
  usedPrices: number[];
  averagePrice: number;
  lastSalePrice: number;
  lastSaleDate: string;
  priceTrend: string;
  priceVolatility: number;
}> {
  try {
    // Get the full sales history
    const salesHistory = await getSalesHistory(setNumber);

    if (!salesHistory || salesHistory.length === 0) {
      return {
        dates: [],
        newPrices: [],
        usedPrices: [],
        averagePrice: 0,
        lastSalePrice: 0,
        lastSaleDate: "",
        priceTrend: "Unknown",
        priceVolatility: 0,
      };
    }

    // Get dates for the last 90 days
    const dates: string[] = [];
    const today = new Date();
    for (let i = 90; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      dates.push(date.toISOString().split("T")[0]); // Format as YYYY-MM-DD
    }

    // Initialize price arrays with null values (for days with no sales)
    const newPrices: number[] = new Array(dates.length).fill(null);
    const usedPrices: number[] = new Array(dates.length).fill(null);

    // Map sales to dates
    salesHistory.forEach((sale) => {
      const saleDate = sale.date.split("T")[0]; // Format as YYYY-MM-DD
      const dateIndex = dates.indexOf(saleDate);

      if (dateIndex !== -1) {
        if (sale.condition === "New") {
          // If we already have a price for this date, average them
          if (newPrices[dateIndex] !== null) {
            newPrices[dateIndex] = (newPrices[dateIndex] + sale.price) / 2;
          } else {
            newPrices[dateIndex] = sale.price;
          }
        } else {
          // Used condition
          if (usedPrices[dateIndex] !== null) {
            usedPrices[dateIndex] = (usedPrices[dateIndex] + sale.price) / 2;
          } else {
            usedPrices[dateIndex] = sale.price;
          }
        }
      }
    });

    // Fill in missing prices with the last known price
    let lastNewPrice = null;
    let lastUsedPrice = null;

    for (let i = 0; i < dates.length; i++) {
      if (newPrices[i] !== null) {
        lastNewPrice = newPrices[i];
      } else if (lastNewPrice !== null) {
        newPrices[i] = lastNewPrice;
      }

      if (usedPrices[i] !== null) {
        lastUsedPrice = usedPrices[i];
      } else if (lastUsedPrice !== null) {
        usedPrices[i] = lastUsedPrice;
      }
    }

    // Start from the first date with a price
    let firstValidIndex = 0;
    while (
      firstValidIndex < dates.length &&
      newPrices[firstValidIndex] === null &&
      usedPrices[firstValidIndex] === null
    ) {
      firstValidIndex++;
    }

    // Calculate statistics
    const validPrices = [
      ...newPrices.filter((p) => p !== null),
      ...usedPrices.filter((p) => p !== null),
    ];
    const averagePrice =
      validPrices.length > 0
        ? Math.round(
            validPrices.reduce((sum, price) => sum + price, 0) /
              validPrices.length,
          )
        : 0;

    // Get most recent sale
    const lastSale = salesHistory[0] || { price: 0, date: "" };

    // Calculate trend and volatility
    const priceTrend = calculatePriceTrend(salesHistory);
    const priceVolatility = calculatePriceVolatility(salesHistory);

    return {
      dates: dates.slice(firstValidIndex),
      newPrices: newPrices
        .slice(firstValidIndex)
        .map((p) => (p === null ? 0 : p)),
      usedPrices: usedPrices
        .slice(firstValidIndex)
        .map((p) => (p === null ? 0 : p)),
      averagePrice,
      lastSalePrice: lastSale.price,
      lastSaleDate: lastSale.date,
      priceTrend,
      priceVolatility,
    };
  } catch (error) {
    console.error(
      `Error getting price history for charts for set ${setNumber}:`,
      error,
    );
    return {
      dates: [],
      newPrices: [],
      usedPrices: [],
      averagePrice: 0,
      lastSalePrice: 0,
      lastSaleDate: "",
      priceTrend: "Unknown",
      priceVolatility: 0,
    };
  }
}

/**
 * Get recent sales data formatted for display
 */
export async function getRecentSalesForDisplay(
  setNumber: string,
  limit: number = 10,
): Promise<
  {
    date: string;
    price: number;
    condition: string;
    source: string;
  }[]
> {
  try {
    const salesHistory = await getSalesHistory(setNumber);

    // Format for display with consistent source information
    return salesHistory.slice(0, limit).map((sale) => ({
      date: sale.date,
      price: sale.price,
      condition: sale.condition,
      source: "BrickLink Data",
    }));
  } catch (error) {
    console.error(
      `Error getting recent sales for display for set ${setNumber}:`,
      error,
    );
    return [];
  }
}

/**
 * Helper function for debugging
 * Wraps an async function with try/catch and detailed logging
 */
async function debugApiCall<T>(
  functionName: string,
  setNumber: string,
  asyncFunc: () => Promise<T>,
): Promise<T> {
  try {
    console.log(`${functionName}: Starting call for set ${setNumber}`);
    const result = await asyncFunc();
    console.log(`${functionName}: Completed successfully for set ${setNumber}`);
    return result;
  } catch (error) {
    console.error(`${functionName}: Error for set ${setNumber}:`, error);
    throw error;
  }
}

/**
 * Get complete market data for a set
 */
export async function getCompleteMarketData(setNumber: string): Promise<{
  setDetails: BrickLinkSetData | null;
  priceGuide: BrickLinkPriceData;
  priceHistory: {
    dates: string[];
    newPrices: number[];
    usedPrices: number[];
  };
  recentSales: {
    date: string;
    price: number;
    condition: string;
    source: string;
  }[];
  currentInventory: CurrentInventoryData;
  marketMetrics: {
    averagePrice: number;
    lastSalePrice: number;
    lastSaleDate: string;
    priceTrend: string;
    priceVolatility: number;
    projections: {
      threeMonth: number;
      sixMonth: number;
      oneYear: number;
    };
  };
}> {
  try {
    console.log(`Getting complete market data for set ${setNumber}`);

    // Fetch all data in parallel for efficiency
    const [setDetails, priceGuide, priceHistoryChartData, currentInventory] =
      await Promise.all([
        debugApiCall("getSetDetails", setNumber, () =>
          getSetDetails(setNumber),
        ),
        debugApiCall("getPriceGuide", setNumber, () =>
          getPriceGuide(setNumber),
        ),
        debugApiCall("getPriceHistoryForCharts", setNumber, () =>
          getPriceHistoryForCharts(setNumber),
        ),
        debugApiCall("getCurrentInventory", setNumber, () =>
          getCurrentInventory(setNumber),
        ),
      ]);

    // Get recent sales data
    const recentSales = await debugApiCall(
      "getRecentSalesForDisplay",
      setNumber,
      () => getRecentSalesForDisplay(setNumber, 10),
    );

    return {
      setDetails,
      priceGuide,
      priceHistory: {
        dates: priceHistoryChartData.dates,
        newPrices: priceHistoryChartData.newPrices,
        usedPrices: priceHistoryChartData.usedPrices,
      },
      recentSales,
      currentInventory,
      marketMetrics: {
        averagePrice: priceHistoryChartData.averagePrice,
        lastSalePrice: priceHistoryChartData.lastSalePrice,
        lastSaleDate: priceHistoryChartData.lastSaleDate,
        priceTrend: priceHistoryChartData.priceTrend,
        priceVolatility: priceHistoryChartData.priceVolatility,
        projections: priceGuide.projections || {
          threeMonth: 0,
          sixMonth: 0,
          oneYear: 0,
        },
      },
    };
  } catch (error) {
    console.error(
      `Error getting complete market data for set ${setNumber}:`,
      error,
    );
    throw error;
  }
}

/**
 * Search for sets on BrickLink
 */
export async function searchSets(
  query: string,
  limit: number = 20,
): Promise<BrickLinkSetData[]> {
  try {
    if (!query) {
      return [];
    }

    // Use the catalog items search endpoint
    const results = await apiRequest<
      Array<{
        no: string;
        name: string;
        year_released?: number;
        image_url?: string;
        category_id: number;
      }>
    >(
      "/items",
      {
        type: "SET",
        q: query,
        max_results: limit,
      },
      "GET",
      `search_${query.toLowerCase().replace(/\s+/g, "_")}`,
    );

    if (!results || !Array.isArray(results)) {
      return [];
    }

    // Transform to our standard format
    return results.map((item) => ({
      setNumber: item.no,
      name: item.name,
      year: item.year_released || null,
      imageUrl: item.image_url || null,
      categoryId: item.category_id,
    }));
  } catch (error) {
    console.error(`Error searching BrickLink for "${query}":`, error);
    return [];
  }
}

/**
 * Search for minifigures on BrickLink
 */
export async function searchMinifigures(
  query: string,
  limit: number = 20,
): Promise<MinifigureData[]> {
  try {
    if (!query) {
      return [];
    }

    // Use the catalog items search endpoint for minifigures
    const results = await apiRequest<
      Array<{
        no: string;
        name: string;
        year_released?: number;
        image_url?: string;
        category_id: number;
      }>
    >(
      "/items",
      {
        type: "MINIFIG",
        q: query,
        max_results: limit,
      },
      "GET",
      `search_minifig_${query.toLowerCase().replace(/\s+/g, "_")}`,
    );

    if (!results || !Array.isArray(results)) {
      return [];
    }

    // Transform to our minifigure format
    return results.map((item) => ({
      id: item.no,
      name: item.name,
      imageUrl: item.image_url,
      partCount: 0, // BrickLink doesn't provide part count in search results
      quantity: 1, // Default quantity
    }));
  } catch (error) {
    console.error(
      `Error searching BrickLink minifigures for "${query}":`,
      error,
    );
    return [];
  }
}

/**
 * Test the BrickLink API connection
 */
export async function testBrickLinkConnection(): Promise<{
  connected: boolean;
  message: string;
  data?: any;
}> {
  try {
    if (!CONSUMER_KEY || !CONSUMER_SECRET || !TOKEN_VALUE || !TOKEN_SECRET) {
      return {
        connected: false,
        message: "BrickLink API credentials are not configured",
      };
    }

    // Use a popular set for testing - UCS Millennium Falcon
    const testSetNumber = "75192-1";

    // Test with a simple request to get set details
    const setDetails = await apiRequest<BrickLinkItem>(
      `/items/SET/${testSetNumber}`,
      {},
      "GET",
      `test_connection`,
    );

    if (setDetails) {
      return {
        connected: true,
        message: "Successfully connected to BrickLink API",
        data: {
          setNumber: testSetNumber,
          name: setDetails.name,
          year: setDetails.year_released,
        },
      };
    } else {
      return {
        connected: false,
        message: "Connected to BrickLink API but received no data",
      };
    }
  } catch (error) {
    let message = "Failed to connect to BrickLink API";

    if (error instanceof Error) {
      message += `: ${error.message}`;
    }

    return {
      connected: false,
      message,
    };
  }
}

/**
 * Calculate price projections for 3-month, 6-month, and 1-year periods
 */
function calculatePriceProjections(
  salesHistory: SaleHistoryData[],
  newAvgPrice: number,
  usedAvgPrice: number,
): { threeMonth: number; sixMonth: number; oneYear: number } {
  // Default to slight depreciation if we don't have enough data
  if (!salesHistory || salesHistory.length < 10 || newAvgPrice <= 0) {
    return {
      threeMonth: Math.round(newAvgPrice * 0.97), // 3% decrease
      sixMonth: Math.round(newAvgPrice * 0.94), // 6% decrease
      oneYear: Math.round(newAvgPrice * 0.9), // 10% decrease
    };
  }

  // Group sales by month and calculate monthly averages
  const monthlyAverages: { month: string; avgPrice: number }[] = [];
  const salesByMonth = new Map<string, number[]>();

  salesHistory.forEach((sale) => {
    const date = new Date(sale.date);
    const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;

    if (!salesByMonth.has(monthKey)) {
      salesByMonth.set(monthKey, []);
    }

    salesByMonth.get(monthKey)?.push(sale.price);
  });

  salesByMonth.forEach((prices, month) => {
    const avgPrice =
      prices.reduce((sum, price) => sum + price, 0) / prices.length;
    monthlyAverages.push({ month, avgPrice });
  });

  // Sort by month
  monthlyAverages.sort((a, b) => a.month.localeCompare(b.month));

  // We need at least 3 months of data for trend analysis
  if (monthlyAverages.length < 3) {
    return {
      threeMonth: Math.round(newAvgPrice * 0.97),
      sixMonth: Math.round(newAvgPrice * 0.94),
      oneYear: Math.round(newAvgPrice * 0.9),
    };
  }

  // Calculate average monthly percentage change
  let totalPercentChange = 0;
  for (let i = 1; i < monthlyAverages.length; i++) {
    const prevAvg = monthlyAverages[i - 1].avgPrice;
    const currAvg = monthlyAverages[i].avgPrice;
    const percentChange = ((currAvg - prevAvg) / prevAvg) * 100;
    totalPercentChange += percentChange;
  }

  const avgMonthlyPercentChange =
    totalPercentChange / (monthlyAverages.length - 1);

  // Calculate projections based on average monthly percentage change
  // Apply minimum and maximum bounds to prevent unrealistic projections
  const boundedMonthlyChange =
    Math.max(-5, Math.min(5, avgMonthlyPercentChange)) / 100;

  return {
    threeMonth: Math.round(newAvgPrice * Math.pow(1 + boundedMonthlyChange, 3)),
    sixMonth: Math.round(newAvgPrice * Math.pow(1 + boundedMonthlyChange, 6)),
    oneYear: Math.round(newAvgPrice * Math.pow(1 + boundedMonthlyChange, 12)),
  };
}
