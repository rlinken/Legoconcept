import React from "react";
import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils";
import {
  AreaChart,
  LineChart,
  BarChart,
  XAxis,
  YAxis,
  Area,
  Line,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
  Bar,
  TooltipProps,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import {
  Loader2,
  AlertCircle,
  TrendingUp,
  BarChart2,
  DollarSign,
  Clock,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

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
  itemId?: string; // ID from the original listing platform
  url?: string; // URL to the original listing
}

interface SalesData {
  completedSales: SalesDataPoint[];
  averageSalePrice: number;
  salesVolume: number;
}

interface CombinedMarketData {
  currentMarket: PriceData;
  salesHistory: SalesData;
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
  return [`$${value}`, "Price"];
};

export default function EbayMarketData({ setNumber }: EbayMarketDataProps) {
  const [activeTab, setActiveTab] = useState("current");

  // Fetch eBay market data
  const { data, isLoading, isError, error } = useQuery<CombinedMarketData>({
    queryKey: ["/api/ebay/sets", setNumber, "market"],
    queryFn: async () => {
      const response = await fetch(`/api/ebay/sets/${setNumber}/market`);
      if (!response.ok) {
        throw new Error("Failed to fetch eBay market data");
      }
      return response.json();
    },
    staleTime: 1000 * 60 * 15, // 15 minutes
  });

  // Helper function to determine the data source label for a sale
  const getDataSourceLabel = (sale: any) => {
    if (sale.itemId?.startsWith("gen-")) {
      return "Generated";
    } else if (data?.dataSource?.isCachedData) {
      return "Cached";
    } else {
      return "Live";
    }
  };

  // Function to prepare chart data
  const prepareSalesHistoryChart = () => {
    if (!data?.salesHistory?.completedSales) return [];

    // Make a copy of the sales data
    const sales = [...data.salesHistory.completedSales];

    // Filter out outliers for cleaner charts
    const prices = sales.map((sale) => sale.price);
    let filteredSales = sales;

    if (prices.length > 5) {
      // Calculate mean and standard deviation
      const mean =
        prices.reduce((sum, price) => sum + price, 0) / prices.length;
      const squareDiffs = prices.map((price) => Math.pow(price - mean, 2));
      const stdDev = Math.sqrt(
        squareDiffs.reduce((sum, diff) => sum + diff, 0) / prices.length,
      );

      // Filter to only include items within 2 standard deviations for chart clarity
      filteredSales = sales.filter(
        (sale) => Math.abs(sale.price - mean) <= 2 * stdDev,
      );
    }

    // Convert to chart-friendly format and sort by date
    return filteredSales
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((sale) => ({
        date: new Date(sale.date).toLocaleDateString(),
        price: sale.price,
        condition: sale.condition,
        source: getDataSourceLabel(sale),
        wasAuction: sale.wasAuction ? "Auction" : "Buy Now",
      }));
  };

  // Prepare condition-based market price data
  const prepareConditionChart = () => {
    if (!data?.currentMarket) return [];

    return [
      { condition: "New", price: data.currentMarket.newConditionAvgPrice },
      { condition: "Used", price: data.currentMarket.usedConditionAvgPrice },
      { condition: "Average", price: data.currentMarket.averagePrice },
    ];
  };

  if (isLoading) {
    return (
      <Card className="w-full h-80 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="ml-2 text-muted-foreground">
          Loading eBay market data...
        </p>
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
              Failed to load eBay market data:{" "}
              {error instanceof Error ? error.message : "Unknown error"}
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
        {/* Data Source Information Banner */}
        {data.dataSource &&
          (data.dataSource.isCachedData || data.dataSource.isGeneratedData) && (
            <Alert
              className={`mb-4 ${data.dataSource.isGeneratedData ? "bg-yellow-50 border-yellow-200" : "bg-blue-50 border-blue-200"}`}
            >
              <AlertCircle
                className={`h-4 w-4 ${data.dataSource.isGeneratedData ? "text-yellow-600" : "text-blue-600"}`}
              />
              <AlertTitle
                className={
                  data.dataSource.isGeneratedData
                    ? "text-yellow-700"
                    : "text-blue-700"
                }
              >
                {data.dataSource.isGeneratedData
                  ? "Generated Data"
                  : "Cached Data"}
              </AlertTitle>
              <AlertDescription
                className={
                  data.dataSource.isGeneratedData
                    ? "text-yellow-600"
                    : "text-blue-600"
                }
              >
                {data.dataSource.isGeneratedData
                  ? "The eBay API is currently unavailable. Showing generated placeholder data based on typical market patterns."
                  : `Showing cached market data from ${new Date(data.dataSource.timestamp).toLocaleString()}. Live eBay API data is temporarily unavailable.`}
              </AlertDescription>
            </Alert>
          )}

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="current">Current Market</TabsTrigger>
            <TabsTrigger value="history">Price History</TabsTrigger>
            <TabsTrigger value="condition">By Condition</TabsTrigger>
            <TabsTrigger value="recent-sales">Recent Sales</TabsTrigger>
          </TabsList>

          <TabsContent value="current" className="pt-4">
            <div className="grid grid-cols-2 gap-4 mb-4 md:grid-cols-3">
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">
                  Average Price
                </h4>
                <p className="text-2xl font-bold">
                  {formatPrice(data.currentMarket.averagePrice)}
                </p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">
                  Lowest Price
                </h4>
                <p className="text-2xl font-bold">
                  {formatPrice(data.currentMarket.lowestPrice)}
                </p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">
                  Highest Price
                </h4>
                <p className="text-2xl font-bold">
                  {formatPrice(data.currentMarket.highestPrice)}
                </p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">
                  New Condition
                </h4>
                <p className="text-2xl font-bold">
                  {formatPrice(data.currentMarket.newConditionAvgPrice)}
                </p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">
                  Used Condition
                </h4>
                <p className="text-2xl font-bold">
                  {formatPrice(data.currentMarket.usedConditionAvgPrice)}
                </p>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <h4 className="text-sm font-medium text-muted-foreground">
                  Total Listings
                </h4>
                <p className="text-2xl font-bold">
                  {data.currentMarket.totalListings}
                </p>
              </div>
            </div>

            <div className="text-muted-foreground text-sm mt-4">
              Last updated: {new Date(data.lastUpdated).toLocaleString()}
            </div>
          </TabsContent>

          <TabsContent value="history" className="pt-4">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={prepareSalesHistoryChart()}
                  margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis tickFormatter={(value) => `$${value}`} />
                  <RechartsTooltip
                    formatter={priceFormatter}
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-background border border-border p-2 rounded-md shadow-md">
                            <p className="font-medium">{label}</p>
                            <p className="text-primary">
                              Price: {formatPrice(payload[0].value as number)}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Condition: {payload[0].payload.condition}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Type: {payload[0].payload.wasAuction}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Source: {payload[0].payload.source}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="price"
                    stroke="#0ea5e9"
                    activeDot={{ r: 8 }}
                    name="Sales Price"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between mt-4">
              <div>
                <h4 className="text-sm font-medium">Average Sale Price</h4>
                <p className="text-xl font-bold">
                  {formatPrice(data.salesHistory.averageSalePrice)}
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium">Sales Volume</h4>
                <p className="text-xl font-bold">
                  {data.salesHistory.salesVolume} sales
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="condition" className="pt-4">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={prepareConditionChart()}
                  margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
                >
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

          {/* Recent Sales Tab */}
          <TabsContent value="recent-sales" className="pt-4">
            <div className="overflow-auto">
              <table className="w-full min-w-[500px] text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left font-medium py-2 pl-2">Date</th>
                    <th className="text-left font-medium py-2">Price</th>
                    <th className="text-left font-medium py-2">Condition</th>
                    <th className="text-left font-medium py-2">Type</th>
                    <th className="text-left font-medium py-2">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {data.salesHistory.completedSales.map((sale, index) => {
                    const saleDate = new Date(sale.date).toLocaleDateString();
                    const isGeneratedData = sale.itemId?.startsWith("gen-");

                    return (
                      <tr key={index} className="border-b hover:bg-muted/50">
                        <td className="py-2 pl-2">{saleDate}</td>
                        <td className="py-2">{formatPrice(sale.price)}</td>
                        <td className="py-2">{sale.condition}</td>
                        <td className="py-2">
                          {sale.wasAuction ? "Auction" : "Buy Now"}
                        </td>
                        <td className="py-2">
                          {isGeneratedData ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge
                                    variant="outline"
                                    className="bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100 cursor-help flex items-center"
                                  >
                                    <AlertCircle className="h-3 w-3 mr-1" />
                                    Generated Data
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>
                                    This is generated data because the eBay API
                                    is unavailable.
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    The values are based on typical market
                                    patterns for this type of set.
                                  </p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : data.dataSource?.isCachedData ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge
                                    variant="outline"
                                    className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 cursor-help flex items-center"
                                  >
                                    <Clock className="h-3 w-3 mr-1" />
                                    Cached Data
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>
                                    This data is from our cached database of
                                    historical sales.
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    It represents real market data that was
                                    previously collected.
                                  </p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            <Badge
                              variant="outline"
                              className="bg-green-50 text-green-700 border-green-200 flex items-center"
                            >
                              <TrendingUp className="h-3 w-3 mr-1" />
                              Live Data
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="text-xs text-muted-foreground mt-4">
              Last updated: {new Date(data.lastUpdated).toLocaleString()}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
