import { GrowthDataPoint, ThemePerformance, TrendingSet } from "./types";

// Mock growth chart data
export const growthChartData: GrowthDataPoint[] = [
  { date: "Jan", value: 10000 },
  { date: "Feb", value: 9800 },
  { date: "Mar", value: 10200 },
  { date: "Apr", value: 10500 },
  { date: "May", value: 10800 },
  { date: "Jun", value: 11000 },
  { date: "Jul", value: 11500 },
  { date: "Aug", value: 11200 },
  { date: "Sep", value: 11600 },
  { date: "Oct", value: 12000 },
  { date: "Nov", value: 12400 },
  { date: "Dec", value: 12500 },
];

// Mock theme performance data
export const themePerformanceData: ThemePerformance[] = [
  { theme: "Star Wars", growth: 18.4, percentage: 92 },
  { theme: "Harry Potter", growth: 15.2, percentage: 85 },
  { theme: "Ideas", growth: 12.7, percentage: 76 },
  { theme: "Creator Expert", growth: 9.8, percentage: 65 },
  { theme: "Technic", growth: 7.3, percentage: 55 },
  { theme: "City", growth: -2.1, percentage: 10 }, // Negative growth is appropriately smaller
];

// Mock trending sets data
export const trendingSetsData: TrendingSet[] = [
  {
    id: 4,
    setNumber: "71043",
    name: "Hogwarts Castle",
    theme: "Harry Potter",
    currentValue: 499.99,
    growth: 24.5,
    // Use reliable image URL from LEGO.com
    imageUrl: "https://www.lego.com/cdn/cs/set/assets/blt553a6f45ece2a8eb/71043.jpg"
  },
  {
    id: 2,
    setNumber: "10283",
    name: "NASA Space Shuttle Discovery",
    theme: "Creator Expert",
    currentValue: 319.99,
    growth: 18.7,
    // Use reliable image URL from LEGO.com
    imageUrl: "https://www.lego.com/cdn/cs/set/assets/blt3c435efc3f856b9b/10283.jpg"
  },
  {
    id: 1,
    setNumber: "21327",
    name: "LEGO Ideas Typewriter",
    theme: "Ideas",
    currentValue: 279.99,
    growth: 15.2,
    // Use reliable image URL from LEGO.com
    imageUrl: "https://www.lego.com/cdn/cs/set/assets/blt3f33c487eedec406/21327.jpg"
  },
];

// Function to calculate portfolio statistics
export function calculatePortfolioStats(collections: any[]) {
  if (!collections || collections.length === 0) {
    return {
      totalValue: 0,
      investmentValue: 0,
      totalROI: 0,
      collectionSize: 0,
      listedForSale: 0,
    };
  }

  const totalValue = collections.reduce((sum, item) => sum + item.legoSet.currentValue, 0);
  const investmentValue = collections.reduce((sum, item) => sum + item.purchasePrice, 0);
  const roi = ((totalValue - investmentValue) / investmentValue) * 100;
  const listedForSale = collections.filter(item => item.forSale).length;

  return {
    totalValue,
    investmentValue,
    totalROI: roi,
    collectionSize: collections.length,
    listedForSale,
  };
}
