import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { formatPrice, formatDate, formatGrowthPercentage } from "@/lib/utils";
import { 
  AreaChart, LineChart, BarChart, XAxis, YAxis, Area, Line, 
  CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, 
  Legend, Bar, TooltipProps 
} from 'recharts';
import { 
  TrendingUp, BarChart2, Calendar, ArrowUpRight, 
  ArrowDownRight, RefreshCw, Info, DollarSign,
  AlertCircle, History
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery } from '@tanstack/react-query';

interface ValueTrendChartProps {
  priceHistory: Array<{
    date: string;
    price: number;
    source?: string;
  }>;
  currentValue: number;
  retailPrice: number | null;
  setNumber: string;
}

export function ValueTrendChart({ priceHistory, currentValue, retailPrice, setNumber }: ValueTrendChartProps) {
  const [timeRange, setTimeRange] = useState<string>('6M');
  const [selectedSources, setSelectedSources] = useState<Set<string>>(new Set(['all']));
  const [chartType, setChartType] = useState<'line' | 'area'>('area');
  const isMobile = useIsMobile();
  
  // Fetch more detailed price history with additional sources
  const { data: detailedPriceHistory, isLoading, error, refetch } = useQuery({
    queryKey: [`/api/sets/${setNumber}/price-history`],
    queryFn: async () => {
      const response = await fetch(`/api/sets/${setNumber}/price-history`);
      if (!response.ok) {
        throw new Error('Failed to fetch price history data');
      }
      return response.json();
    },
    staleTime: 1000 * 60 * 15, // 15 minutes
    enabled: !!setNumber,
  });
  
  // Combine both price history sources, preferring the detailed one if available
  const combinedPriceHistory = detailedPriceHistory || priceHistory || [];
  
  // Get all available data sources
  const getDataSources = () => {
    if (!combinedPriceHistory || combinedPriceHistory.length === 0) return new Set(['all']);
    
    const sources = new Set(['all']);
    combinedPriceHistory.forEach((point: { date: string; price: number; source?: string }) => {
      if (point.source) sources.add(point.source);
    });
    return sources;
  };
  
  const dataSources = getDataSources();
  
  // Set initial sources based on available data
  useEffect(() => {
    if (dataSources.size > 0) {
      setSelectedSources(new Set(['all']));
    }
  }, []);
  
  // Filter price history based on selected time range
  const getFilteredPriceHistory = () => {
    if (!combinedPriceHistory || combinedPriceHistory.length === 0) return [];
    
    // Apply source filtering first
    let filtered = combinedPriceHistory;
    if (!selectedSources.has('all')) {
      filtered = combinedPriceHistory.filter(point => 
        point.source && selectedSources.has(point.source)
      );
    }
    
    // Then apply time range filtering
    const now = new Date();
    const timeFiltered = filtered.filter(point => {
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
    
    // Sort by date (oldest first) for charts
    return timeFiltered.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  };
  
  // Calculate price growth percentage
  const calculateGrowth = (data: typeof combinedPriceHistory) => {
    if (!data || data.length < 2) return 0;
    
    const oldestPrice = data[0].price;
    const newestPrice = data[data.length - 1].price;
    
    return ((newestPrice - oldestPrice) / oldestPrice) * 100;
  };
  
  const filteredData = getFilteredPriceHistory();
  const growthPercent = calculateGrowth(filteredData);
  
  // Calculate additional metrics
  const metrics = {
    // Volatility - standard deviation as a percentage of mean
    volatility: filteredData.length > 1 
      ? (Math.sqrt(
          filteredData.reduce((sum, point) => 
            sum + Math.pow(point.price - (filteredData.reduce((s, p) => s + p.price, 0) / filteredData.length), 2), 0
          ) / filteredData.length
        ) / (filteredData.reduce((s, p) => s + p.price, 0) / filteredData.length)) * 100
      : 0,
      
    // Most recent price
    lastPrice: filteredData.length > 0 
      ? filteredData[filteredData.length - 1].price 
      : currentValue,
      
    // Percentage from retail price if available
    retailDelta: retailPrice 
      ? ((currentValue - retailPrice) / retailPrice) * 100 
      : null,
  };
  
  // Format date for the chart
  const formatChartDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return timeRange === 'ALL' || timeRange === '1Y' 
      ? date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
      : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  
  // No data view
  if ((!combinedPriceHistory || combinedPriceHistory.length === 0) && !isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center">
            <TrendingUp className="mr-2 h-5 w-5" /> Value Trend 
          </CardTitle>
          <CardDescription>
            Historical value data and price trends
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No Price History Available</AlertTitle>
            <AlertDescription>
              We don't have enough historical data for this set yet. Check back later for updates.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
          <div>
            <CardTitle className="text-xl flex items-center">
              <TrendingUp className="mr-2 h-5 w-5" /> Value Trend 
            </CardTitle>
            <CardDescription>
              Historical value data and price trends
            </CardDescription>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            {/* Time Range Selector */}
            <div className="flex items-center border rounded-md bg-background">
              <Button 
                variant={timeRange === '1M' ? 'default' : 'ghost'} 
                className="h-8 px-3 rounded-l-md rounded-r-none"
                onClick={() => setTimeRange('1M')}
              >
                1M
              </Button>
              <Button 
                variant={timeRange === '3M' ? 'default' : 'ghost'} 
                className="h-8 px-3 rounded-none"
                onClick={() => setTimeRange('3M')}
              >
                3M
              </Button>
              <Button 
                variant={timeRange === '6M' ? 'default' : 'ghost'} 
                className="h-8 px-3 rounded-none"
                onClick={() => setTimeRange('6M')}
              >
                6M
              </Button>
              <Button 
                variant={timeRange === '1Y' ? 'default' : 'ghost'} 
                className="h-8 px-3 rounded-none"
                onClick={() => setTimeRange('1Y')}
              >
                1Y
              </Button>
              <Button 
                variant={timeRange === 'ALL' ? 'default' : 'ghost'} 
                className="h-8 px-3 rounded-l-none rounded-r-md"
                onClick={() => setTimeRange('ALL')}
              >
                ALL
              </Button>
            </div>
            
            {/* Chart Type Toggle */}
            <div className="flex items-center border rounded-md bg-background">
              <Button 
                variant={chartType === 'area' ? 'default' : 'ghost'} 
                className="h-8 px-3 rounded-l-md rounded-r-none flex items-center gap-1"
                onClick={() => setChartType('area')}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3 18L7 14L11 16L21 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M3 18H21V21H3V18Z" fill="currentColor" fillOpacity="0.2"/>
                  <path d="M21 6V21H3V18L7 14L11 16L21 6Z" fill="currentColor" fillOpacity="0.2"/>
                </svg>
                Area
              </Button>
              <Button 
                variant={chartType === 'line' ? 'default' : 'ghost'} 
                className="h-8 px-3 rounded-l-none rounded-r-md flex items-center gap-1"
                onClick={() => setChartType('line')}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3 18L7 14L11 16L21 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Line
              </Button>
            </div>
            
            {/* Refresh Button */}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => refetch()}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        {/* Data Source Selector - Only show if multiple sources */}
        {dataSources.size > 2 && (
          <div className="mb-4 flex flex-wrap gap-2">
            <span className="text-sm text-muted-foreground flex items-center">
              <Info className="h-3.5 w-3.5 mr-1" /> Data Sources:
            </span>
            {Array.from(dataSources).map((source: string) => (
              <Toggle
                key={source}
                pressed={selectedSources.has(source)}
                onPressedChange={(pressed) => {
                  const newSelected = new Set(selectedSources);
                  
                  if (source === 'all') {
                    // If selecting 'all', clear other selections
                    if (pressed) {
                      newSelected.clear();
                      newSelected.add('all');
                    } else {
                      // If unselecting 'all', do nothing if it's the only one selected
                      if (newSelected.size > 1) {
                        newSelected.delete('all');
                      }
                    }
                  } else {
                    // If selecting a specific source, remove 'all'
                    if (pressed) {
                      newSelected.delete('all');
                      newSelected.add(source);
                    } else {
                      // If unselecting a source, add 'all' if no sources remain
                      newSelected.delete(source);
                      if (newSelected.size === 0) {
                        newSelected.add('all');
                      }
                    }
                  }
                  
                  setSelectedSources(newSelected);
                }}
                variant="outline"
                size="sm"
                className="h-7 px-2.5 rounded"
              >
                {source === 'all' ? 'All Sources' : source}
              </Toggle>
            ))}
          </div>
        )}
        
        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Current Value */}
          <Card className="bg-primary/5 shadow-none">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground flex items-center">
                    <DollarSign className="h-3.5 w-3.5 mr-1" /> Current Value
                  </p>
                  <p className="text-2xl font-bold">
                    {formatPrice(metrics.lastPrice)}
                  </p>
                </div>
                <div className="flex items-center">
                  {retailPrice && metrics.retailDelta !== null && (
                    <Badge className={metrics.retailDelta >= 0 ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                      {metrics.retailDelta >= 0 ? '+' : ''}{metrics.retailDelta.toFixed(1)}% from retail
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Growth Rate */}
          <Card className="bg-primary/5 shadow-none">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground flex items-center">
                    <TrendingUp className="h-3.5 w-3.5 mr-1" /> Growth Rate
                  </p>
                  <p className="text-2xl font-bold flex items-center">
                    {growthPercent > 0 && '+'}{growthPercent.toFixed(1)}%
                    {growthPercent > 0 ? (
                      <ArrowUpRight className="ml-1 h-5 w-5 text-green-500" />
                    ) : growthPercent < 0 ? (
                      <ArrowDownRight className="ml-1 h-5 w-5 text-red-500" />
                    ) : null}
                  </p>
                </div>
                <div className="flex items-center">
                  <Badge className="bg-slate-100 text-slate-800">
                    {timeRange} period
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Price Volatility */}
          <Card className="bg-primary/5 shadow-none">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p className="text-sm font-medium text-muted-foreground flex items-center">
                          <BarChart2 className="h-3.5 w-3.5 mr-1" /> Price Volatility 
                          <Info className="h-3.5 w-3.5 ml-1 cursor-help" />
                        </p>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="max-w-xs">
                          Volatility measures how much the price changes over time. Higher volatility indicates more frequent price changes.
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <p className="text-2xl font-bold">
                    {metrics.volatility.toFixed(1)}%
                  </p>
                </div>
                <div className="flex items-center">
                  <Badge className={
                    metrics.volatility < 5 
                      ? "bg-green-100 text-green-800" 
                      : metrics.volatility < 15 
                        ? "bg-yellow-100 text-yellow-800" 
                        : "bg-red-100 text-red-800"
                  }>
                    {metrics.volatility < 5 
                      ? "Low" 
                      : metrics.volatility < 15 
                        ? "Medium" 
                        : "High"
                    }
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        {/* Price History Chart */}
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={filteredData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <defs>
                  <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={formatChartDate}
                  tick={{ fontSize: 12 }}
                  minTickGap={30}
                />
                <YAxis 
                  tickFormatter={(value) => `$${value}`}
                  tick={{ fontSize: 12 }}
                  domain={['auto', 'auto']}
                  width={50}
                />
                <RechartsTooltip 
                  formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString()}
                  contentStyle={{ 
                    backgroundColor: 'var(--color-background)',
                    borderColor: 'var(--color-border)',
                    borderRadius: '0.375rem',
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="price" 
                  stroke="var(--color-primary)" 
                  fillOpacity={1} 
                  fill="url(#colorPrice)" 
                />
                {retailPrice && (
                  <RechartsTooltip 
                    formatter={(value: number) => [`$${value.toFixed(2)}`, 'Retail Price']}
                    contentStyle={{ 
                      backgroundColor: 'var(--color-background)',
                      borderColor: 'var(--color-border)',
                      borderRadius: '0.375rem',
                    }}
                  />
                )}
              </AreaChart>
            ) : (
              <LineChart data={filteredData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={formatChartDate}
                  tick={{ fontSize: 12 }}
                  minTickGap={30}
                />
                <YAxis 
                  tickFormatter={(value) => `$${value}`}
                  tick={{ fontSize: 12 }}
                  domain={['auto', 'auto']}
                  width={50}
                />
                <RechartsTooltip 
                  formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString()}
                  contentStyle={{ 
                    backgroundColor: 'var(--color-background)',
                    borderColor: 'var(--color-border)',
                    borderRadius: '0.375rem',
                  }}
                />
                <Line 
                  type="monotone" 
                  dataKey="price" 
                  stroke="var(--color-primary)" 
                  dot={{ fill: 'var(--color-primary)', r: 3 }}
                  activeDot={{ r: 5 }}
                />
                {retailPrice && (
                  <RechartsTooltip 
                    formatter={(value: number) => [`$${value.toFixed(2)}`, 'Retail Price']}
                    contentStyle={{ 
                      backgroundColor: 'var(--color-background)',
                      borderColor: 'var(--color-border)',
                      borderRadius: '0.375rem',
                    }}
                  />
                )}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
        
        {/* Chart Bottom Note */}
        <div className="mt-4 text-sm text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            <span>Time Range: {timeRange}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" />
            <span>Data Points: {filteredData.length}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}