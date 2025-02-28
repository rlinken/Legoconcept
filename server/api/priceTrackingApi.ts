// Interfaces for price tracking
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

// In-memory storage for price history
// In production, this would be stored in a database
const priceHistoryStore = new Map<string, PriceHistory>();

/**
 * Adds a new price point to a set's price history
 * @param setNumber The LEGO set number
 * @param price The price point to add
 * @param source The source of the price data (e.g., 'bricklink', 'ebay')
 */
export function addPricePoint(setNumber: string, price: number, source: string): void {
  const now = new Date().toISOString();
  const newPricePoint: PricePoint = {
    date: now,
    price,
    source
  };
  
  if (priceHistoryStore.has(setNumber)) {
    const history = priceHistoryStore.get(setNumber) as PriceHistory;
    history.pricePoints.push(newPricePoint);
    history.lastUpdated = now;
  } else {
    priceHistoryStore.set(setNumber, {
      setNumber,
      pricePoints: [newPricePoint],
      lastUpdated: now
    });
  }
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
  
  // Get the latest price points (up to 5) to calculate the current value
  const recentPrices = history.pricePoints
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);
  
  // Calculate the average of recent prices
  const sum = recentPrices.reduce((total, point) => total + point.price, 0);
  return sum / recentPrices.length;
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
  
  const now = new Date();
  const periodStart = new Date(now.getTime() - (periodDays * 24 * 60 * 60 * 1000));
  
  // Sort price points by date
  const sortedPoints = [...history.pricePoints].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  
  // Find the closest price point to the period start
  const startPoints = sortedPoints.filter(
    point => new Date(point.date) <= periodStart
  );
  
  if (startPoints.length === 0) {
    return null; // Not enough historical data
  }
  
  const startPrice = startPoints[startPoints.length - 1].price;
  const currentValue = getCurrentMarketValue(setNumber);
  
  if (currentValue === null) {
    return null;
  }
  
  // Calculate percentage growth
  return ((currentValue - startPrice) / startPrice) * 100;
}

/**
 * Simulates StockX-style price tracking by adding random price fluctuations
 * In a real implementation, this would fetch actual price data from APIs
 * @param setNumber The LEGO set number
 * @param basePrice The starting price to simulate from
 * @param days Number of days of history to simulate
 */
export function simulatePriceHistory(setNumber: string, basePrice: number, days = 90): void {
  const now = new Date();
  const sources = ['bricklink', 'ebay', 'marketplace', 'retail'];
  
  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    
    // Add some random price variation (±10%)
    const randomFactor = 0.9 + (Math.random() * 0.2); // Between 0.9 and 1.1
    
    // Add a slight upward trend over time
    const trendFactor = 1 + (i / days) * 0.1; // Between 1.0 and 1.1
    
    const price = basePrice * randomFactor * trendFactor;
    const source = sources[Math.floor(Math.random() * sources.length)];
    
    addPricePoint(setNumber, Math.round(price * 100) / 100, source);
  }
}