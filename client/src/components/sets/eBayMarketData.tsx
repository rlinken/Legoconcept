import React from 'react';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils";
import { 
  AreaChart, LineChart, BarChart, XAxis, YAxis, Area, Line, 
  CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, 
  Legend, Bar, TooltipProps 
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { Loader2, AlertCircle, TrendingUp, BarChart2, DollarSign } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface EbayMarketDataProps {
  setNumber: string;
}

interface PriceData {
  averagePrice: number;
  lowestPrice: number;
  highestPrice: number;
  totalListings: number;
  newConditionAvgPrice: number;
  usedConditionAvgPrice: number;
}

interface SalesDataPoint {
  date: string;
  price: number;
  condition: string;
  wasAuction: boolean;
}

interface SalesData {
  completedSales: SalesDataPoint[];
  averageSalePrice: number;
  salesVolume: number;
}

interface CombinedMarketData {
  currentMarket: PriceData;
  salesHistory: SalesData;
  lastUpdated: string;
}

// Custom tooltip formatter for Recharts
const priceFormatter = (value: number): [string, string] => {
  return [`$${value}`, 'Price'];
};

export default function EbayMarketData({ setNumber }: EbayMarketDataProps) {
  const [activeTab, setActiveTab] = useState('current');

  // Fetch eBay market data
  const { data, isLoading, isError, error } = useQuery<CombinedMarketData>({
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

  // Function to prepare chart data
  const prepareSalesHistoryChart = () => {
    if (!data?.salesHistory?.completedSales) return [];
    
    // Convert to chart-friendly format and sort by date
    return [...data.salesHistory.completedSales]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map(sale => ({
        date: new Date(sale.date).toLocaleDateString(),
        price: sale.price,
        condition: sale.condition,
        wasAuction: sale.wasAuction ? 'Auction' : 'Buy Now'
      }));
  };

  // Prepare condition-based market price data
  const prepareConditionChart = () => {
    if (!data?.currentMarket) return [];
    
    return [
      { condition: 'New', price: data.currentMarket.newConditionAvgPrice },
      { condition: 'Used', price: data.currentMarket.usedConditionAvgPrice },
      { condition: 'Average', price: data.currentMarket.averagePrice },
    ];
  };

  if (isLoading) {
    return (
      <Card className="w-full h-80 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="ml-2 text-muted-foreground">Loading eBay market data...</p>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="w-full">
        <CardContent className="pt-6">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              Failed to load eBay market data: {error instanceof Error ? error.message : 'Unknown error'}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card className="w-full">
        <CardContent className="pt-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No Data Available</AlertTitle>
            <AlertDescription>
              No eBay market data is available for this set.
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
          <BarChart2 className="mr-2 h-5 w-5" /> eBay Market Data
        </CardTitle>
        <CardDescription>
          Current prices and historical sales data from eBay
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="current">Current Market</TabsTrigger>
            <TabsTrigger value="history">Price History</TabsTrigger>
            <TabsTrigger value="condition">By Condition</TabsTrigger>
          </TabsList>
          
          <TabsContent value="current" className="pt-4">
            <div className="grid grid-cols-2 gap-4 mb-4 md:grid-cols-3">
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">Average Price</h4>
                <p className="text-2xl font-bold">{formatPrice(data.currentMarket.averagePrice)}</p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">Lowest Price</h4>
                <p className="text-2xl font-bold">{formatPrice(data.currentMarket.lowestPrice)}</p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">Highest Price</h4>
                <p className="text-2xl font-bold">{formatPrice(data.currentMarket.highestPrice)}</p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">New Condition</h4>
                <p className="text-2xl font-bold">{formatPrice(data.currentMarket.newConditionAvgPrice)}</p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">Used Condition</h4>
                <p className="text-2xl font-bold">{formatPrice(data.currentMarket.usedConditionAvgPrice)}</p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">Total Listings</h4>
                <p className="text-2xl font-bold">{data.currentMarket.totalListings}</p>
              </div>
            </div>
            
            <div className="text-muted-foreground text-sm mt-4">
              Last updated: {new Date(data.lastUpdated).toLocaleString()}
            </div>
          </TabsContent>
          
          <TabsContent value="history" className="pt-4">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={prepareSalesHistoryChart()} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis tickFormatter={(value) => `$${value}`} />
                  <RechartsTooltip formatter={priceFormatter} />
                  <Legend />
                  <Line type="monotone" dataKey="price" stroke="#0ea5e9" activeDot={{ r: 8 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between mt-4">
              <div>
                <h4 className="text-sm font-medium">Average Sale Price</h4>
                <p className="text-xl font-bold">{formatPrice(data.salesHistory.averageSalePrice)}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium">Sales Volume</h4>
                <p className="text-xl font-bold">{data.salesHistory.salesVolume} sales</p>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="condition" className="pt-4">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={prepareConditionChart()} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="condition" />
                  <YAxis tickFormatter={(value) => `$${value}`} />
                  <RechartsTooltip formatter={priceFormatter} />
                  <Bar dataKey="price" fill="#0ea5e9" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 text-sm text-muted-foreground">
              <p>Price comparison across different conditions</p>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}