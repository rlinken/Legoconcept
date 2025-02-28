import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LegoSet, User, MarketListing, WatchlistItem } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { formatPrice, formatGrowthPercentage } from "@/lib/utils";

import {
  ArrowLeft,
  Heart,
  History,
  TrendingUp,
  Calendar,
  Package,
  Tag,
  ShoppingCart,
  ExternalLink,
  Layers,
  Clock,
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

// Simulating marketplace data for price points
interface PricePoint {
  price: number;
  source: string;
  date: string;
  url?: string;
}

interface SetDetailsProps {
  params: {
    id: string;
  };
}

export default function SetDetails() {
  const [, params] = useRoute<{ id: string }>("/set/:id");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const setId = parseInt(params?.id || "0");
  // In a real app, this would come from auth context
  const userId = 1; 
  const [hasMinifigures, setHasMinifigures] = useState(false);

  // Fetch set data
  const { data: set, isLoading: isLoadingSet } = useQuery<LegoSet>({
    queryKey: [`/api/sets/${setId}`],
    enabled: !!setId,
  });

  // Fetch marketplace listings for this set
  const { data: marketListings = [] } = useQuery<MarketListing[]>({
    queryKey: [`/api/marketplace/set/${setId}`],
    enabled: !!setId,
  });

  // Fetch price history for this set
  const { data: priceHistory = [] } = useQuery<PricePoint[]>({
    queryKey: [`/api/price-history/${set?.setNumber}`],
    enabled: !!set?.setNumber,
  });
  
  // Check if set is in watchlist
  const { data: watchlistStatus = { inWatchlist: false }, isLoading: isLoadingWatchlist } = useQuery<{ inWatchlist: boolean }>({
    queryKey: [`/api/watchlist/${userId}/${setId}`],
    enabled: !!setId,
    // Using catch error retry false to handle expected 404s
    retry: false,
    gcTime: 0,
    // Using silence to avoid throwing errors on 404 which is expected here
    throwOnError: false
  });
  
  // Add to watchlist mutation
  const addToWatchlistMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/watchlist", { 
        userId,
        setId
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}/${setId}`] });
      toast({
        title: "Added to watchlist",
        description: "You'll be notified of price changes for this set",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to add to watchlist",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Remove from watchlist mutation
  const removeFromWatchlistMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/watchlist/${userId}/${setId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}/${setId}`] });
      toast({
        title: "Removed from watchlist",
        description: "Set has been removed from your watchlist",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to remove from watchlist",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  // Simulated price points if real data isn't available
  const [simulatedPricePoints, setSimulatedPricePoints] = useState<PricePoint[]>([]);

  useEffect(() => {
    if (set && priceHistory.length === 0) {
      // Create simulated price points for demo purposes
      const basePrice = set.retailPrice;
      const lastYear = new Date();
      lastYear.setFullYear(lastYear.getFullYear() - 1);
      
      const simulatedPoints: PricePoint[] = [];
      
      // Generate 12 monthly price points
      for (let i = 0; i < 12; i++) {
        const date = new Date(lastYear);
        date.setMonth(lastYear.getMonth() + i);
        
        // Increase price by random amount (0.5% to 3%)
        const randomIncrease = basePrice * (0.5 + Math.random() * 2.5) / 100;
        const previousPrice = i > 0 ? simulatedPoints[i-1].price : basePrice;
        const newPrice = previousPrice + randomIncrease;
        
        simulatedPoints.push({
          price: newPrice,
          source: Math.random() > 0.5 ? "BrickLink" : "eBay",
          date: date.toISOString().split('T')[0],
          url: "#"
        });
      }
      
      setSimulatedPricePoints(simulatedPoints);
    }
  }, [set, priceHistory]);
  
  // Check if set has minifigures based on theme
  useEffect(() => {
    if (set) {
      // Certain themes almost always include minifigures
      const minifigThemes = [
        'Star Wars', 'City', 'Harry Potter', 'Marvel', 'DC', 
        'Ninjago', 'Friends', 'Disney', 'Castle', 'Minecraft',
        'Indiana Jones', 'Lord of the Rings', 'Pirates',
        'Super Heroes', 'Creator Expert', 'Ideas'
      ];
      
      // Technic, Architecture rarely have minifigures
      const nonMinifigThemes = ['Technic', 'Architecture', 'Art'];
      
      if (minifigThemes.some(theme => set.theme.includes(theme))) {
        setHasMinifigures(true);
      } else if (nonMinifigThemes.some(theme => set.theme.includes(theme))) {
        setHasMinifigures(false);
      } else {
        // Default to showing tab based on piece count - sets with more pieces likely have minifigs
        setHasMinifigures(set.pieceCount > 100);
      }
    }
  }, [set]);

  // Combined price points (real or simulated)
  const allPricePoints = priceHistory.length > 0 ? priceHistory : simulatedPricePoints;

  // Calculate price growth percentage
  const calculateGrowth = () => {
    if (!set) return 0;
    if (allPricePoints.length < 2) return 0;
    
    const oldestPrice = allPricePoints[0].price;
    const newestPrice = allPricePoints[allPricePoints.length - 1].price;
    
    return ((newestPrice - oldestPrice) / oldestPrice) * 100;
  };

  if (isLoadingSet) {
    return <SetDetailsLoading />;
  }

  if (!set) {
    return (
      <div className="container max-w-7xl mx-auto p-6">
        <div className="flex items-center mb-6">
          <Button variant="ghost" onClick={() => navigate("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Collection
          </Button>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <h1 className="text-2xl font-bold mb-4">Set Not Found</h1>
          <p className="text-neutral-500 mb-6">The LEGO set you're looking for doesn't exist.</p>
          <Button onClick={() => navigate("/")}>Return to Collection</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-7xl mx-auto p-6">
      {/* Back button */}
      <div className="flex items-center mb-6">
        <Button variant="ghost" onClick={() => navigate("/")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Collection
        </Button>
      </div>

      {/* Set header */}
      <div className="bg-white rounded-lg shadow-sm mb-6">
        <div className="grid md:grid-cols-2 gap-6 p-6">
          {/* Left column - Image */}
          <div className="flex items-center justify-center p-4">
            <div className="w-full max-w-md aspect-square rounded-lg overflow-hidden shadow-md">
              <img 
                src={set.imageUrl}
                alt={set.name}
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          {/* Right column - Details */}
          <div className="flex flex-col">
            <div className="flex items-center mb-2">
              <h1 className="text-2xl font-bold">{set.name}</h1>
            </div>
            
            <div className="flex items-center space-x-3 mb-4">
              <Badge variant="outline" className="border-neutral-200">
                {set.setNumber}
              </Badge>
              <Badge variant="outline" className="border-neutral-200">
                {set.theme}
              </Badge>
              {set.isRetired && (
                <Badge variant="outline" className="bg-amber-100 text-amber-800 border-none">
                  Retired
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="flex flex-col">
                <span className="text-sm text-neutral-500">Retail Price</span>
                <span className="text-xl font-semibold">{formatPrice(set.retailPrice)}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm text-neutral-500">Current Value</span>
                <span className="text-xl font-semibold">{formatPrice(set.currentValue)}</span>
                <span className={`text-sm ${set.currentValue > set.retailPrice ? 'text-green-600' : 'text-red-600'}`}>
                  {formatGrowthPercentage(calculateGrowth())}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm text-neutral-500">Release Year</span>
                <span className="font-semibold">{set.releaseYear}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm text-neutral-500">Piece Count</span>
                <span className="font-semibold">{set.pieceCount?.toLocaleString() || '0'}</span>
              </div>
            </div>

            <div className="flex space-x-4 mt-auto">
              <Button className="flex-1" variant="default">
                <ShoppingCart className="mr-2 h-4 w-4" />
                List For Sale
              </Button>
              <Button 
                className="flex-1" 
                variant="outline"
                onClick={() => (watchlistStatus && watchlistStatus.inWatchlist) ? removeFromWatchlistMutation.mutate() : addToWatchlistMutation.mutate()}
                disabled={addToWatchlistMutation.isPending || removeFromWatchlistMutation.isPending}
              >
                <Heart 
                  className={`mr-2 h-4 w-4 ${(watchlistStatus && watchlistStatus.inWatchlist) ? 'fill-red-500 text-red-500' : ''}`} 
                />
                {(watchlistStatus && watchlistStatus.inWatchlist) ? 'Remove from Watchlist' : 'Add to Watchlist'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="bg-white rounded-lg shadow-sm">
        <TabsList className="border-b p-0 h-auto">
          <TabsTrigger value="overview" className="px-6 py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto">
            Overview
          </TabsTrigger>
          <TabsTrigger value="pricing" className="px-6 py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto">
            Price History
          </TabsTrigger>
          <TabsTrigger value="parts" className="px-6 py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto">
            Parts List
          </TabsTrigger>
          {hasMinifigures && (
            <TabsTrigger value="minifigures" className="px-6 py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto">
              <Users className="h-4 w-4 mr-2" />
              Minifigures
            </TabsTrigger>
          )}
          <TabsTrigger value="marketplace" className="px-6 py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto">
            Marketplace
          </TabsTrigger>
        </TabsList>
        
        {/* Overview Tab */}
        <TabsContent value="overview" className="p-6">
          <div className="grid md:grid-cols-3 gap-6">
            <Card className="col-span-2">
              <CardHeader className="pb-2">
                <CardTitle>Set Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-start space-x-3">
                    <Calendar className="h-5 w-5 text-neutral-400" />
                    <div>
                      <p className="font-medium">Release Date</p>
                      <p className="text-sm text-neutral-500">{set.releaseYear}</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Layers className="h-5 w-5 text-neutral-400" />
                    <div>
                      <p className="font-medium">Piece Count</p>
                      <p className="text-sm text-neutral-500">{set.pieceCount?.toLocaleString() || '0'} pieces</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Tag className="h-5 w-5 text-neutral-400" />
                    <div>
                      <p className="font-medium">Theme</p>
                      <p className="text-sm text-neutral-500">{set.theme}</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Package className="h-5 w-5 text-neutral-400" />
                    <div>
                      <p className="font-medium">Set Number</p>
                      <p className="text-sm text-neutral-500">{set.setNumber}</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Clock className="h-5 w-5 text-neutral-400" />
                    <div>
                      <p className="font-medium">Retirement Status</p>
                      <p className="text-sm text-neutral-500">{set.isRetired ? 'Retired' : 'Available'}</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <TrendingUp className="h-5 w-5 text-neutral-400" />
                    <div>
                      <p className="font-medium">Value Change</p>
                      <p className={`text-sm ${set.currentValue > set.retailPrice ? 'text-green-600' : 'text-red-600'}`}>
                        {formatGrowthPercentage(calculateGrowth())} since release
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Market Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-neutral-500">Retail Price:</span>
                    <span className="font-medium">{formatPrice(set.retailPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-neutral-500">Current Value:</span>
                    <span className="font-medium">{formatPrice(set.currentValue)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-neutral-500">Lowest Market Price:</span>
                    <span className="font-medium">{formatPrice(set.currentValue * 0.9)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-neutral-500">Highest Market Price:</span>
                    <span className="font-medium">{formatPrice(set.currentValue * 1.1)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-neutral-500">Average Sale Price:</span>
                    <span className="font-medium">{formatPrice(set.currentValue)}</span>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button variant="outline" className="w-full" size="sm">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View Market Data
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
        
        {/* Price History Tab */}
        <TabsContent value="pricing" className="p-6">
          <Card>
            <CardHeader>
              <CardTitle>Price History</CardTitle>
              <CardDescription>
                Tracking price changes across multiple marketplaces
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Price history graph would go here */}
              <div className="h-64 bg-neutral-100 rounded-md flex items-center justify-center mb-6">
                <p className="text-neutral-500">Price history chart visualization</p>
              </div>
              
              <div className="space-y-4">
                <h3 className="font-semibold">Recent Price Points</h3>
                <div className="space-y-2">
                  {allPricePoints.slice(-5).reverse().map((point, i) => (
                    <div key={i} className="flex justify-between py-2 border-b border-neutral-100">
                      <div className="flex items-center">
                        <div className="w-2 h-2 rounded-full bg-primary mr-2"></div>
                        <span className="font-medium">{point.source}</span>
                        <span className="text-sm text-neutral-500 ml-2">{point.date}</span>
                      </div>
                      <span className="font-semibold">{formatPrice(point.price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Parts List Tab */}
        <TabsContent value="parts" className="p-6">
          <Card>
            <CardHeader>
              <CardTitle>Parts List</CardTitle>
              <CardDescription>
                {set.pieceCount?.toLocaleString() || '0'} pieces in this set
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between mb-4">
                  <Button variant="outline" size="sm">
                    <ChevronLeft className="h-4 w-4 mr-2" />
                    Previous
                  </Button>
                  <span className="text-sm text-neutral-500">Page 1 of 10</span>
                  <Button variant="outline" size="sm">
                    Next
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
                
                {/* Sample parts list */}
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b border-neutral-100">
                      <div className="flex items-center">
                        <div className="w-10 h-10 bg-neutral-200 rounded-md mr-3 flex-shrink-0"></div>
                        <div>
                          <span className="font-medium">Part #{10000 + i}</span>
                          <p className="text-sm text-neutral-500">2x3 Brick</p>
                        </div>
                      </div>
                      <div className="flex items-center">
                        <span className="text-sm mr-4">Quantity: {Math.floor(Math.random() * 10) + 1}</span>
                        <span className="font-medium">{formatPrice(Math.random() * 2)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="flex justify-between">
                  <div>
                    <p className="text-sm text-neutral-500">Total Parts: {set.pieceCount?.toLocaleString() || '0'}</p>
                    <p className="text-sm text-neutral-500">Unique Parts: {Math.floor((set.pieceCount || 0) * 0.3).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-neutral-500">Parts Value:</p>
                    <p className="font-semibold">{formatPrice(set.retailPrice * 1.2)}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Minifigures Tab - Only shown when set has minifigures */}
        {hasMinifigures && (
          <TabsContent value="minifigures" className="p-6">
            <Card>
              <CardHeader>
                <CardTitle>Minifigures</CardTitle>
                <CardDescription>
                  Collectible minifigures included in this set
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Sample minifigures - in a real implementation these would come from API */}
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="flex flex-col bg-white border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                        <div className="h-48 bg-neutral-100 relative flex items-center justify-center">
                          <div className="w-32 h-32 bg-neutral-200 rounded-md"></div>
                          {/* Show status badge */}
                          {i % 3 === 0 && (
                            <div className="absolute top-2 right-2 bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-medium">
                              Rare
                            </div>
                          )}
                        </div>
                        <div className="p-4">
                          <h3 className="font-medium">{set.theme} Character #{i+1}</h3>
                          <p className="text-sm text-neutral-500 mb-3">From {set.name}</p>
                          <div className="flex justify-between items-center">
                            <span className="font-bold">{formatPrice((i+1) * 8.99)}</span>
                            <Button variant="outline" size="sm">
                              <ShoppingCart className="h-4 w-4 mr-2" />
                              Sell
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="bg-neutral-50 p-4 rounded-lg border mt-8">
                    <h3 className="font-medium mb-2">Minifigure Value Analysis</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm text-neutral-500">Total Minifigs</p>
                        <p className="font-semibold">{6}</p>
                      </div>
                      <div>
                        <p className="text-sm text-neutral-500">Rare Minifigs</p>
                        <p className="font-semibold">{2}</p>
                      </div>
                      <div>
                        <p className="text-sm text-neutral-500">Total Value</p>
                        <p className="font-semibold">{formatPrice(8.99 * 21)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-neutral-500">% of Set Value</p>
                        <p className="font-semibold">{Math.round((8.99 * 21) / set.currentValue * 100)}%</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <div className="w-full flex justify-between">
                  <Button variant="outline">
                    <Search className="h-4 w-4 mr-2" />
                    Find Similar
                  </Button>
                  <Button variant="default">
                    <Plus className="h-4 w-4 mr-2" />
                    Add to Collection
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </TabsContent>
        )}
        
        {/* Marketplace Tab */}
        <TabsContent value="marketplace" className="p-6">
          <Card>
            <CardHeader>
              <CardTitle>Marketplace Listings</CardTitle>
              <CardDescription>
                Current listings across all marketplaces
              </CardDescription>
            </CardHeader>
            <CardContent>
              {marketListings.length > 0 ? (
                <div className="space-y-4">
                  {marketListings.map((listing, i) => (
                    <div key={i} className="flex justify-between items-center py-3 border-b border-neutral-100">
                      <div>
                        <div className="font-medium">{set.name}</div>
                        <div className="text-sm text-neutral-500">Condition: {listing.condition}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{formatPrice(listing.price)}</div>
                        <Button size="sm" variant="default" className="mt-1">
                          View Listing
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                // Sample listings if no real ones available
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex justify-between items-center py-3 border-b border-neutral-100">
                      <div>
                        <div className="font-medium">{set.name}</div>
                        <div className="text-sm text-neutral-500">
                          Condition: {["New", "Used", "Sealed"][i % 3]}
                        </div>
                        <div className="text-sm text-neutral-500">
                          Seller: Sample Seller {i + 1}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">
                          {formatPrice(set.currentValue * (0.9 + (i * 0.1)))}
                        </div>
                        <Button size="sm" variant="default" className="mt-1">
                          View Listing
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            <CardFooter>
              <div className="w-full flex justify-between">
                <Button variant="outline">
                  <History className="h-4 w-4 mr-2" />
                  Past Sales
                </Button>
                <Button variant="default">
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  List Your Set
                </Button>
              </div>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SetDetailsLoading() {
  return (
    <div className="container max-w-7xl mx-auto p-6">
      <div className="flex items-center mb-6">
        <Button variant="ghost" disabled>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Collection
        </Button>
      </div>

      <div className="bg-white rounded-lg shadow-sm mb-6">
        <div className="grid md:grid-cols-2 gap-6 p-6">
          {/* Image skeleton */}
          <div className="flex items-center justify-center p-4">
            <Skeleton className="w-full max-w-md aspect-square rounded-lg" />
          </div>

          {/* Details skeleton */}
          <div className="flex flex-col">
            <Skeleton className="h-8 w-3/4 mb-2" />
            <div className="flex items-center space-x-3 mb-4">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-24" />
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="flex flex-col">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-6 w-20" />
              </div>
              <div className="flex flex-col">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-6 w-20" />
              </div>
              <div className="flex flex-col">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-6 w-20" />
              </div>
              <div className="flex flex-col">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-6 w-20" />
              </div>
            </div>

            <div className="flex space-x-4 mt-auto">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs skeleton */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="border-b px-6 py-3 flex space-x-6">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
        </div>
        <div className="p-6">
          <Skeleton className="h-64 w-full mb-6" />
          <div className="grid md:grid-cols-3 gap-6">
            <Skeleton className="h-40 w-full col-span-2" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}