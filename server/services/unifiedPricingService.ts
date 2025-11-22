/**
 * Unified Pricing Service
 * Combines data from multiple API sources to provide the most accurate pricing information
 */

import * as brickEconomyApi from '../api/brickEconomyApi';
import * as externalApis from '../api/externalApis';
import * as rebrickableApi from '../api/rebrickableApi';
import * as ebayApi from '../api/ebayApi';
import { LegoSet } from '../../shared/schema';
import { storage } from '../storage';

/**
 * Data confidence levels
 */
export enum DataConfidence {
  HIGH = 'high',     // Direct, recent API data
  MEDIUM = 'medium', // Slightly older or inferential data
  LOW = 'low',       // Fallback or calculated data
}

/**
 * Price data with source information and confidence level
 */
export interface PriceData {
  currentValue: number;
  retailPrice: number;
  minMarketPrice?: number;
  maxMarketPrice?: number;
  lastUpdated: string;
  source: string;
  confidence: DataConfidence;
  changePercent30Days?: number;
  changePercent90Days?: number;
  salesVelocity?: number;
  isAtRetail?: boolean; // Indicates if the set is available at retail
}

/**
 * Price history data point
 */
export interface PriceHistoryPoint {
  date: string;
  price: number;
  source: string;
}

/**
 * Investment metrics for a set
 */
export interface InvestmentMetrics {
  estimatedROI: number;
  salesRank: number;
  demandIndex: number;
  retirementRisk: number;
  investmentRating: string;
  priceVolatility: number;
  recommendedAction: 'buy' | 'hold' | 'sell';
  similarSetsPerformance: {
    setNumber: string;
    name: string;
    retirementDate: string;
    appreciationRate: number;
  }[];
}

/**
 * Get current market price data from all available sources
 * and return the most accurate data
 * @param setNumber LEGO set number
 * @returns Combined price data with metadata
 */
export async function getUnifiedPriceData(setNumber: string): Promise<PriceData> {
  // Prioritize Brick Economy by trying it first directly instead of in parallel
  console.log(`[UnifiedPricingService] Getting price data for set ${setNumber}`);
  
  // Start by getting the set data from our database to determine if it's retired
  // This helps us prioritize data sources correctly
  const legoSet = await storage.getLegoSetByNumber(setNumber);
  const isRetired = legoSet ? legoSet.isRetired : false;
  const releaseYear = legoSet ? legoSet.releaseYear : new Date().getFullYear();
  const setRetailPrice = legoSet ? legoSet.retailPrice : 0;
  
  console.log(`[UnifiedPricingService] Set ${setNumber} details: retired=${isRetired}, releaseYear=${releaseYear}, retailPrice=${setRetailPrice}`);
  
  // For current sets, prioritize retail price if available
  if (legoSet && !isRetired && setRetailPrice > 0) {
    console.log(`[UnifiedPricingService] Using retail price for currently available set ${setNumber}`);
    
    // For current sets, market price should closely match retail price
    // with some adjustments based on market conditions
    const marketAdjustment = isNewSet(releaseYear) ? 0.95 : 1.05; // New sets often discounted, older ones with premium
    
    return {
      currentValue: Math.round(setRetailPrice * marketAdjustment),
      retailPrice: setRetailPrice,
      lastUpdated: new Date().toISOString(),
      source: 'retail-price',
      confidence: DataConfidence.HIGH,
      // Additional data to indicate this is an available set at retail
      isAtRetail: true,
      changePercent30Days: 0, // Retail prices are stable
      salesVelocity: isNewSet(releaseYear) ? 0.8 : 0.6 // New sets sell faster
    };
  }
  
  try {
    // Try Brick Economy API first (primary source)
    console.log(`[UnifiedPricingService] Trying Brick Economy API for set ${setNumber}`);
    const brickEconomyData = await brickEconomyApi.getSetMarketData(setNumber);
    
    console.log(`[UnifiedPricingService] Brick Economy response:`, {
      hasData: !!brickEconomyData,
      currentValue: brickEconomyData?.currentValue,
      retailPrice: brickEconomyData?.retailPrice
    });
    
    // If we have valid Brick Economy data, return it immediately
    if (brickEconomyData && brickEconomyData.currentValue > 0) {
      console.log(`[UnifiedPricingService] Using Brick Economy data for set ${setNumber} with value: ${brickEconomyData.currentValue}`);
      
      // Use retail price from our database if it's more accurate than API
      const finalRetailPrice = (setRetailPrice > 0) ? setRetailPrice : (brickEconomyData.retailPrice || 0);
      
      // Log the full transformed object
      // Note: Brick Economy alone provides medium confidence since BrickLink is the primary marketplace source
      const result = {
        currentValue: brickEconomyData.currentValue,
        retailPrice: finalRetailPrice,
        minMarketPrice: brickEconomyData.minMarketPrice || undefined,
        maxMarketPrice: brickEconomyData.maxMarketPrice || undefined,
        lastUpdated: brickEconomyData.lastUpdated || new Date().toISOString(),
        source: 'brick-economy',
        confidence: DataConfidence.MEDIUM, // Medium confidence - missing primary BrickLink marketplace data
        changePercent30Days: brickEconomyData.valueChangePercent30Days || undefined,
        changePercent90Days: brickEconomyData.valueChangePercent90Days || undefined,
        salesVelocity: brickEconomyData.salesVelocity || undefined
      };
      
      console.log(`[UnifiedPricingService] Returning Brick Economy data:`, result);
      return result;
    } else {
      console.log(`[UnifiedPricingService] No valid Brick Economy data available for set ${setNumber}, falling back to other sources`);
    }
  } catch (error) {
    console.error(`[UnifiedPricingService] Error fetching Brick Economy data for set ${setNumber}:`, error);
    // Continue to fallback sources
  }
  
  // Start with a default data structure
  const defaultData: PriceData = {
    currentValue: 0,
    retailPrice: setRetailPrice || 0,
    lastUpdated: new Date().toISOString(),
    source: 'calculated',
    confidence: DataConfidence.LOW
  };

  // Try BrickLink as secondary source
  let brickLinkData = null;
  try {
    brickLinkData = await externalApis.getBrickLinkPriceData(setNumber);
  } catch (error) {
    console.error(`Error fetching BrickLink data for set ${setNumber}:`, error);
  }

  // Third option: BrickLink data
  if (brickLinkData && brickLinkData.newAvg > 0) {
    console.log(`Using BrickLink data for set ${setNumber}`);
    
    // Use retail price from our database if available
    const finalRetailPrice = (setRetailPrice > 0) ? setRetailPrice : (brickLinkData.currentRetailPrice || 0);
    
    return {
      currentValue: brickLinkData.newAvg,
      retailPrice: finalRetailPrice,
      lastUpdated: brickLinkData.lastUpdated || new Date().toISOString(),
      source: 'bricklink',
      confidence: DataConfidence.MEDIUM
    };
  }

  // Last resort: Estimate based on set data from our database
  if (legoSet) {
    // Calculate a value based on our estimation logic, which now
    // prioritizes retail price for non-retired sets
    const estimatedValue = estimateValueFromSetData(legoSet);
    
    return {
      currentValue: estimatedValue,
      retailPrice: setRetailPrice || 0,
      lastUpdated: new Date().toISOString(),
      source: isRetired ? 'estimated' : 'retail-price',
      confidence: isRetired ? DataConfidence.LOW : DataConfidence.MEDIUM
    };
  }

  return defaultData;
}

/**
 * Determine if a set is new (released in current or previous year)
 * @param releaseYear The year the set was released
 * @returns true if the set is considered new
 */
function isNewSet(releaseYear: number): boolean {
  const currentYear = new Date().getFullYear();
  return releaseYear >= currentYear - 1;
}

/**
 * Get price history data from BrickEconomy
 * @param setNumber LEGO set number
 * @returns Array of price history points
 */
export async function getUnifiedPriceHistory(setNumber: string): Promise<PriceHistoryPoint[]> {
  try {
    // Get price history from Brick Economy
    const brickEconomyHistory = await brickEconomyApi.getSetPriceHistory(setNumber);
    
    const historyPoints: PriceHistoryPoint[] = [];
    
    // Process Brick Economy data
    if (brickEconomyHistory && Array.isArray(brickEconomyHistory)) {
      brickEconomyHistory.forEach((point: { date: string; price: number }) => {
        historyPoints.push({
          date: point.date,
          price: point.price,
          source: 'brick-economy'
        });
      });
    }
    
    // Sort by date
    return historyPoints.sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );
  } catch (error) {
    console.error(`Error getting price history for set ${setNumber}:`, error);
    return [];
  }
}

/**
 * Get investment metrics and projections for a LEGO set
 * @param setNumber LEGO set number
 * @returns Investment metrics
 */
export async function getUnifiedInvestmentMetrics(setNumber: string): Promise<InvestmentMetrics | null> {
  // Try to get metrics from Brick Economy first
  const brickEconomyMetrics = await brickEconomyApi.getInvestmentMetrics(setNumber).catch(() => null);
  
  if (brickEconomyMetrics) {
    return {
      estimatedROI: brickEconomyMetrics.estimatedROI || 0,
      salesRank: brickEconomyMetrics.salesRank || 0,
      demandIndex: brickEconomyMetrics.demandIndex || 0,
      retirementRisk: brickEconomyMetrics.retirementRisk || 0,
      investmentRating: brickEconomyMetrics.investmentRating || 'Unknown',
      priceVolatility: brickEconomyMetrics.priceVolatility || 0,
      recommendedAction: brickEconomyMetrics.recommendedAction || 'hold',
      similarSetsPerformance: brickEconomyMetrics.similarSetsPerformance || []
    };
  }
  
  // If no Brick Economy data, calculate our own metrics
  const legoSet = await storage.getLegoSetByNumber(setNumber);
  if (!legoSet) return null;
  
  const priceData = await getUnifiedPriceData(setNumber);
  const priceHistory = await getUnifiedPriceHistory(setNumber);
  
  // Calculate basic investment metrics
  const calculateOwnMetrics = (): InvestmentMetrics => {
    const currentValue = priceData.currentValue;
    const retailPrice = legoSet.retailPrice || priceData.retailPrice;
    const releaseYear = legoSet.releaseYear || new Date().getFullYear() - 2;
    const ageInYears = new Date().getFullYear() - releaseYear;
    
    // Calculate ROI
    const roi = retailPrice > 0 ? (currentValue - retailPrice) / retailPrice : 0;
    
    // Calculate annual appreciation rate
    const annualAppreciation = ageInYears > 0 ? roi / ageInYears : 0;
    
    // Base retirement risk on age
    let retirementRisk = 0;
    if (ageInYears < 2) retirementRisk = 0.1;
    else if (ageInYears < 4) retirementRisk = 0.4;
    else if (ageInYears < 6) retirementRisk = 0.7;
    else retirementRisk = 0.9;
    
    // Determine investment rating based on ROI and age
    let investmentRating = 'Average';
    if (roi > 0.5) investmentRating = 'Excellent';
    else if (roi > 0.2) investmentRating = 'Good';
    else if (roi < 0) investmentRating = 'Poor';
    
    // Determine recommended action
    let recommendedAction: 'buy' | 'hold' | 'sell' = 'hold';
    if (annualAppreciation > 0.15) recommendedAction = 'buy';
    if (retirementRisk > 0.8 && roi < 0.1) recommendedAction = 'sell';
    
    return {
      estimatedROI: parseFloat(roi.toFixed(2)),
      salesRank: 0, // Not enough data to calculate
      demandIndex: 0.5, // Default neutral value
      retirementRisk,
      investmentRating,
      priceVolatility: calculateVolatility(priceHistory),
      recommendedAction,
      similarSetsPerformance: [] // Not available without API data
    };
  };
  
  return calculateOwnMetrics();
}

/**
 * Calculate price volatility from history data
 * @param history Price history data
 * @returns Volatility value (0-1)
 */
function calculateVolatility(history: PriceHistoryPoint[]): number {
  if (history.length < 2) return 0;
  
  let sum = 0;
  let prevPrice = history[0].price;
  
  for (let i = 1; i < history.length; i++) {
    const percentChange = Math.abs((history[i].price - prevPrice) / prevPrice);
    sum += percentChange;
    prevPrice = history[i].price;
  }
  
  // Average change as a fraction
  const avgChange = sum / (history.length - 1);
  
  // Normalize to 0-1 range
  return Math.min(avgChange * 5, 1);
}

/**
 * Estimate a set's value based on its data when no market data is available
 * @param set LEGO set data
 * @returns Estimated current value
 */
function estimateValueFromSetData(set: LegoSet): number {
  const { retailPrice, releaseYear, pieceCount, isRetired } = set;
  const currentYear = new Date().getFullYear();
  const ageInYears = currentYear - releaseYear;
  
  // Base value on retail price if available
  let estimatedValue = retailPrice || 0;
  
  // If no retail price, estimate based on piece count
  if (estimatedValue === 0 && pieceCount > 0) {
    estimatedValue = pieceCount * 0.07; // Approx $0.07 per piece
  }
  
  // For non-retired sets, use a more sophisticated approach based on market dynamics
  if (!isRetired) {
    if (retailPrice > 0) {
      // Generate a more realistic market adjustment that considers:
      // 1. Set popularity (approximated by theme)
      // 2. Age of the set
      // 3. Market availability (based on age and theme)
      
      // Popular themes that often experience high demand even for current sets
      const popularThemes = ['Star Wars', 'Harry Potter', 'Ideas', 'Creator Expert', 'Icons', 'Architecture'];
      const isPopularTheme = set.theme && popularThemes.some(theme => set.theme.includes(theme));
      
      // For brand new sets (< 1 year old), we often see retail discounts by 5-10%
      if (ageInYears < 1) {
        // Popular new sets might be at retail or even have slight premium if hard to find
        if (isPopularTheme) {
          // UCS, exclusives and limited sets can command premiums even when new
          if (set.name.includes('UCS') || set.name.includes('Exclusive') || set.name.includes('Limited Edition')) {
            return Math.round(retailPrice * 1.05); // 5% premium for exclusive new sets
          }
          return Math.round(retailPrice); // Popular themes generally maintain retail price
        }
        // Most sets see discounts in the first year at major retailers
        return Math.round(retailPrice * 0.9); // 10% average discount for new regular sets
      } 
      // For sets 1-2 years old but not retired
      else if (ageInYears < 2) {
        if (isPopularTheme) {
          // Limited availability premium for popular sets approaching retirement
          return Math.round(retailPrice * 1.05); // 5% premium
        }
        return Math.round(retailPrice * 0.95); // 5% discount on less popular themes
      }
      // Sets older than 2 years but still not retired often see price fluctuations
      else {
        // Older non-retired sets from popular themes can command higher premiums
        // as they're often nearing retirement and stock becomes limited
        if (isPopularTheme) {
          return Math.round(retailPrice * 1.15); // 15% premium for popular older sets
        }
        // Other older sets might still see mixed pricing
        return Math.round(retailPrice * 1.0); // At retail or slight discount/premium
      }
    }
  } else {
    // For retired sets, apply appropriate appreciation factors
    
    // Apply realistic age appreciation factor
    const ageAppreciation = 1 + (ageInYears * 0.035); // Approx 3.5% per year
    estimatedValue *= ageAppreciation;
    
    // Apply retirement premium based on years retired
    const yearsRetired = Math.max(1, ageInYears - 1);
    
    if (yearsRetired <= 2) {
      estimatedValue *= 1.1; // 10% premium for recently retired sets
    } else if (yearsRetired <= 5) {
      estimatedValue *= 1.2; // 20% premium for sets retired 3-5 years ago
    } else {
      estimatedValue *= 1.25; // 25% premium for sets retired more than 5 years ago
    }
    
    // Apply market adjustment to align with real-world data
    estimatedValue *= 0.85;
  }
  
  return Math.round(estimatedValue);
}

/**
 * Test connections to all pricing data sources
 * @returns Results of connection tests
 */
export async function testAllPricingConnections() {
  // Use Promise.all to run tests in parallel for efficiency
  const [brickEconomyResult, ebayResult] = await Promise.all([
    // BrickEconomy API test
    brickEconomyApi.testBrickEconomyConnection().catch(() => ({ 
      connected: false, 
      message: 'Connection test failed',
      data: { source: 'brick-economy', status: 'error' }
    })),
    
    // eBay API test
    ebayApi.testEbayConnection().catch(() => ({
      connected: false,
      message: 'Connection test failed',
      data: { source: 'ebay', status: 'error' }
    }))
  ]);
  
  return {
    brickEconomy: brickEconomyResult,
    ebay: ebayResult
  };
}

/**
 * Update a set's price information in the database using the latest data
 * @param setNumber LEGO set number
 * @returns Updated set data or null if set not found
 */
export async function updateSetPriceInDatabase(setNumber: string): Promise<LegoSet | null> {
  const set = await storage.getLegoSetByNumber(setNumber);
  if (!set) return null;
  
  const priceData = await getUnifiedPriceData(setNumber);
  
  // Update set with new price data
  const updatedSet = await storage.updateLegoSet(set.id, {
    currentValue: priceData.currentValue,
    retailPrice: priceData.retailPrice || set.retailPrice
  });
  
  return updatedSet || null;
}