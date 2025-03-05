import axios from 'axios';
import { z } from 'zod';

// Zod schema for eBay search response
const ebayItemSchema = z.object({
  itemId: z.string(),
  title: z.string(),
  price: z.object({
    value: z.string(),
    currency: z.string()
  }),
  condition: z.string().optional(),
  image: z.object({
    imageUrl: z.string()
  }).optional(),
  seller: z.object({
    username: z.string().optional(),
    feedbackPercentage: z.string().optional(),
    feedbackScore: z.number().optional()
  }).optional(),
  listingStatus: z.string().optional(),
  bidCount: z.number().optional(),
  currentBidPrice: z.object({
    value: z.string(),
    currency: z.string()
  }).optional(),
  estimatedAvailabilities: z.array(
    z.object({
      availabilityThreshold: z.number().optional(),
      availabilityThresholdType: z.string().optional(),
      deliveryOptions: z.array(z.string()).optional(),
      estimatedAvailabilityStatus: z.string()
    })
  ).optional()
});

const ebaySearchResponseSchema = z.object({
  itemSummaries: z.array(ebayItemSchema).optional(),
  total: z.number().optional(),
  warning: z.string().optional(),
  offset: z.number().optional(),
  limit: z.number().optional()
});

type EbayItem = z.infer<typeof ebayItemSchema>;
type EbaySearchResponse = z.infer<typeof ebaySearchResponseSchema>;

/**
 * Search for items on eBay
 * @param query The search query (e.g., "lego 75192-1")
 * @param limit Maximum number of results to return (default: 10)
 * @param offset Offset for pagination (default: 0)
 * @returns Promise with the search results
 */
export async function searchEbayItems(query: string, limit: number = 10, offset: number = 0): Promise<EbaySearchResponse> {
  try {
    // Format the API endpoint URL with query parameters
    const url = `https://api.sandbox.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}`;
    
    // Make the API request with the OAuth token
    const response = await axios.get(url, {
      headers: {
        'Authorization': `Bearer ${process.env.EBAY_OAUTH_TOKEN}`,
        'Content-Type': 'application/json',
        'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US'
      }
    });
    
    // Parse and validate the response
    const parsedResponse = ebaySearchResponseSchema.parse(response.data);
    return parsedResponse;
  } catch (error) {
    console.error('Error searching eBay:', error);
    if (axios.isAxiosError(error) && error.response) {
      console.error('eBay API response error:', error.response.data);
    }
    // Return empty response on error
    return { itemSummaries: [] };
  }
}

/**
 * Get price data for a LEGO set from eBay
 * @param setNumber The LEGO set number (e.g., "75192-1")
 * @returns Promise with pricing information
 */
export async function getEbayPriceData(setNumber: string): Promise<{
  averagePrice: number;
  lowestPrice: number;
  highestPrice: number;
  totalListings: number;
  newConditionAvgPrice: number;
  usedConditionAvgPrice: number;
}> {
  try {
    // Search for the specific LEGO set
    const searchQuery = `LEGO ${setNumber}`;
    const results = await searchEbayItems(searchQuery, 25);
    
    if (!results.itemSummaries || results.itemSummaries.length === 0) {
      return {
        averagePrice: 0,
        lowestPrice: 0,
        highestPrice: 0,
        totalListings: 0,
        newConditionAvgPrice: 0,
        usedConditionAvgPrice: 0
      };
    }
    
    // Extract and process price information
    const prices = results.itemSummaries.map(item => {
      const priceValue = parseFloat(item.price.value);
      return {
        price: priceValue,
        condition: item.condition || 'Unknown'
      };
    });
    
    // Calculate statistics
    const totalListings = prices.length;
    const allPrices = prices.map(p => p.price);
    const averagePrice = allPrices.reduce((sum, price) => sum + price, 0) / totalListings;
    const lowestPrice = Math.min(...allPrices);
    const highestPrice = Math.max(...allPrices);
    
    // Calculate condition-based averages
    const newConditionPrices = prices.filter(p => 
      p.condition.toLowerCase().includes('new') || 
      p.condition.toLowerCase().includes('brand') || 
      p.condition.toLowerCase().includes('unopened')
    ).map(p => p.price);
    
    const usedConditionPrices = prices.filter(p => 
      p.condition.toLowerCase().includes('used') || 
      p.condition.toLowerCase().includes('pre-owned') || 
      p.condition.toLowerCase().includes('opened')
    ).map(p => p.price);
    
    const newConditionAvgPrice = newConditionPrices.length > 0 
      ? newConditionPrices.reduce((sum, price) => sum + price, 0) / newConditionPrices.length 
      : 0;
      
    const usedConditionAvgPrice = usedConditionPrices.length > 0 
      ? usedConditionPrices.reduce((sum, price) => sum + price, 0) / usedConditionPrices.length 
      : 0;
    
    return {
      averagePrice,
      lowestPrice,
      highestPrice,
      totalListings,
      newConditionAvgPrice,
      usedConditionAvgPrice
    };
  } catch (error) {
    console.error('Error getting eBay price data:', error);
    return {
      averagePrice: 0,
      lowestPrice: 0,
      highestPrice: 0,
      totalListings: 0,
      newConditionAvgPrice: 0,
      usedConditionAvgPrice: 0
    };
  }
}

/**
 * Test the eBay API connection
 * @returns Object indicating connection status and sample data
 */
export async function testEbayConnection(): Promise<{
  connected: boolean;
  message: string;
  data?: any;
}> {
  try {
    // Perform a simple search to test the connection
    const results = await searchEbayItems('lego star wars', 2);
    
    if (results.itemSummaries && results.itemSummaries.length > 0) {
      return {
        connected: true,
        message: 'Successfully connected to eBay API',
        data: {
          sampleResults: results.itemSummaries.map(item => ({
            title: item.title,
            price: item.price,
            condition: item.condition || 'Unknown'
          }))
        }
      };
    } else {
      return {
        connected: false,
        message: 'Connected to eBay API but received no results',
        data: results
      };
    }
  } catch (error) {
    console.error('Error testing eBay connection:', error);
    return {
      connected: false,
      message: 'Failed to connect to eBay API',
      data: { error: error instanceof Error ? error.message : 'Unknown error' }
    };
  }
}

/**
 * Get historical sales data for a LEGO set from eBay (completed listings)
 * Note: In a real implementation, this would use the eBay Finding API's 
 * findCompletedItems call, which requires additional permissions.
 * This is a simplified version for demonstration.
 */
export async function getHistoricalSalesData(setNumber: string): Promise<{
  completedSales: Array<{
    date: string;
    price: number;
    condition: string;
    wasAuction: boolean;
    itemId?: string;
    url?: string;
  }>;
  averageSalePrice: number;
  salesVolume: number;
}> {
  // In a sandbox environment, we'll generate simulated data
  // In production, this would call the actual eBay API
  
  const currentDate = new Date();
  const simulatedCompletedSales = [];
  let totalPrice = 0;
  
  // Generate 10 simulated completed sales over the past 30 days
  for (let i = 0; i < 10; i++) {
    const daysAgo = Math.floor(Math.random() * 30);
    const saleDate = new Date(currentDate);
    saleDate.setDate(currentDate.getDate() - daysAgo);
    
    // Generate a semi-realistic price (this would be real data in production)
    const basePrice = 100 + (parseInt(setNumber) % 1000); // Use set number to vary the base price
    const variation = Math.random() * 50 - 25; // +/- $25 variation
    const price = basePrice + variation;
    totalPrice += price;
    
    // Randomly assign condition
    const conditions = ['New', 'New (open box)', 'Used (complete)', 'Used (incomplete)'];
    const condition = conditions[Math.floor(Math.random() * conditions.length)];
    
    // Randomly determine if it was an auction
    const wasAuction = Math.random() > 0.5;
    
    // In a real implementation, these would be actual eBay item IDs and URLs
    // For demonstration purposes, we'll use a format that indicates these are demo links
    const itemId = `demo-${setNumber}-${i}`;
    const listingUrl = `https://www.ebay.com/itm/${itemId}`;
    
    simulatedCompletedSales.push({
      date: saleDate.toISOString(),
      price,
      condition,
      wasAuction,
      itemId,
      url: listingUrl
    });
  }
  
  // Sort by date (most recent first)
  simulatedCompletedSales.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  return {
    completedSales: simulatedCompletedSales,
    averageSalePrice: totalPrice / 10,
    salesVolume: 10
  };
}