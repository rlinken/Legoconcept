/**
 * Unified Pricing Service
 * Combines data from multiple API sources to provide the most accurate pricing information
 */

import * as brickEconomyApi from '../api/brickEconomyApi';
import * as externalApis from '../api/externalApis';
import * as rebrickableApi from '../api/rebrickableApi';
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
      
      // Log the full transformed object
      const result = {
        currentValue: brickEconomyData.currentValue,
        retailPrice: brickEconomyData.retailPrice || 0,
        minMarketPrice: brickEconomyData.minMarketPrice || undefined,
        maxMarketPrice: brickEconomyData.maxMarketPrice || undefined,
        lastUpdated: brickEconomyData.lastUpdated || new Date().toISOString(),
        source: 'brick-economy',
        confidence: DataConfidence.HIGH,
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
    retailPrice: 0,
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
    return {
      currentValue: brickLinkData.newAvg,
      retailPrice: brickLinkData.currentRetailPrice || 0,
      lastUpdated: brickLinkData.lastUpdated || new Date().toISOString(),
      source: 'bricklink',
      confidence: DataConfidence.MEDIUM
    };
  }

  // Last resort: Estimate based on set data from our database
  const legoSet = await storage.getLegoSetByNumber(setNumber);
  if (legoSet) {
    // Calculate a value based on our estimation logic, which now
    // prioritizes retail price for non-retired sets
    const estimatedValue = estimateValueFromSetData(legoSet);
    
    return {
      currentValue: estimatedValue,
      retailPrice: legoSet.retailPrice || 0,
      lastUpdated: new Date().toISOString(),
      source: legoSet.isRetired ? 'estimated' : 'retail-price',
      confidence: legoSet.isRetired ? DataConfidence.LOW : DataConfidence.MEDIUM
    };
  }

  return defaultData;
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
  
  // For non-retired sets, use retail price as the current value
  if (!isRetired) {
    // Non-retired sets should use their retail price as the current value
    // (with a small adjustment based on very recent market trends)
    if (retailPrice > 0) {
      // For brand new sets (< 1 year old), we might see slight discounts in the market
      if (ageInYears < 1) {
        return Math.round(retailPrice * 0.95); // 5% discount is common for new sets
      }
      // For sets 1-2 years old but not retired, price stays close to retail
      else if (ageInYears < 2) {
        return Math.round(retailPrice);
      }
      // Sets older than 2 years but still not retired might see small premium
      else {
        return Math.round(retailPrice * 1.05);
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
  const results = {
    brickEconomy: await brickEconomyApi.testBrickEconomyConnection().catch(() => ({ 
      success: false, 
      message: 'Connection test failed' 
    }))
  };
  
  return results;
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