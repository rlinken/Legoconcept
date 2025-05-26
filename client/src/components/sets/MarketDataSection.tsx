import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPrice, formatDate, formatGrowthPercentage } from "@/lib/utils";
import { 
  AreaChart, LineChart, BarChart, XAxis, YAxis, Area, Line, 
  CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, 
  Legend, Bar
} from 'recharts';
import { 
  Loader2, AlertCircle, TrendingUp, BarChart2, 
  DollarSign, Calendar, ArrowUpRight, ArrowDownRight,
  ShoppingBag, Clock, History, ExternalLink, RefreshCw,
  Info
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LegoSet } from "@shared/schema";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery } from '@tanstack/react-query';

interface MarketDataSectionProps {
  setNumber: string;
  setData: LegoSet;
  marketData?: any;
  isLoading: boolean;
}

export function MarketDataSection({ setNumber, setData, marketData, isLoading }: MarketDataSectionProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [timeRange, setTimeRange] = useState('6M');
  const isMobile = useIsMobile();

  // Format market data for charts
  const formatChartData = () => {
    if (!marketData?.priceHistory) return [];
    
    // Get dates array
    const dates = marketData.priceHistory.dates || [];
    
    // Get price arrays
    const newPrices = marketData.priceHistory.newPrices || [];
    const usedPrices = marketData.priceHistory.usedPrices || [];
    
    // Combine into chart data
    return dates.map((date: string, index: number) => ({
      date,
      newPrice: newPrices[index] || null,
      usedPrice: usedPrices[index] || null
    }));
  };

  // Filter price history based on selected time range
  const getFilteredPriceHistory = () => {
    const chartData = formatChartData();
    if (!chartData.length) return [];
    
    const now = new Date();
    const filtered = chartData.filter((point: { date: string | number | Date; }) => {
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

  // Get condition comparison data for chart
  const getConditionComparisonData = () => {
    if (!marketData?.priceGuide) return [];
    
    return [
      { condition: 'New', price: marketData.priceGuide.newAvg || 0 },
      { condition: 'Used (Complete)', price: marketData.priceGuide.usedAvg || 0 },
      { condition: 'Used (Incomplete)', price: (marketData.priceGuide.usedAvg || 0) * 0.7 } // Estimate
    ];
  };

  // Get the trend direction icon
  const getTrendIcon = (trend: string) => {
    if (trend?.includes('Upward')) {
      return <ArrowUpRight className="h-4 w-4 text-green-500" />;
    } else if (trend?.includes('Downward')) {
      return <ArrowDownRight className="h-4 w-4 text-red-500" />;
    } else {
      return <span className="h-0.5 w-4 bg-yellow-500 inline-block" />;
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <Card className="w-full h-80 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="ml-2 text-muted-foreground">Loading market analytics...</p>
      </Card>
    );
  }

  // Error or no data state
  if (!marketData) {
    return (
      <Card className="w-full">
        <CardContent className="pt-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No Market Data Available</AlertTitle>
            <AlertDescription>
              <p>We couldn't retrieve market data for this set at this time.</p>
              <p className="text-sm text-muted-foreground mt-2">
                This could be due to the set being very new or rare, or our market data service is temporarily unavailable.
              </p>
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
          Comprehensive market data and analytics from BrickLink
        </CardDescription>
      </CardHeader>
      <CardContent>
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
                      {marketData.marketMetrics?.priceTrend && getTrendIcon(marketData.marketMetrics.priceTrend)}
                      <span className={`text-xs ml-1 ${
                        marketData.marketMetrics?.priceTrend?.includes('Upward') 
                          ? 'text-green-500' 
                          : marketData.marketMetrics?.priceTrend?.includes('Downward')
                            ? 'text-red-500'
                            : 'text-yellow-500'
                      }`}>
                        {marketData.marketMetrics?.priceTrend || 'Stable'}
                      </span>
                    </div>
                  </div>
                  <p className="text-3xl font-bold">
                    {formatPrice(marketData.priceGuide?.newAvg || setData.currentValue)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Range: {formatPrice(marketData.priceGuide?.newMin || 0)} - {formatPrice(marketData.priceGuide?.newMax || 0)}
                  </p>
                </div>
                
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <ShoppingBag className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Last Sale Price</span>
                    </div>
                    <span className="font-medium">
                      {formatPrice(marketData.marketMetrics?.lastSalePrice || 0)}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Last Sale Date</span>
                    </div>
                    <span className="font-medium">
                      {marketData.marketMetrics?.lastSaleDate ? 
                        formatDate(marketData.marketMetrics.lastSaleDate) : 
                        'Unknown'}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <TrendingUp className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Price Trend (30 Days)</span>
                    </div>
                    <span className={`font-medium ${
                      marketData.marketMetrics?.priceTrend?.includes('Upward') 
                        ? 'text-green-600' 
                        : marketData.marketMetrics?.priceTrend?.includes('Downward')
                          ? 'text-red-600'
                          : 'text-yellow-600'
                    }`}>
                      {marketData.marketMetrics?.priceTrend || 'Unknown'}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="flex items-center">
                      <BarChart2 className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-sm">Price Volatility</span>
                    </div>
                    <span className="font-medium">
                      {marketData.marketMetrics?.priceVolatility?.toFixed(1) || '0.0'}%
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
                      {formatPrice(marketData.marketMetrics?.projections?.threeMonth || 0)}
                    </p>
                    {marketData.marketMetrics?.projections?.threeMonth && marketData.priceGuide?.newAvg && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatGrowthPercentage((marketData.marketMetrics.projections.threeMonth / marketData.priceGuide.newAvg - 1) * 100)} from current value
                      </p>
                    )}
                  </div>
                  
                  <div className="bg-muted rounded-lg p-4">
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">6-Month Projection</h4>
                    <p className="text-xl font-bold">
                      {formatPrice(marketData.marketMetrics?.projections?.sixMonth || 0)}
                    </p>
                    {marketData.marketMetrics?.projections?.sixMonth && marketData.priceGuide?.newAvg && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatGrowthPercentage((marketData.marketMetrics.projections.sixMonth / marketData.priceGuide.newAvg - 1) * 100)} from current value
                      </p>
                    )}
                  </div>
                  
                  <div className="bg-muted rounded-lg p-4">
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">1-Year Projection</h4>
                    <p className="text-xl font-bold">
                      {formatPrice(marketData.marketMetrics?.projections?.oneYear || 0)}
                    </p>
                    {marketData.marketMetrics?.projections?.oneYear && marketData.priceGuide?.newAvg && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatGrowthPercentage((marketData.marketMetrics.projections.oneYear / marketData.priceGuide.newAvg - 1) * 100)} from current value
                      </p>
                    )}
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
                    <RechartsTooltip formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']} />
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
                    formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
                    labelFormatter={(value) => formatDate(value.toString())}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="newPrice" 
                    stroke="#0ea5e9" 
                    activeDot={{ r: 8 }} 
                    name="New"
                    connectNulls
                  />
                  <Line 
                    type="monotone" 
                    dataKey="usedPrice" 
                    stroke="#f97316" 
                    activeDot={{ r: 8 }} 
                    name="Used"
                    connectNulls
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
              Data sourced from BrickLink marketplace sales history.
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
                  {marketData.recentSales && marketData.recentSales.length > 0 ? (
                    marketData.recentSales.map((sale: any, index: number) => (
                      <tr key={index} className="border-b hover:bg-muted/50">
                        <td className="py-2 pl-2">{formatDate(sale.date)}</td>
                        <td className="py-2">{formatPrice(sale.price)}</td>
                        <td className="py-2">{sale.condition}</td>
                        <td className="py-2">
                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 flex items-center">
                            <History className="h-3 w-3 mr-1" />
                            {sale.source || "BrickLink"}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-muted-foreground">
                        No recent sales data available
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="text-xs text-muted-foreground mt-4">
              Last updated: {formatDate(marketData.priceGuide?.lastUpdated || new Date().toISOString())}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}