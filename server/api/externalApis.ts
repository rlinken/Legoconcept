import axios from 'axios';
import { InsertLegoSet } from '@shared/schema';
import * as rebrickableApi from './rebrickableApi';

interface BrickLinkPriceData {
  newAvg: number;
  usedAvg: number;
  currentRetailPrice: number;
  lastUpdated: string;
}

interface BrickLinkSetData {
  setNumber: string;
  name: string;
  year: number;
  theme: string;
  numParts: number;
  isRetired: boolean;
  imageUrl: string;
}

interface EbaySearchResult {
  averagePrice: number;
  listingCount: number;
  completedListings: {
    price: number;
    date: string;
    condition: string;
  }[];
}

/**
 * Fetches price data from BrickLink (simulated)
 * @param setNumber The LEGO set number
 * @returns Price data from BrickLink
 */
export async function getBrickLinkPriceData(setNumber: string): Promise<BrickLinkPriceData> {
  // In production, this would be a real API call to BrickLink
  // For development, we'll simulate a response
  
  // Simulate a short delay like a real API
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Generate random price data
  const basePrice = 100 + (parseInt(setNumber.substring(0, 2)) * 5);
  const newAvg = Math.round((basePrice * (1 + Math.random() * 0.5)) * 100) / 100;
  const usedAvg = Math.round((newAvg * 0.8) * 100) / 100;
  const currentRetailPrice = Math.round((basePrice * 0.9) * 100) / 100;
  
  return {
    newAvg,
    usedAvg,
    currentRetailPrice,
    lastUpdated: new Date().toISOString()
  };
}

/**
 * Fetches set information from BrickLink
 * @param setNumber The LEGO set number
 * @returns Data about the set
 */
export async function getBrickLinkSetData(setNumber: string): Promise<BrickLinkSetData> {
  // In production, this would be a real API call to BrickLink
  // For development, we'll simulate a response
  
  // Simulate a short delay like a real API
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Generate data based on set number to ensure consistency
  const lastDigits = parseInt(setNumber.substring(setNumber.length - 2));
  const year = 2010 + (lastDigits % 10);
  const isRetired = year < 2018;
  
  // Get some real-ish data from Rebrickable if possible
  try {
    const rebrickableData = await rebrickableApi.getSetByNumber(setNumber);
    if (rebrickableData) {
      const themeData = await rebrickableApi.getThemeById(rebrickableData.theme_id);
      const theme = themeData?.name || 'Unknown';
      
      return {
        setNumber,
        name: rebrickableData.name,
        year: rebrickableData.year,
        theme,
        numParts: rebrickableData.num_parts,
        isRetired: new Date().getFullYear() - rebrickableData.year > 2, // Simple heuristic
        imageUrl: rebrickableData.set_img_url
      };
    }
  } catch (error) {
    console.warn(`Couldn't get Rebrickable data for ${setNumber}, using simulated data instead`);
  }
  
  // Fallback to simulated data
  const themes = ['Creator Expert', 'Technic', 'City', 'Star Wars', 'Ideas', 'Architecture'];
  const themeIndex = parseInt(setNumber.substring(0, 1)) % themes.length;
  
  return {
    setNumber,
    name: `LEGO ${themes[themeIndex]} Set ${setNumber}`,
    year,
    theme: themes[themeIndex],
    numParts: 500 + (lastDigits * 20),
    isRetired,
    imageUrl: `https://img.bricklink.com/ItemImage/SN/0/${setNumber}.png`
  };
}

/**
 * Searches eBay for a LEGO set to get current market prices
 * @param setNumber The LEGO set number
 * @returns Search results with pricing data
 */
export async function searchEbayForSet(setNumber: string): Promise<EbaySearchResult> {
  // In production, this would use the eBay API
  // For development, we'll simulate a response
  
  // Simulate a short delay like a real API
  await new Promise(resolve => setTimeout(resolve, 700));
  
  // Base price on the set number to ensure consistency
  const basePrice = 80 + (parseInt(setNumber.substring(0, 2)) * 5);
  
  // Generate random completed listings
  const completedListings = Array.from({ length: 8 }, (_, i) => {
    const daysAgo = i * 3;
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    
    const priceVariation = (Math.random() * 0.3) - 0.1; // -10% to +20%
    const price = Math.round((basePrice * (1 + priceVariation)) * 100) / 100;
    
    return {
      price,
      date: date.toISOString(),
      condition: Math.random() > 0.3 ? 'New' : 'Used'
    };
  });
  
  // Calculate average price from completed listings
  const averagePrice = completedListings.reduce((sum, listing) => sum + listing.price, 0) / completedListings.length;
  
  return {
    averagePrice: Math.round(averagePrice * 100) / 100,
    listingCount: 10 + Math.floor(Math.random() * 20),
    completedListings
  };
}

/**
 * Updates a LEGO set's current value based on external APIs
 * @param setNumber The LEGO set number
 * @returns Updated set information with current market value
 */
export async function updateLegoSetMarketValue(setNumber: string): Promise<{
  currentValue: number;
  sources: {
    bricklink: number;
    ebay: number;
  };
}> {
  // Get price data from multiple sources
  const [bricklinkData, ebayData] = await Promise.all([
    getBrickLinkPriceData(setNumber),
    searchEbayForSet(setNumber)
  ]);
  
  // Calculate weighted average from multiple sources
  // We weigh BrickLink more heavily as it's more specific to LEGO
  const bricklinkPrice = bricklinkData.newAvg;
  const ebayPrice = ebayData.averagePrice;
  
  const weightedAverage = (bricklinkPrice * 0.7) + (ebayPrice * 0.3);
  const currentValue = Math.round(weightedAverage * 100) / 100;
  
  return {
    currentValue,
    sources: {
      bricklink: bricklinkPrice,
      ebay: ebayPrice
    }
  };
}

/**
 * Fetches complete set information from multiple sources
 * @param setNumber The LEGO set number
 * @returns Complete set data ready to be added to the database
 */
export async function getCompleteSetData(setNumber: string): Promise<InsertLegoSet> {
  // Get detailed set data from BrickLink
  const setData = await getBrickLinkSetData(setNumber);
  
  // Get market value from multiple sources
  const marketValueData = await updateLegoSetMarketValue(setNumber);
  
  // Combine data from multiple sources
  return {
    setNumber: setData.setNumber,
    name: setData.name,
    theme: setData.theme,
    releaseYear: setData.year,
    pieceCount: setData.numParts,
    retailPrice: Math.round((marketValueData.currentValue * 0.7) * 100) / 100, // Estimate retail price as 70% of current value
    currentValue: marketValueData.currentValue,
    isRetired: setData.isRetired,
    imageUrl: setData.imageUrl
  };
}