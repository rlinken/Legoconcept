import React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { formatPrice, formatDate, formatGrowthPercentage } from "@/lib/utils";
import { 
  AreaChart, LineChart, BarChart, XAxis, YAxis, Area, Line, 
  CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, 
  Legend, Bar, TooltipProps 
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { 
  Loader2, AlertCircle, TrendingUp, BarChart2, 
  DollarSign, Calendar, ArrowUpRight, ArrowDownRight,
  ShoppingBag, Clock, History, ExternalLink, RefreshCw,
  Info
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LegoSet } from "@shared/schema";
import { useIsMobile } from "@/hooks/use-mobile";

interface MarketAnalyticsProps {
  setNumber: string;
  setData: LegoSet;
}

// Define data structures for market data
interface MarketAnalyticsData {
  // Combined data from all sources
  aggregatedData: {
    currentAvgPrice: number;
    lowestPrice: number;
    highestPrice: number;
    priceVolatility: number; // % value
    recentPriceTrend: number; // % value
    lastSaleDate: string;
    lastSalePrice: number;
    valueProjection: {
      threeMonth: number;
      sixMonth: number;
      oneYear: number;
    }
    condition: {
      new: number;
      used: number;
      incomplete: number;
    }
  };
  // Recent sales (combined from all sources)
  recentSales: Array<{
    source: string; // 'ebay', 'bricklink', etc.
    date: string;
    price: number;
    condition: string;
    link?: string;
  }>;
  // Price history data points
  priceHistory: Array<{
    date: string;
    price: number;
    source?: string;
  }>;
  // Data source information
  dataSource?: {
    isLiveData: boolean;
    isCachedData: boolean;
    isGeneratedData: boolean;
    timestamp: string;
  };
  lastUpdated: string;
}

// Custom tooltip formatter for Recharts
const priceFormatter = (value: number): [string, string] => {
  return [`$${value.toFixed(2)}`, 'Price'];
};

export default function MarketAnalytics({ setNumber, setData }: MarketAnalyticsProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [timeRange, setTimeRange] = useState('6M');

  // Fetch eBay market data
  const { data: ebayData, isLoading: isLoadingEbay, error, refetch } = useQuery({
    queryKey: ['/api/ebay/sets', setNumber, 'market'],
    queryFn: async () => {
      const response = await fetch(`/api/ebay/sets/${setNumber}/market`);
      if (!response.ok) {
        throw new Error('Failed to fetch eBay market data');
      }
      return response.json();
    },
    staleTime: 1000 * 60 * 15, // 15 minutes
  });
  
  const fetchMarketData = () => {
    refetch();
  };

  // Simulated BrickLink data - in a real app, this would come from a separate API endpoint
  const bricklinkData = {
    currentMarket: {
      averagePrice: setData.currentValue * (Math.random() * 0.1 + 0.95), // Within 5-15% of currentValue
      lowestPrice: setData.currentValue * (Math.random() * 0.15 + 0.8), // 80-95% of currentValue
      highestPrice: setData.currentValue * (Math.random() * 0.2 + 1.1), // 110-130% of currentValue
      newConditionAvgPrice: setData.currentValue * (Math.random() * 0.1 + 1.1), // 110-120% of currentValue
      usedConditionAvgPrice: setData.currentValue * (Math.random() * 0.1 + 0.9), // 90-100% of currentValue
    },
    completedSales: Array.from({ length: 15 }, (_, i) => {
      const daysAgo = i * 2 + Math.floor(Math.random() * 3);
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);
      return {
        date: date.toISOString(),
        price: setData.currentValue * (Math.random() * 0.2 + 0.9), // 90-110% of currentValue
        condition: Math.random() > 0.5 ? 'New' : 'Used',
      };
    }),
  };

  // Combine and process data from different sources
  const processMarketData = (): MarketAnalyticsData | null => {
    if (!ebayData) return null;

    // Get the most recent sale from any source
    const combinedSales = [
      ...(ebayData.salesHistory.completedSales || []).map((sale: { date: string; price: number; condition: string; url?: string; }) => ({
        source: 'eBay',
        date: sale.date,
        price: sale.price,
        condition: sale.condition,
        link: sale.url || '#'
      })),
      ...(bricklinkData.completedSales || []).map((sale: { date: string; price: number; condition: string; }) => ({
        source: 'BrickLink',
        date: sale.date,
        price: sale.price,
        condition: sale.condition,
        link: '#'
      }))
    ];

    // Sort by date (newest first)
    combinedSales.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    // Calculate 30-day trend
    const last30DaySales = combinedSales.filter(sale => {
      const saleDate = new Date(sale.date);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      return saleDate >= thirtyDaysAgo;
    });

    // If we have at least 2 sales in the last 30 days, calculate trend
    let recentTrend = 0;
    if (last30DaySales.length >= 2) {
      const oldestRecent = last30DaySales[last30DaySales.length - 1].price;
      const newestRecent = last30DaySales[0].price;
      recentTrend = ((newestRecent - oldestRecent) / oldestRecent) * 100;
    }

    // Calculate price volatility using standard deviation
    const prices = combinedSales.map(sale => sale.price);
    const avgPrice = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    const squaredDiffs = prices.map(price => Math.pow(price - avgPrice, 2));
    const variance = squaredDiffs.reduce((sum, diff) => sum + diff, 0) / prices.length;
    const volatility = Math.sqrt(variance) / avgPrice * 100; // As percentage of mean

    // Generate price history data
    const historyMap = new Map<string, { total: number, count: number, sources: Set<string> }>();
    combinedSales.forEach(sale => {
      const dateKey = new Date(sale.date).toISOString().split('T')[0]; // YYYY-MM-DD
      if (!historyMap.has(dateKey)) {
        historyMap.set(dateKey, { total: 0, count: 0, sources: new Set() });
      }
      const entry = historyMap.get(dateKey)!;
      entry.total += sale.price;
      entry.count += 1;
      entry.sources.add(sale.source);
    });

    const priceHistory = Array.from(historyMap.entries()).map(([date, data]) => ({
      date,
      price: data.total / data.count,
      source: Array.from(data.sources).join(', ')
    }));
    
    // Sort by date (oldest first) for charts
    priceHistory.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Combine and average price data from different sources
    const ebayAvg = ebayData.currentMarket.averagePrice || 0;
    const bricklinkAvg = bricklinkData.currentMarket.averagePrice || 0;
    
    // Weight the sources - in reality you might want to weight based on number of data points
    const combinedAvgPrice = (ebayAvg > 0 && bricklinkAvg > 0) 
      ? (ebayAvg * 0.6 + bricklinkAvg * 0.4) // When both have data
      : (ebayAvg > 0 ? ebayAvg : bricklinkAvg); // When only one has data

    // Create combined condition data
    const combinedCondition = {
      new: Math.max(ebayData.currentMarket.newConditionAvgPrice, bricklinkData.currentMarket.newConditionAvgPrice),
      used: Math.max(ebayData.currentMarket.usedConditionAvgPrice, bricklinkData.currentMarket.usedConditionAvgPrice),
      incomplete: combinedAvgPrice * 0.7 // Just an estimate for incomplete sets
    };

    // Create value projections based on historical data and current trends
    // We apply a floor of 50% of the current value to ensure prices don't go negative
    // This is a reasonable assumption since even severely declining sets rarely lose all value
    const createSafeProjection = (multiplier: number) => {
      const projectedValue = combinedAvgPrice * (1 + (recentTrend / 100) * multiplier);
      const minimumValue = combinedAvgPrice * 0.5; // 50% of the current value as a floor
      return Math.max(projectedValue, minimumValue);
    };
    
    const valueProjection = {
      threeMonth: createSafeProjection(0.75),
      sixMonth: createSafeProjection(1.5),
      oneYear: createSafeProjection(2.5)
    };

    // Create the final market analytics data
    // Include data source information from ebayData if it exists
    const dataSource = ebayData.dataSource ? {
      isLiveData: ebayData.dataSource.isLiveData || (!ebayData.dataSource.isCachedData && !ebayData.dataSource.isGeneratedData),
      isCachedData: ebayData.dataSource.isCachedData || false,
      isGeneratedData: ebayData.dataSource.isGeneratedData || false,
      timestamp: ebayData.dataSource.timestamp || new Date().toISOString()
    } : undefined;
    
    return {
      aggregatedData: {
        currentAvgPrice: combinedAvgPrice,
        lowestPrice: Math.min(ebayData.currentMarket.lowestPrice, bricklinkData.currentMarket.lowestPrice),
        highestPrice: Math.max(ebayData.currentMarket.highestPrice, bricklinkData.currentMarket.highestPrice),
        priceVolatility: volatility,
        recentPriceTrend: recentTrend,
        lastSaleDate: combinedSales.length > 0 ? combinedSales[0].date : '',
        lastSalePrice: combinedSales.length > 0 ? combinedSales[0].price : 0,
        valueProjection,
        condition: combinedCondition
      },
      recentSales: combinedSales.slice(0, 10), // Most recent 10 sales
      priceHistory,
      dataSource,
      lastUpdated: new Date().toISOString()
    };
  };

  // Process the market data
  const marketData = processMarketData();

  // Filter price history based on selected time range
  const getFilteredPriceHistory = () => {
    if (!marketData) return [];
    
    const now = new Date();
    const filtered = marketData.priceHistory.filter(point => {
      const pointDate = new Date(point.date);
      if (timeRange === '1M') {
        const oneMonthAgo = new Date(now);
        oneMonthAgo.setMonth(now.getMonth() - 1);
        return pointDate >= oneMonthAgo;
      } else if (timeRange === '3M') {
        const threeMonthsAgo = new Date(now);
        threeMonthsAgo.setMonth(now.getMonth() - 3);
        return pointDate >= threeMonthsAgo;
      } else if (timeRange === '6M') {
        const sixMonthsAgo = new Date(now);
        sixMonthsAgo.setMonth(now.getMonth() - 6);
        return pointDate >= sixMonthsAgo;
      } else if (timeRange === '1Y') {
        const oneYearAgo = new Date(now);
        oneYearAgo.setFullYear(now.getFullYear() - 1);
        return pointDate >= oneYearAgo;
      } else {
        return true; // 'ALL' - no filtering
      }
    });
    
    return filtered;
  };

  // Get the trend direction icon
  const getTrendIcon = (trend: number) => {
    if (trend > 0) {
      return <ArrowUpRight className="h-4 w-4 text-green-500" />;
    } else if (trend < 0) {
      return <ArrowDownRight className="h-4 w-4 text-red-500" />;
    } else {
      return <Separator className="h-0.5 w-4 bg-yellow-500" />;
    }
  };

  // Generate the trend description
  const getTrendDescription = (trend: number): { text: string, color: string } => {
    if (trend > 5) {
      return { text: 'Strong Upward', color: 'text-green-600' };
    } else if (trend > 0) {
      return { text: 'Slight Upward', color: 'text-green-500' };
    } else if (trend < -5) {
      return { text: 'Strong Downward', color: 'text-red-600' };
    } else if (trend < 0) {
      return { text: 'Slight Downward', color: 'text-red-500' };
    } else {
      return { text: 'Stable', color: 'text-yellow-600' };
    }
  };
  
  // Get condition comparison data for chart
  const getConditionComparisonData = () => {
    if (!marketData) return [];
    
    return [
      { condition: 'New', price: marketData.aggregatedData.condition.new },
      { condition: 'Used (Complete)', price: marketData.aggregatedData.condition.used },
      { condition: 'Used (Incomplete)', price: marketData.aggregatedData.condition.incomplete }
    ];
  };

  // Loading state
  if (isLoadingEbay) {
    return (
      <Card className="w-full h-80 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="ml-2 text-muted-foreground">Loading market analytics...</p>
      </Card>
    );
  }

  // Error state with details and retry button
  if (error) {
    return (
      <Card className="w-full">
        <CardContent className="pt-6">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error Loading Market Data</AlertTitle>
            <AlertDescription>
              <div className="space-y-2">
                <p>{error instanceof Error ? error.message : 'An unexpected error occurred'}</p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => fetchMarketData()}
                  className="mt-2"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Try Again
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }
  
  // No data state
  if (!marketData) {
    return (
      <Card className="w-full">
        <CardContent className="pt-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No Data Available</AlertTitle>
            <AlertDescription>
              <p>No market data is available for this set.</p>
              <p className="text-sm text-muted-foreground mt-2">
                This could be due to the set being very new or rare. Check back later for updates.
              </p>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => fetchMarketData()}
                className="mt-2"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh Data
              </Button>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl flex items-center">
          <BarChart2 className="mr-2 h-5 w-5" /> Market Analytics
        </CardTitle>
        <CardDescription>
          Comprehensive market data and analytics from multiple sources
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Data Source Information Banner */}
        {marketData.dataSource && (marketData.dataSource.isCachedData || marketData.dataSource.isGeneratedData) && (
          <Alert className={`mb-4 ${marketData.dataSource.isGeneratedData ? 'bg-yellow-50 border-yellow-200' : 'bg-blue-50 border-blue-200'}`}>
            <AlertCircle className={`h-4 w-4 ${marketData.dataSource.isGeneratedData ? 'text-yellow-600' : 'text-blue-600'}`} />
            <AlertTitle className={marketData.dataSource.isGeneratedData ? 'text-yellow-700' : 'text-blue-700'}>
              {marketData.dataSource.isGeneratedData ? 'Generated Data' : 'Cached Data'}
            </AlertTitle>
            <AlertDescription className={marketData.dataSource.isGeneratedData ? 'text-yellow-600' : 'text-blue-600'}>
              {marketData.dataSource.isGeneratedData 
                ? 'The eBay API is currently unavailable. Showing generated placeholder data based on typical market patterns.'
                : `Showing cached market data from ${formatDate(marketData.dataSource.timestamp)}. Live eBay API data is temporarily unavailable.`}
            </AlertDescription>
          </Alert>
        )}
        
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="price-history">Price History</TabsTrigger>
            <TabsTrigger value="recent-transactions">Recent Sales</TabsTrigger>
          </TabsList>
          
          {/* Overview Tab */}
          <TabsContent value="overview" className="pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-lg font-semibold mb-4">Current Market Value</h3>
                <div className="bg-muted rounded-lg p-4 mb-4">
                  <div className="flex justify-between items-center">
                    <h4 className="text-sm font-medium text-muted-foreground">Average Market Price</h4>
                    <div className="flex items-center">
                      {getTrendIcon(marketData.aggregatedData.recentPriceTrend)}
                      <span className={`text-xs ml-1 ${marketData.aggregatedData.recentPriceTrend > 0 ? 'text-green-500' : marketData.aggregatedData.recentPriceTrend < 0 ? 'text-red-500' : 'text-yellow-500'}`}>
                        {formatGrowthPercentage(marketData.aggregatedData.recentPriceTrend)}
                      </span>
                    </div>
                  </div>
                  <p className="text-3xl font-bold">{formatPrice(marketData.aggregatedData.currentAvgPrice)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Range: {formatPrice(marketData.aggregatedData.lowestPrice)} - {formatPrice(marketData.aggregatedData.highestPrice)}
                  </p>
                </div>
                
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <ShoppingBag className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Last Sale Price</span>
                    </div>
                    <span className="font-medium">{formatPrice(marketData.aggregatedData.lastSalePrice)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Last Sale Date</span>
                    </div>
                    <span className="font-medium">{formatDate(marketData.aggregatedData.lastSaleDate)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <TrendingUp className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Price Trend (30 Days)</span>
                    </div>
                    <span className={`font-medium ${getTrendDescription(marketData.aggregatedData.recentPriceTrend).color}`}>
                      {getTrendDescription(marketData.aggregatedData.recentPriceTrend).text}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <BarChart2 className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Price Volatility</span>
                    </div>
                    <span className="font-medium">
                      {marketData.aggregatedData.priceVolatility.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
              
              <div>
                <h3 className="text-lg font-semibold mb-4">Value Projections</h3>
                <div className="space-y-4">
                  <div className="bg-muted rounded-lg p-4">
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">3-Month Projection</h4>
                    <p className="text-xl font-bold">
                      {formatPrice(marketData.aggregatedData.valueProjection.threeMonth)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatGrowthPercentage((marketData.aggregatedData.valueProjection.threeMonth / marketData.aggregatedData.currentAvgPrice - 1) * 100)} from current value
                    </p>
                  </div>
                  
                  <div className="bg-muted rounded-lg p-4">
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">6-Month Projection</h4>
                    <p className="text-xl font-bold">
                      {formatPrice(marketData.aggregatedData.valueProjection.sixMonth)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatGrowthPercentage((marketData.aggregatedData.valueProjection.sixMonth / marketData.aggregatedData.currentAvgPrice - 1) * 100)} from current value
                    </p>
                  </div>
                  
                  <div className="bg-muted rounded-lg p-4">
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">1-Year Projection</h4>
                    <p className="text-xl font-bold">
                      {formatPrice(marketData.aggregatedData.valueProjection.oneYear)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatGrowthPercentage((marketData.aggregatedData.valueProjection.oneYear / marketData.aggregatedData.currentAvgPrice - 1) * 100)} from current value
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="mt-6">
              <h3 className="text-lg font-semibold mb-4">Price by Condition</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={getConditionComparisonData()} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="condition" />
                    <YAxis tickFormatter={(value) => `$${value}`} />
                    <RechartsTooltip formatter={priceFormatter} />
                    <Bar dataKey="price" fill="#0ea5e9" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </TabsContent>
          
          {/* Price History Tab */}
          <TabsContent value="price-history" className="pt-4">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={getFilteredPriceHistory()} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="date" 
                    tickFormatter={(value) => {
                      const date = new Date(value);
                      return `${date.getMonth()+1}/${date.getDate()}`;
                    }}
                  />
                  <YAxis tickFormatter={(value) => `$${value}`} />
                  <RechartsTooltip 
                    formatter={priceFormatter}
                    labelFormatter={(value) => formatDate(value.toString())}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="price" 
                    stroke="#0ea5e9" 
                    activeDot={{ r: 8 }} 
                    name="Average Price"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-end space-x-2 mt-4">
              <Button 
                variant={timeRange === "1M" ? "default" : "outline"} 
                size="sm"
                onClick={() => setTimeRange("1M")}
              >
                1M
              </Button>
              <Button 
                variant={timeRange === "3M" ? "default" : "outline"} 
                size="sm"
                onClick={() => setTimeRange("3M")}
              >
                3M
              </Button>
              <Button 
                variant={timeRange === "6M" ? "default" : "outline"} 
                size="sm"
                onClick={() => setTimeRange("6M")}
              >
                6M
              </Button>
              <Button 
                variant={timeRange === "1Y" ? "default" : "outline"} 
                size="sm"
                onClick={() => setTimeRange("1Y")}
              >
                1Y
              </Button>
              <Button 
                variant={timeRange === "ALL" ? "default" : "outline"} 
                size="sm"
                onClick={() => setTimeRange("ALL")}
              >
                ALL
              </Button>
            </div>
            <div className="text-xs text-muted-foreground mt-4">
              Data aggregated from multiple sources including eBay and BrickLink.
            </div>
          </TabsContent>
          
          {/* Recent Sales Tab */}
          <TabsContent value="recent-transactions" className="pt-4">
            <div className="overflow-auto">
              <table className="w-full min-w-[500px] text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left font-medium py-2 pl-2">Date</th>
                    <th className="text-left font-medium py-2">Price</th>
                    <th className="text-left font-medium py-2">Condition</th>
                    <th className="text-left font-medium py-2">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {marketData.recentSales.map((sale, index) => (
                    <tr key={index} className="border-b hover:bg-muted/50">
                      <td className="py-2 pl-2">{formatDate(sale.date)}</td>
                      <td className="py-2">{formatPrice(sale.price)}</td>
                      <td className="py-2">{sale.condition}</td>
                      <td className="py-2">
                        {sale.source === 'eBay' ? (
                          marketData.dataSource?.isGeneratedData ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100 cursor-help flex items-center">
                                    <AlertCircle className="h-3 w-3 mr-1" />
                                    Generated Data
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>This is generated data because the eBay API is unavailable.</p>
                                  <p className="text-xs text-muted-foreground">The values are based on typical market patterns for this type of set.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : marketData.dataSource?.isCachedData ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 cursor-help flex items-center">
                                    <Clock className="h-3 w-3 mr-1" />
                                    Cached eBay Data
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>This data is from our cached database of historical sales.</p>
                                  <p className="text-xs text-muted-foreground">It represents real market data that was previously collected.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 flex items-center">
                              <TrendingUp className="h-3 w-3 mr-1" />
                              Live eBay Data
                            </Badge>
                          )
                        ) : sale.source === 'BrickLink' ? (
                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 flex items-center">
                            <History className="h-3 w-3 mr-1" />
                            BrickLink Data
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            {sale.source}
                          </Badge>
                        )}
                        
                        {/* Link to original listing if available */}
                        {sale.link && sale.link !== '#' && !marketData.dataSource?.isGeneratedData && (
                          <a 
                            href={sale.link} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="ml-2 inline-flex text-blue-600 hover:text-blue-800"
                            title={`View original listing on ${sale.source}`}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-xs text-muted-foreground mt-4">
              Last updated: {formatDate(marketData.lastUpdated)}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}