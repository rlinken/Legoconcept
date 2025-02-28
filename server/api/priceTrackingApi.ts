// In-memory price history (would be a database in production)
const priceHistoryStore = new Map<string, PriceHistory>();

interface PricePoint {
  date: string;
  price: number;
  source: string;
}

interface PriceHistory {
  setNumber: string;
  pricePoints: PricePoint[];
  lastUpdated: string;
}

/**
 * Adds a new price point to a set's price history
 * @param setNumber The LEGO set number
 * @param price The price point to add
 * @param source The source of the price data (e.g., 'bricklink', 'ebay')
 */
export function addPricePoint(setNumber: string, price: number, source: string): void {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  
  const newPricePoint: PricePoint = {
    date: today,
    price,
    source
  };
  
  // Get existing history or create new
  let history = priceHistoryStore.get(setNumber);
  
  if (!history) {
    history = {
      setNumber,
      pricePoints: [],
      lastUpdated: now.toISOString()
    };
  }
  
  // Add new price point
  history.pricePoints.push(newPricePoint);
  history.lastUpdated = now.toISOString();
  
  // Save back to store
  priceHistoryStore.set(setNumber, history);
}

/**
 * Gets the price history for a LEGO set
 * @param setNumber The LEGO set number
 * @returns The price history or null if no history exists
 */
export function getPriceHistory(setNumber: string): PriceHistory | null {
  return priceHistoryStore.get(setNumber) || null;
}

/**
 * Gets the current market value for a LEGO set based on the latest price points
 * @param setNumber The LEGO set number
 * @returns The current market value or null if no data exists
 */
export function getCurrentMarketValue(setNumber: string): number | null {
  const history = priceHistoryStore.get(setNumber);
  if (!history || history.pricePoints.length === 0) {
    return null;
  }
  
  // Get most recent price points
  const latestDate = history.pricePoints[history.pricePoints.length - 1].date;
  const latestPoints = history.pricePoints.filter(pp => pp.date === latestDate);
  
  // Calculate weighted average
  const totalWeight = latestPoints.reduce((sum, pp) => {
    const weight = pp.source === 'bricklink' ? 0.7 : 
                   pp.source === 'ebay' ? 0.3 : 0.2;
    return sum + weight;
  }, 0);
  
  const weightedSum = latestPoints.reduce((sum, pp) => {
    const weight = pp.source === 'bricklink' ? 0.7 : 
                   pp.source === 'ebay' ? 0.3 : 0.2;
    return sum + (pp.price * weight);
  }, 0);
  
  return Math.round((weightedSum / totalWeight) * 100) / 100;
}

/**
 * Calculates the price growth percentage over a given period
 * @param setNumber The LEGO set number
 * @param periodDays The number of days to look back (default: 30)
 * @returns The growth percentage or null if insufficient data
 */
export function calculateGrowthPercentage(setNumber: string, periodDays = 30): number | null {
  const history = priceHistoryStore.get(setNumber);
  if (!history || history.pricePoints.length < 2) {
    return null;
  }
  
  // Sort price points by date
  const sortedPoints = [...history.pricePoints]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  // Get current value
  const currentValue = getCurrentMarketValue(setNumber);
  if (!currentValue) return null;
  
  // Find price point closest to periodDays ago
  const now = new Date();
  const targetDate = new Date(now);
  targetDate.setDate(targetDate.getDate() - periodDays);
  
  // Find the closest date before the target date
  let closestPoint: PricePoint | null = null;
  for (const point of sortedPoints) {
    const pointDate = new Date(point.date);
    if (pointDate <= targetDate) {
      closestPoint = point;
    } else {
      break;
    }
  }
  
  // If no price point found within period, use earliest available
  if (!closestPoint && sortedPoints.length > 0) {
    closestPoint = sortedPoints[0];
  }
  
  if (!closestPoint) return null;
  
  // Calculate growth percentage
  const growthPercentage = ((currentValue - closestPoint.price) / closestPoint.price) * 100;
  return Math.round(growthPercentage * 100) / 100;
}

/**
 * Simulates StockX-style price tracking by adding random price fluctuations
 * In a real implementation, this would fetch actual price data from APIs
 * @param setNumber The LEGO set number
 * @param basePrice The starting price to simulate from
 * @param days Number of days of history to simulate
 */
export function simulatePriceHistory(setNumber: string, basePrice: number, days = 90): void {
  // Clear existing history
  priceHistoryStore.delete(setNumber);
  
  const now = new Date();
  let currentPrice = basePrice;
  
  // Generate price points with realistic fluctuations
  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    // Larger trend - overall 5-10% increase over the period
    const trendFactor = 1 + ((days - i) / days) * (0.05 + Math.random() * 0.05);
    
    // Daily fluctuation - small random changes
    const fluctuation = 1 + (Math.random() * 0.04) - 0.02; // -2% to +2%
    
    // Price for this date with trend and fluctuation
    const price = Math.round((basePrice * trendFactor * fluctuation) * 100) / 100;
    
    // Add BrickLink price
    addPricePoint(setNumber, price, 'bricklink');
    
    // Add eBay price (slightly different)
    const ebayPrice = Math.round((price * (1 + (Math.random() * 0.1) - 0.05)) * 100) / 100;
    addPricePoint(setNumber, ebayPrice, 'ebay');
    
    // Update current price for next iteration
    currentPrice = price;
  }
}