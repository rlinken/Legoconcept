/**
 * Data Accuracy Service
 * Ensures pricing data is authentic and properly sourced
 */

import * as brickEconomyApi from './brickEconomyApi';
import * as brickLinkApi from './brickLinkApi';

export interface DataSource {
  name: string;
  status: 'connected' | 'disconnected' | 'error';
  reliability: 'high' | 'medium' | 'low';
  lastTested: Date;
}

export interface PriceDataQuality {
  score: number; // 0-100
  sources: DataSource[];
  warnings: string[];
  recommendations: string[];
}

export interface AuthenticPriceData {
  setNumber: string;
  currentValue: number | null;
  buyPrice: number | null;
  sellPrice: number | null;
  retailPrice: number | null;
  quality: PriceDataQuality;
  lastUpdated: Date;
  sources: {
    brickLink?: any;
    brickEconomy?: any;
  };
}

/**
 * Get authentic pricing data with quality assessment
 */
export async function getAuthenticPriceData(setNumber: string): Promise<AuthenticPriceData> {
  const sources: DataSource[] = [];
  const warnings: string[] = [];
  const recommendations: string[] = [];
  const sourceData: any = {};

  // Test BrickLink connection and get data
  let brickLinkData = null;
  try {
    const brickLinkStatus = await brickLinkApi.testBrickLinkConnection();
    if (brickLinkStatus.connected) {
      brickLinkData = await brickLinkApi.getPriceGuide(setNumber);
      sources.push({
        name: 'BrickLink',
        status: 'connected',
        reliability: 'high',
        lastTested: new Date()
      });
      sourceData.brickLink = brickLinkData;
    } else {
      sources.push({
        name: 'BrickLink',
        status: 'error',
        reliability: 'high',
        lastTested: new Date()
      });
      warnings.push('BrickLink API connection failed - missing primary marketplace data');
      recommendations.push('Check BrickLink API credentials and IP allowlist');
    }
  } catch (error) {
    sources.push({
      name: 'BrickLink',
      status: 'error',
      reliability: 'high',
      lastTested: new Date()
    });
    warnings.push('BrickLink API error - unable to get authentic marketplace prices');
  }

  // Test Brick Economy connection and get data
  let brickEconomyData = null;
  try {
    const brickEconomyStatus = await brickEconomyApi.testBrickEconomyConnection();
    if (brickEconomyStatus.success) {
      brickEconomyData = await brickEconomyApi.getSetMarketData(setNumber);
      sources.push({
        name: 'Brick Economy',
        status: 'connected',
        reliability: 'medium',
        lastTested: new Date()
      });
      sourceData.brickEconomy = brickEconomyData;
    } else {
      sources.push({
        name: 'Brick Economy',
        status: 'error',
        reliability: 'medium',
        lastTested: new Date()
      });
      warnings.push('Brick Economy API connection failed');
    }
  } catch (error) {
    sources.push({
      name: 'Brick Economy',
      status: 'error',
      reliability: 'medium',
      lastTested: new Date()
    });
    warnings.push('Brick Economy API error');
  }

  // Calculate data quality score
  let qualityScore = 0;
  const connectedSources = sources.filter(s => s.status === 'connected');
  
  if (connectedSources.find(s => s.name === 'BrickLink')) {
    qualityScore += 70; // BrickLink is primary source
  }
  if (connectedSources.find(s => s.name === 'Brick Economy')) {
    qualityScore += 30; // Secondary source
  }

  // Determine pricing data
  let currentValue = null;
  let buyPrice = null;
  let sellPrice = null;
  let retailPrice = null;

  if (brickLinkData) {
    // BrickLink provides the most accurate buy/sell prices
    buyPrice = brickLinkData.avg_price || null;
    sellPrice = brickLinkData.max_price || brickLinkData.avg_price || null;
    currentValue = brickLinkData.avg_price || null;
  } else if (brickEconomyData) {
    // Fallback to Brick Economy
    currentValue = brickEconomyData.currentValue;
    retailPrice = brickEconomyData.retailPrice;
    warnings.push('Using Brick Economy data only - may not reflect current marketplace prices');
    recommendations.push('Fix BrickLink connection for accurate buy/sell prices');
  } else {
    warnings.push('No authentic pricing data available - all API sources failed');
    recommendations.push('Check API credentials and connections');
  }

  // Add warnings based on data quality
  if (qualityScore < 50) {
    warnings.push('Low data quality - pricing may not be accurate');
  }
  if (!buyPrice || !sellPrice) {
    warnings.push('Missing buy/sell price data - cannot provide trading guidance');
  }

  return {
    setNumber,
    currentValue,
    buyPrice,
    sellPrice,
    retailPrice,
    quality: {
      score: qualityScore,
      sources,
      warnings,
      recommendations
    },
    lastUpdated: new Date(),
    sources: sourceData
  };
}

/**
 * Validate if pricing data is from authentic sources
 */
export function validateDataAuthenticity(priceData: any): boolean {
  // Check if data comes from real API sources
  if (!priceData || typeof priceData !== 'object') {
    return false;
  }

  // Look for authentic source indicators
  const hasAuthenticSource = 
    priceData.source === 'bricklink' ||
    priceData.source === 'brick-economy' ||
    priceData.sources?.brickLink ||
    priceData.sources?.brickEconomy;

  return hasAuthenticSource;
}

/**
 * Get comprehensive API status for data accuracy assessment
 */
export async function getDataSourceStatus(): Promise<{
  overall: 'excellent' | 'good' | 'poor' | 'critical';
  sources: DataSource[];
  dataQuality: string;
  recommendations: string[];
}> {
  const sources: DataSource[] = [];
  const recommendations: string[] = [];

  // Test BrickLink
  try {
    const brickLinkTest = await brickLinkApi.testBrickLinkConnection();
    sources.push({
      name: 'BrickLink',
      status: brickLinkTest.connected ? 'connected' : 'error',
      reliability: 'high',
      lastTested: new Date()
    });
    
    if (!brickLinkTest.connected) {
      recommendations.push('Fix BrickLink API connection for accurate marketplace data');
    }
  } catch (error) {
    sources.push({
      name: 'BrickLink',
      status: 'error',
      reliability: 'high',
      lastTested: new Date()
    });
  }

  // Test Brick Economy
  try {
    const brickEconomyTest = await brickEconomyApi.testBrickEconomyConnection();
    sources.push({
      name: 'Brick Economy',
      status: brickEconomyTest.success ? 'connected' : 'error',
      reliability: 'medium',
      lastTested: new Date()
    });
  } catch (error) {
    sources.push({
      name: 'Brick Economy',
      status: 'error',
      reliability: 'medium',
      lastTested: new Date()
    });
  }

  // Determine overall status
  const connectedSources = sources.filter(s => s.status === 'connected');
  const hasBrickLink = connectedSources.find(s => s.name === 'BrickLink');
  const hasBrickEconomy = connectedSources.find(s => s.name === 'Brick Economy');

  let overall: 'excellent' | 'good' | 'poor' | 'critical';
  let dataQuality: string;

  if (hasBrickLink && hasBrickEconomy) {
    overall = 'excellent';
    dataQuality = 'High-quality authentic pricing data from multiple sources';
  } else if (hasBrickLink) {
    overall = 'good';
    dataQuality = 'Good authentic pricing data from primary marketplace';
  } else if (hasBrickEconomy) {
    overall = 'poor';
    dataQuality = 'Limited pricing data - missing primary marketplace information';
    recommendations.push('Connect to BrickLink for accurate buy/sell prices');
  } else {
    overall = 'critical';
    dataQuality = 'No authentic pricing data available';
    recommendations.push('Check all API connections and credentials');
  }

  return {
    overall,
    sources,
    dataQuality,
    recommendations
  };
}