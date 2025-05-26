/**
 * BrickLink API Integration
 * Provides real pricing data for LEGO sets from BrickLink marketplace
 */
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import crypto from "crypto";
import axios from "axios";
import fs from "fs";
import path from "path";
import { z } from "zod";

// Load environment variables
const consumerKey = process.env.BRICKLINK_CONSUMER_KEY || "";
const consumerSecret = process.env.BRICKLINK_CONSUMER_SECRET || "";
// Important: Swap these values based on testing
const tokenValue = process.env.BRICKLINK_TOKEN_SECRET || ""; // Using TOKEN_SECRET as the value
const tokenSecret = process.env.BRICKLINK_TOKEN_VALUE || ""; // Using TOKEN_VALUE as the secret

// Define schemas for BrickLink API responses
const brickLinkPriceGuideSchema = z.object({
  item: z.object({
    no: z.string(),
    type: z.string(),
  }),
  new_or_used: z.string(),
  currency_code: z.string(),
  min_price: z.number().optional(),
  max_price: z.number().optional(),
  avg_price: z.number().optional(),
  qty_avg_price: z.number().optional(),
  unit_quantity: z.number().optional(),
  total_quantity: z.number().optional(),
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
});

// Define interfaces for our data structure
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

/**
 * RFC 3986 compliant percent encoding function for OAuth signatures
 */
function percentEncode(str: string): string {
  return encodeURIComponent(str)
    .replace(/!/g, "%21")
    .replace(/\*/g, "%2A")
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
}

/**
 * Generates a valid OAuth 1.0a signature for BrickLink API
 */
function generateSignature(
  method: string,
  url: string,
  params: Record<string, any>,
): string {
  // Step 1: Create parameter string
  const parameterString = Object.keys(params)
    .sort()
    .map(
      (key) => `${percentEncode(key)}=${percentEncode(params[key].toString())}`,
    )
    .join("&");

  // Step 2: Create signature base string
  const signatureBaseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(parameterString),
  ].join("&");

  // Step 3: Create signing key
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;

  // Step 4: Generate signature
  const signature = crypto
    .createHmac("sha1", signingKey)
    .update(signatureBaseString)
    .digest("base64");

  return signature;
}

// Cache setup
function ensureCacheDir() {
  const cacheDir = path.join(process.cwd(), "cache", "bricklink");
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  return cacheDir;
}

function getCacheFilePath(cacheKey: string, endpoint: string) {
  const cacheDir = ensureCacheDir();
  const sanitizedEndpoint = endpoint.replace(/\//g, "_");
  return path.join(cacheDir, `${cacheKey}_${sanitizedEndpoint}.json`);
}

function isCacheExpired(filepath: string): boolean {
  if (!fs.existsSync(filepath)) {
    return true;
  }

  const stats = fs.statSync(filepath);
  const cacheAge = Date.now() - stats.mtimeMs;
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
  return cacheAge > maxAge;
}

function saveToCache(filepath: string, data: any): void {
  try {
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("Failed to save to cache:", error);
  }
}

function getFromCache(filepath: string): any | null {
  if (!fs.existsSync(filepath)) {
    return null;
  }

  try {
    const data = fs.readFileSync(filepath, "utf8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Failed to read from cache:", error);
    return null;
  }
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
  const baseUrl = "https://api.bricklink.com/api/store/v1";
  const url = `${baseUrl}${endpoint}`;

  // Check cache first
  if (cacheKey && method === "GET") {
    const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
    if (!isCacheExpired(cacheFilePath)) {
      const cachedData = getFromCache(cacheFilePath);
      if (cachedData && cachedData.meta && cachedData.meta.code === 200) {
        return cachedData as T;
      }
    }
  }

  // Generate OAuth parameters
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString("hex");

  const oauthParams = {
    oauth_consumer_key: consumerKey,
    oauth_token: tokenValue,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: "1.0",
  };

  // Combine all parameters for signature generation
  const allParams = { ...oauthParams, ...params };

  // Generate signature
  const signature = generateSignature(method, url, allParams);
  // Add signature to OAuth params as a new property
  const oauthParamsWithSignature = {
    ...oauthParams,
    oauth_signature: signature,
  };

  // Build Authorization header
  const authHeader =
    "OAuth " +
    Object.keys(oauthParamsWithSignature)
      .map(
        (key) =>
          `${percentEncode(key)}="${percentEncode(oauthParamsWithSignature[key as keyof typeof oauthParamsWithSignature])}"`,
      )
      .join(", ");

  try {
    // Make the API request
    const response = await axios({
      method,
      url,
      params: method === "GET" ? params : undefined,
      data: method !== "GET" ? params : undefined,
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
    });

    // Save to cache if it's a GET request
    if (cacheKey && method === "GET") {
      saveToCache(getCacheFilePath(cacheKey, endpoint), response.data);
    }

    return response.data as T;
  } catch (error) {
    console.error("BrickLink API error:", error);

    // If we have a cache key, try to return stale cache data as fallback
    if (cacheKey && method === "GET") {
      const cacheFilePath = getCacheFilePath(cacheKey, endpoint);
      const cachedData = getFromCache(cacheFilePath);
      if (cachedData) {
        console.log("Using stale cache data as fallback");
        return cachedData as T;
      }
    }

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
    const newPriceGuideData = await apiRequest<{
      meta: { code: number };
      data: Record<string, any>;
    }>(
      `/items/set/${setNumber}/price`,
      {
        guide_type: "sold",
        new_or_used: "N",
        country_code: "US",
        currency_code: "USD",
      },
      "GET",
      `price_guide_new_${setNumber}`,
    );

    const usedPriceGuideData = await apiRequest<{
      meta: { code: number };
      data: Record<string, any>;
    }>(
      `/items/set/${setNumber}/price`,
      {
        guide_type: "sold",
        new_or_used: "U",
        country_code: "US",
        currency_code: "USD",
      },
      "GET",
      `price_guide_used_${setNumber}`,
    );

    // Extract the data we need
    const newData = newPriceGuideData.data;
    const usedData = usedPriceGuideData.data;

    return {
      setNumber,
      newAvg: newData.avg_price || 0,
      usedAvg: usedData.avg_price || 0,
      newMin: newData.min_price || 0,
      newMax: newData.max_price || 0,
      usedMin: usedData.min_price || 0,
      usedMax: usedData.max_price || 0,
      newQty: newData.total_quantity || 0,
      usedQty: usedData.total_quantity || 0,
      currencyCode: "USD",
      lastUpdated: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to get price guide for set", setNumber, error);

    // Return fallback data if API call fails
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
    const response = await apiRequest<{
      meta: { code: number };
      data: Record<string, any>;
    }>(`/items/set/${setNumber}`, {}, "GET", `set_details_${setNumber}`);

    if (response.meta.code !== 200 || !response.data) {
      return null;
    }

    const data = response.data;

    return {
      setNumber: data.no,
      name: data.name,
      year: data.year_released || null,
      imageUrl: data.image_url || null,
      categoryId: data.category_id,
    };
  } catch (error) {
    console.error("Failed to get set details for", setNumber, error);
    return null;
  }
}

/**
 * Get current inventory for a set (available for sale)
 */
export async function getCurrentInventory(
  setNumber: string,
): Promise<{ quantity: number; minPrice: number; maxPrice: number }> {
  try {
    const response = await apiRequest<{
      meta: { code: number };
      data: Record<string, any>;
    }>(
      `/items/set/${setNumber}/price`,
      {
        guide_type: "stock",
        new_or_used: "N",
        country_code: "US",
        currency_code: "USD",
      },
      "GET",
      `current_inventory_${setNumber}`,
    );

    if (response.meta.code !== 200 || !response.data) {
      return { quantity: 0, minPrice: 0, maxPrice: 0 };
    }

    const data = response.data;

    return {
      quantity: data.total_quantity || 0,
      minPrice: data.min_price || 0,
      maxPrice: data.max_price || 0,
    };
  } catch (error) {
    console.error("Failed to get current inventory for", setNumber, error);
    return { quantity: 0, minPrice: 0, maxPrice: 0 };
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
    const response = await apiRequest<{
      meta: { code: number };
      data: Record<string, any>[];
    }>(
      "/items/set",
      {
        q: query,
        type: "SET",
      },
      "GET",
      `search_${query.replace(/\s+/g, "_")}`,
    );

    if (response.meta.code !== 200 || !response.data) {
      return [];
    }

    // Map the response to our data structure
    return response.data.slice(0, limit).map((item) => ({
      setNumber: item.no,
      name: item.name,
      year: item.year_released || null,
      imageUrl: item.image_url || null,
      categoryId: item.category_id,
    }));
  } catch (error) {
    console.error("Failed to search sets:", error);
    return [];
  }
}

/**
 * Test the BrickLink API connection
 */
export async function testBrickLinkConnection(): Promise<{
  success: boolean;
  message: string;
  data?: any;
}> {
  // Check environment variables
  if (!consumerKey || !consumerSecret || !tokenValue || !tokenSecret) {
    return {
      success: false,
      message:
        "BrickLink API credentials are missing. Please check your environment variables.",
    };
  }

  try {
    // Test with a simple endpoint
    const response = await apiRequest<{
      meta: { code: number };
      data: Record<string, any>[];
    }>("/colors", {}, "GET");

    if (response.meta.code === 200) {
      return {
        success: true,
        message: "Successfully connected to BrickLink API",
        data: response.data.slice(0, 3), // Return first 3 colors as sample
      };
    } else {
      return {
        success: false,
        message: `BrickLink API error: ${response.meta.message || "Unknown error"}`,
        data: response.meta,
      };
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    // Handle specific OAuth errors
    if (errorMessage.includes("SIGNATURE_INVALID")) {
      return {
        success: false,
        message: "Invalid OAuth signature. Please check your API credentials.",
      };
    } else if (errorMessage.includes("TOKEN_IP_MISMATCHED")) {
      return {
        success: false,
        message:
          "IP address not authorized. Please update the IP permissions in your BrickLink API settings.",
      };
    }

    return {
      success: false,
      message: `Failed to connect to BrickLink API: ${errorMessage}`,
    };
  }
}
