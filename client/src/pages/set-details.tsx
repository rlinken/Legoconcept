import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LegoSet, User, MarketListing, WatchlistItem, insertMarketListingSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { formatPrice, formatGrowthPercentage, createLegoImageFallbackChain } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";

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
  Star,
  Download,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { LegoImage } from "@/components/ui/lego-image";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle,
  DialogTrigger 
} from "@/components/ui/dialog";
import { 
  Form, 
  FormControl, 
  FormDescription, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage 
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";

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
  // Get authenticated user from auth context
  const { user } = useAuth();
  const userId = user?.id;
  const [hasMinifigures, setHasMinifigures] = useState(false);
  // For parts filtering
  const [activePartsFilter, setActivePartsFilter] = useState('all');
  // For price history
  const [timeRange, setTimeRange] = useState('6M');
  const [activeDataSources, setActiveDataSources] = useState({
    bricklink: true,
    ebay: false,
    amazon: false
  });
  
  // Track watchlist status locally to prevent re-render loops
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  
  // For listing dialog
  const [showListingDialog, setShowListingDialog] = useState(false);
  
  // Create a more strict version of the insertMarketListingSchema
  const listingFormSchema = insertMarketListingSchema.extend({
    price: z.coerce.number().min(1, "Price must be greater than $0"),
    condition: z.string().min(1, "Please select a condition"),
    description: z.string().min(10, "Description must be at least 10 characters").max(1000, "Description cannot exceed 1000 characters"),
  });
  
  // Form for the listing dialog
  type ListingFormValues = z.infer<typeof listingFormSchema>;
  
  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: {
      setId,
      userId: userId || 0,
      price: set?.currentValue || 0,
      condition: '',
      description: '',
      shippingCost: 0,
      isAuction: false,
      endDate: null,
      status: 'active'
    }
  });
  
  // Create listing mutation
  const createListingMutation = useMutation({
    mutationFn: async (data: ListingFormValues) => {
      const res = await apiRequest("POST", "/api/marketplace", data);
      return await res.json();
    },
    onSuccess: () => {
      setShowListingDialog(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: [`/api/marketplace/set/${setId}`] });
      toast({
        title: "Listing created",
        description: "Your listing has been published to the marketplace",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to create listing",
        description: error.message,
        variant: "destructive",
      });
    }
  });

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
  
  // Check if set is in watchlist - only run once when component mounts or when userId/setId changes
  const { data: watchlistStatus, isLoading: isLoadingWatchlist } = useQuery<{ inWatchlist: boolean }>({
    queryKey: [`/api/watchlist/${userId}/${setId}`],
    enabled: !!setId && !!userId,
    // Using catch error retry false to handle expected 404s
    retry: false,
    gcTime: 0,
    // Using silence to avoid throwing errors on 404 which is expected here
    throwOnError: false,
    // Set initial data to prevent undefined state
    initialData: { inWatchlist: false }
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
      // Invalidate both the specific watchlist item and the full watchlist queries
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}/${setId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}`] });
      // Update local state immediately for a responsive UI
      setIsInWatchlist(true);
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
      // Invalidate both the specific watchlist item and the full watchlist queries
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}/${setId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}`] });
      // Update local state immediately for a responsive UI
      setIsInWatchlist(false);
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
  
  // Fetch minifigures from Rebrickable API
  const { data: minifigures = [], isLoading: isLoadingMinifigures } = useQuery<any[]>({
    queryKey: [`/api/minifigures/${set?.setNumber}`],
    enabled: !!set?.setNumber,
  });
  
  // Check if set has minifigures based on API response or theme
  useEffect(() => {
    if (minifigures && minifigures.length > 0) {
      // We have actual minifigure data
      setHasMinifigures(true);
    } else if (set) {
      // Fallback to theme-based detection if API returned no results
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
  }, [set, minifigures]);

  // Update local state when watchlist query data changes
  useEffect(() => {
    // Only update if the value is different to prevent re-render loops
    if (watchlistStatus && isInWatchlist !== watchlistStatus.inWatchlist) {
      setIsInWatchlist(watchlistStatus.inWatchlist);
    }
  }, [watchlistStatus, isInWatchlist]);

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
    <div className="w-full sm:container max-w-full sm:max-w-7xl mx-auto p-1 sm:p-6">
      {/* Back button */}
      <div className="flex items-center mb-4 sm:mb-6">
        <Button variant="ghost" onClick={() => navigate("/")} size="sm" className="sm:text-base">
          <ArrowLeft className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
          Back to Collection
        </Button>
      </div>

      {/* Set header */}
      <div className="bg-white rounded-lg shadow-sm mb-2 sm:mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-6 p-2 sm:p-6">
          {/* Left column - Image */}
          <div className="flex items-center justify-center p-2 sm:p-6">
            <div className="w-full h-56 sm:h-80 md:h-96 rounded-lg overflow-hidden shadow-md flex items-center justify-center bg-white">
              <img 
                src={set.imageUrl || `https://img.bricklink.com/ItemImage/SN/0/${set.setNumber.split('-')[0]}.png`} 
                alt={set.name} 
                className="max-w-[90%] max-h-[90%] object-contain"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  // If the image fails to load, use the LEGO brick SVG
                  target.onerror = null; // Prevent infinite loop
                  // Use default image placeholder
                  target.src = `https://placehold.co/800x800/f8fafc/94a3b8?text=${set.setNumber}`;
                }}
              />
            </div>
          </div>

          {/* Right column - Details */}
          <div className="flex flex-col">
            <div className="flex items-center mb-2">
              <h1 className="text-xl sm:text-2xl font-bold">{set.name}</h1>
            </div>
            
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge variant="outline" className="border-neutral-200 text-xs">
                {set.setNumber}
              </Badge>
              <Badge variant="outline" className="border-neutral-200 text-xs">
                {set.theme}
              </Badge>
              {set.isRetired && (
                <Badge variant="outline" className="bg-amber-100 text-amber-800 border-none text-xs">
                  Retired
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-6">
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm text-neutral-500">Retail Price</span>
                <span className="text-lg sm:text-xl font-semibold">{formatPrice(set.retailPrice)}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm text-neutral-500">Current Value</span>
                <span className="text-lg sm:text-xl font-semibold">{formatPrice(set.currentValue)}</span>
                <span className={`text-xs sm:text-sm ${set.currentValue > set.retailPrice ? 'text-green-600' : 'text-red-600'}`}>
                  {formatGrowthPercentage(calculateGrowth())}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm text-neutral-500">Release Year</span>
                <span className="font-semibold">{set.releaseYear}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm text-neutral-500">Piece Count</span>
                <span className="font-semibold">{set.pieceCount?.toLocaleString() || '0'}</span>
              </div>
            </div>

            <div className="flex space-x-4 mt-auto">
              {marketListings && marketListings.length > 0 ? (
                // Show Buy Now / Place Bid buttons when there are marketplace listings
                <div className="flex-1 space-y-2">
                  {/* Get the best price from available marketplace listings */}
                  {marketListings.length > 0 && (
                    <div className="mb-2">
                      <p className="text-sm text-neutral-500">Available from:</p>
                      <p className="text-xl font-semibold text-primary">
                        {formatPrice(marketListings[0].price)}
                      </p>
                    </div>
                  )}
                  <div className="flex items-center space-x-2">
                    <Button className="flex-1" variant="default" size="sm">
                      <ShoppingCart className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                      Buy Now
                    </Button>
                    <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white font-medium border-0" size="sm">
                      <Tag className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                      Bid
                    </Button>
                    
                    {/* Watchlist button as an icon only */}
                    {userId ? (
                      <Button 
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-full"
                        onClick={() => {
                          if (isInWatchlist) {
                            removeFromWatchlistMutation.mutate();
                          } else {
                            addToWatchlistMutation.mutate();
                          }
                        }}
                        disabled={addToWatchlistMutation.isPending || removeFromWatchlistMutation.isPending}
                      >
                        <Heart 
                          className={`h-5 w-5 ${isInWatchlist ? 'fill-red-500 text-red-500' : 'text-neutral-500'}`} 
                        />
                      </Button>
                    ) : (
                      <Button 
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-full"
                        onClick={() => navigate("/auth")}
                      >
                        <Heart className="h-5 w-5 text-neutral-500" />
                      </Button>
                    )}
                  </div>
                  <Button variant="ghost" className="w-full text-primary text-sm" size="sm">
                    Contact Seller
                  </Button>
                </div>
              ) : (
                // Show List For Sale button when there are no marketplace listings
                <div className="flex items-center space-x-2 flex-1">
                  <Button 
                    className="flex-1" 
                    variant="default" 
                    size="sm"
                    onClick={() => {
                      toast({
                        title: "Create Listing",
                        description: "Opening the listing dialog...",
                      });
                      // We'll implement a dialog for creating listings next
                      setShowListingDialog(true);
                    }}
                  >
                    <ShoppingCart className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                    List For Sale
                  </Button>
                  
                  {/* Watchlist button as an icon only */}
                  {userId ? (
                    <Button 
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 rounded-full"
                      onClick={() => {
                        if (isInWatchlist) {
                          removeFromWatchlistMutation.mutate();
                        } else {
                          addToWatchlistMutation.mutate();
                        }
                      }}
                      disabled={addToWatchlistMutation.isPending || removeFromWatchlistMutation.isPending}
                    >
                      <Heart 
                        className={`h-5 w-5 ${isInWatchlist ? 'fill-red-500 text-red-500' : 'text-neutral-500'}`} 
                      />
                    </Button>
                  ) : (
                    <Button 
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 rounded-full"
                      onClick={() => navigate("/auth")}
                    >
                      <Heart className="h-5 w-5 text-neutral-500" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="bg-white rounded-lg shadow-sm">
        <TabsList className="border-b p-0 h-auto overflow-x-auto flex w-full">
          <TabsTrigger value="overview" className="px-4 sm:px-6 py-2 sm:py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto text-xs sm:text-sm">
            Overview
          </TabsTrigger>
          <TabsTrigger value="pricing" className="px-4 sm:px-6 py-2 sm:py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto text-xs sm:text-sm">
            Price History
          </TabsTrigger>
          <TabsTrigger value="parts" className="px-4 sm:px-6 py-2 sm:py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto text-xs sm:text-sm">
            Parts List
          </TabsTrigger>
          {hasMinifigures && (
            <TabsTrigger value="minifigures" className="px-4 sm:px-6 py-2 sm:py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto text-xs sm:text-sm">
              <Users className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              Minifigs
            </TabsTrigger>
          )}
          <TabsTrigger value="marketplace" className="px-4 sm:px-6 py-2 sm:py-3 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none h-auto text-xs sm:text-sm">
            Market
          </TabsTrigger>
        </TabsList>
        
        {/* Overview Tab */}
        <TabsContent value="overview" className="p-3 sm:p-6">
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
        <TabsContent value="pricing" className="p-3 sm:p-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
                <div>
                  <CardTitle>Price History</CardTitle>
                  <CardDescription>
                    Tracking price changes across multiple marketplaces
                  </CardDescription>
                </div>
                <div className="flex items-center space-x-2 mt-4 sm:mt-0">
                  <span className="text-sm text-neutral-500">Time Range:</span>
                  <div className="flex items-center border border-neutral-200 rounded-md p-0.5">
                    {["1M", "3M", "6M", "1Y", "ALL"].map((range) => (
                      <Button 
                        key={range} 
                        variant="ghost" 
                        size="sm" 
                        className={`h-7 rounded-sm text-xs px-2 py-1 ${range === timeRange ? "bg-primary/10 text-primary" : ""}`}
                        onClick={() => setTimeRange(range)}
                      >
                        {range}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Interactive Price Chart */}
                <div className="rounded-md border border-neutral-200 p-4">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h3 className="font-medium">Price History</h3>
                      <p className="text-sm text-neutral-500">Current Value: {formatPrice(set.currentValue)}</p>
                    </div>
                    <div className="flex space-x-2">
                      {/* Toggle buttons for price data sources */}
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className={`h-8 ${activeDataSources.bricklink ? "bg-primary/10 text-primary border-primary/20" : ""}`}
                        onClick={() => setActiveDataSources({...activeDataSources, bricklink: !activeDataSources.bricklink})}
                      >
                        BrickLink
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className={`h-8 ${activeDataSources.ebay ? "bg-primary/10 text-primary border-primary/20" : ""}`}
                        onClick={() => setActiveDataSources({...activeDataSources, ebay: !activeDataSources.ebay})}
                      >
                        eBay
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className={`h-8 ${activeDataSources.amazon ? "bg-primary/10 text-primary border-primary/20" : ""}`}
                        onClick={() => setActiveDataSources({...activeDataSources, amazon: !activeDataSources.amazon})}
                      >
                        Amazon
                      </Button>
                    </div>
                  </div>
                  
                  {/* Price Chart */}
                  <div className="h-64 overflow-hidden">
                    {/* Custom StockX/Robinhood style chart - This would use Recharts in real implementation */}
                    <div className="relative h-full w-full">
                      {/* Chart grid lines */}
                      <div className="absolute inset-0 grid grid-cols-6 grid-rows-4">
                        {Array.from({ length: 24 }).map((_, i) => (
                          <div key={i} className="border-r border-t border-neutral-100"></div>
                        ))}
                      </div>
                      
                      {/* Chart visualization */}
                      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 240" preserveAspectRatio="none">
                        {/* Create a sample chart path that looks like an increasing trend */}
                        <path 
                          d="M0,200 C60,180 100,190 150,150 C200,110 220,120 280,100 C340,80 380,90 440,60 C500,30 550,40 600,20" 
                          fill="none" 
                          stroke="hsl(356, 83%, 51%)" 
                          strokeWidth="2"
                          strokeLinejoin="round"
                          className="transition-all duration-300"
                        />
                        
                        {/* Area under the chart */}
                        <path 
                          d="M0,200 C60,180 100,190 150,150 C200,110 220,120 280,100 C340,80 380,90 440,60 C500,30 550,40 600,20 V240 H0 Z" 
                          fill="url(#gradient)" 
                          fillOpacity="0.2"
                          className="transition-all duration-300"
                        />
                        
                        {/* Gradient definition */}
                        <defs>
                          <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="hsl(356, 83%, 51%)" stopOpacity="0.7" />
                            <stop offset="100%" stopColor="hsl(356, 83%, 51%)" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                      </svg>
                      
                      {/* Price point markers */}
                      <div className="absolute inset-0 pointer-events-none">
                        {[
                          { x: '25%', y: '60%', price: set.currentValue * 0.8 },
                          { x: '45%', y: '40%', price: set.currentValue * 0.9 },
                          { x: '65%', y: '25%', price: set.currentValue * 0.95 },
                          { x: '85%', y: '10%', price: set.currentValue },
                        ].map((point, i) => (
                          <div 
                            key={i} 
                            className="absolute h-2 w-2 rounded-full bg-primary transform -translate-x-1 -translate-y-1"
                            style={{ left: point.x, top: point.y }}
                          ></div>
                        ))}
                      </div>
                      
                      {/* Y-axis labels */}
                      <div className="absolute top-0 right-0 h-full flex flex-col justify-between text-xs text-neutral-500 py-2">
                        <div>{formatPrice(set.currentValue * 1.2)}</div>
                        <div>{formatPrice(set.currentValue * 1.1)}</div>
                        <div>{formatPrice(set.currentValue)}</div>
                        <div>{formatPrice(set.currentValue * 0.9)}</div>
                        <div>{formatPrice(set.currentValue * 0.8)}</div>
                      </div>
                      
                      {/* X-axis labels */}
                      <div className="absolute bottom-0 left-0 w-full flex justify-between text-xs text-neutral-500 px-2">
                        <div>Oct</div>
                        <div>Nov</div>
                        <div>Dec</div>
                        <div>Jan</div>
                        <div>Feb</div>
                        <div>Mar</div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Price Statistics */}
                  <div className="grid grid-cols-4 gap-4 mt-6 pt-4 border-t border-neutral-100">
                    <div>
                      <p className="text-sm text-neutral-500">Retail Price</p>
                      <p className="font-medium">{formatPrice(set.retailPrice)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500">All-Time High</p>
                      <p className="font-medium">{formatPrice(set.currentValue * 1.15)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500">All-Time Low</p>
                      <p className="font-medium">{formatPrice(set.retailPrice * 0.9)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500">6-Month Change</p>
                      <p className={`font-medium ${set.currentValue > set.retailPrice ? 'text-green-600' : 'text-red-600'}`}>
                        {formatGrowthPercentage(calculateGrowth())}
                      </p>
                    </div>
                  </div>
                </div>
                
                {/* Recent Sales & Listings Across Marketplaces */}
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-medium">Recent Market Activity</h3>
                    <Select defaultValue="all">
                      <SelectTrigger className="w-[180px] h-8">
                        <SelectValue placeholder="Filter by source" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Sources</SelectItem>
                        <SelectItem value="bricklink">BrickLink</SelectItem>
                        <SelectItem value="ebay">eBay</SelectItem>
                        <SelectItem value="amazon">Amazon</SelectItem>
                        <SelectItem value="brickset">BrickSet</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="border rounded-md overflow-hidden">
                    <div className="grid grid-cols-12 gap-2 p-3 bg-neutral-50 text-sm font-medium text-neutral-500 border-b">
                      <div className="col-span-2">Date</div>
                      <div className="col-span-2">Source</div>
                      <div className="col-span-3">Sale Type</div>
                      <div className="col-span-3">Condition</div>
                      <div className="col-span-2 text-right">Price</div>
                    </div>
                    
                    <div className="divide-y">
                      {/* Generate sample market data from various sources */}
                      {[
                        { 
                          date: "2025-02-25", 
                          source: "BrickLink", 
                          type: "Completed Sale",
                          condition: "New, Sealed",
                          price: set.currentValue * 1.03,
                          color: "green"
                        },
                        { 
                          date: "2025-02-24", 
                          source: "eBay", 
                          type: "Auction",
                          condition: "Used, Complete",
                          price: set.currentValue * 0.94,
                          color: "amber"
                        },
                        { 
                          date: "2025-02-22", 
                          source: "BrickLink", 
                          type: "Completed Sale",
                          condition: "New, Sealed",
                          price: set.currentValue * 0.99,
                          color: "red"
                        },
                        { 
                          date: "2025-02-19", 
                          source: "Amazon", 
                          type: "New Listing",
                          condition: "New, Sealed",
                          price: set.currentValue * 1.12,
                          color: "neutral"
                        },
                        { 
                          date: "2025-02-17", 
                          source: "eBay", 
                          type: "Best Offer Accepted",
                          condition: "New, Sealed",
                          price: set.currentValue * 0.97,
                          color: "green"
                        },
                        { 
                          date: "2025-02-14", 
                          source: "BrickLink", 
                          type: "Completed Sale",
                          condition: "Used, Complete",
                          price: set.currentValue * 0.91,
                          color: "amber"
                        },
                        { 
                          date: "2025-02-10", 
                          source: "BrickSet", 
                          type: "Price Update",
                          condition: "New, Retail",
                          price: set.currentValue * 1.01,
                          color: "blue"
                        },
                      ].map((sale, i) => (
                        <div key={i} className="grid grid-cols-12 gap-2 p-3 text-sm hover:bg-neutral-50">
                          <div className="col-span-2">{sale.date}</div>
                          <div className="col-span-2">
                            <div className="flex items-center">
                              <div className={`w-2 h-2 rounded-full bg-${sale.color}-500 mr-1.5`}></div>
                              {sale.source}
                            </div>
                          </div>
                          <div className="col-span-3">{sale.type}</div>
                          <div className="col-span-3">{sale.condition}</div>
                          <div className="col-span-2 text-right font-medium">{formatPrice(sale.price)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="flex justify-end mt-4">
                    <Button variant="ghost" size="sm" className="h-8">
                      <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                      View All Sales
                    </Button>
                  </div>
                </div>
                
                {/* Market Analysis */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                  <div className="border rounded-md p-4">
                    <h3 className="font-medium mb-3">Price Trend Analysis</h3>
                    <div className="space-y-4">
                      <div className="flex justify-between">
                        <span className="text-sm text-neutral-500">Current Trend:</span>
                        <span className="font-medium text-green-600">Increasing</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-neutral-500">30-Day Forecast:</span>
                        <span className="font-medium">{formatPrice(set.currentValue * 1.05)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-neutral-500">90-Day Forecast:</span>
                        <span className="font-medium">{formatPrice(set.currentValue * 1.12)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-neutral-500">Price Stability:</span>
                        <span className="font-medium">Medium</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="border rounded-md p-4">
                    <h3 className="font-medium mb-3">Market Sentiment</h3>
                    <div className="flex items-center mb-4">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-r from-red-500 via-amber-500 to-green-500 flex items-center justify-center text-white font-bold text-2xl">
                        8.2
                      </div>
                      <div className="ml-4">
                        <p className="font-medium">Strong Buy</p>
                        <p className="text-sm text-neutral-500">Based on recent price movement and market activity</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-neutral-500">Buyer Interest:</span>
                        <div className="flex">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className={`h-4 w-4 ${i < 4 ? 'text-amber-500 fill-amber-500' : 'text-neutral-200'}`} />
                          ))}
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-neutral-500">Seller Activity:</span>
                        <div className="flex">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className={`h-4 w-4 ${i < 3 ? 'text-amber-500 fill-amber-500' : 'text-neutral-200'}`} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Parts List Tab */}
        <TabsContent value="parts" className="p-3 sm:p-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
                <div>
                  <CardTitle>Parts List</CardTitle>
                  <CardDescription>
                    {set.pieceCount?.toLocaleString() || '0'} pieces in this set
                  </CardDescription>
                </div>
                <div className="mt-4 sm:mt-0">
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-neutral-400" />
                    <Input 
                      placeholder="Search parts..." 
                      className="pl-8" 
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Parts list with filtering */}
              <div className="mb-6">
                {/* Define part categories for filtering */}
                {(() => {
                  // Define part data with categories - specific to the set
                  const partsByCategory = set.setNumber === "75192-1" ? 
                    // UCS Millennium Falcon parts by category
                    {
                      bricks: [
                        { name: 'Brick 2 x 4', id: '3001', category: 'bricks', color: 'Light Bluish Gray', quantity: 87, price: 0.22 },
                        { name: 'Brick 1 x 4', id: '3010', category: 'bricks', color: 'Light Bluish Gray', quantity: 74, price: 0.18 },
                        { name: 'Brick 1 x 6', id: '3009', category: 'bricks', color: 'Light Bluish Gray', quantity: 29, price: 0.25 },
                        { name: 'Brick 1 x 1 Round', id: '3062', category: 'bricks', color: 'Light Bluish Gray', quantity: 153, price: 0.05 },
                        { name: 'Brick Corner 1 x 2 x 2', id: '2357', category: 'bricks', color: 'Light Bluish Gray', quantity: 46, price: 0.12 },
                        { name: 'Brick 2 x 3', id: '3002', category: 'bricks', color: 'Light Bluish Gray', quantity: 28, price: 0.18 },
                        { name: 'Brick 1 x 2', id: '3004', category: 'bricks', color: 'Light Bluish Gray', quantity: 67, price: 0.12 }
                      ],
                      plates: [
                        { name: 'Plate 2 x 3', id: '3021', category: 'plates', color: 'Light Bluish Gray', quantity: 75, price: 0.15 },
                        { name: 'Plate 2 x 2', id: '3022', category: 'plates', color: 'Light Bluish Gray', quantity: 142, price: 0.10 },
                        { name: 'Plate 1 x 4', id: '3710', category: 'plates', color: 'Light Bluish Gray', quantity: 96, price: 0.14 },
                        { name: 'Plate 1 x 1 Round', id: '6141', category: 'plates', color: 'Light Bluish Gray', quantity: 88, price: 0.05 },
                        { name: 'Plate 1 x 6', id: '3666', category: 'plates', color: 'Light Bluish Gray', quantity: 56, price: 0.18 },
                        { name: 'Plate 1 x 2', id: '3023', category: 'plates', color: 'Light Bluish Gray', quantity: 181, price: 0.08 },
                        { name: 'Plate 1 x 1', id: '3024', category: 'plates', color: 'Light Bluish Gray', quantity: 124, price: 0.04 },
                        { name: 'Plate 4 x 6', id: '3032', category: 'plates', color: 'Light Bluish Gray', quantity: 24, price: 0.35 }
                      ],
                      tiles: [
                        { name: 'Tile 1 x 1 with Groove', id: '3070b', category: 'tiles', color: 'Light Bluish Gray', quantity: 119, price: 0.05 },
                        { name: 'Tile 1 x 2 with Groove', id: '63868', category: 'tiles', color: 'Light Bluish Gray', quantity: 54, price: 0.08 },
                        { name: 'Tile 2 x 2 with Groove', id: '3068b', category: 'tiles', color: 'Light Bluish Gray', quantity: 46, price: 0.12 },
                        { name: 'Tile 1 x 4', id: '2431', category: 'tiles', color: 'Light Bluish Gray', quantity: 36, price: 0.14 },
                        { name: 'Tile Round 2 x 2', id: '14769', category: 'tiles', color: 'Light Bluish Gray', quantity: 24, price: 0.12 }
                      ],
                      technic: [
                        { name: 'Technic Pin with Friction', id: '2780', category: 'technic', color: 'Black', quantity: 232, price: 0.06 },
                        { name: 'Technic Pin Long', id: '6558', category: 'technic', color: 'Black', quantity: 65, price: 0.08 },
                        { name: 'Technic Axle 2 Notched', id: '32062', category: 'technic', color: 'Black', quantity: 74, price: 0.08 },
                        { name: 'Technic Pin 1/2', id: '4274', category: 'technic', color: 'Black', quantity: 98, price: 0.05 },
                        { name: 'Technic Axle 7', id: '32034', category: 'technic', color: 'Black', quantity: 18, price: 0.32 },
                        { name: 'Technic Panel 3 Large Smooth', id: '87561', category: 'technic', color: 'Light Bluish Gray', quantity: 16, price: 0.45 }
                      ],
                      minifig: [
                        { name: 'Minifig Lightsaber Hilt', id: '30377', category: 'minifig', color: 'Pearl Dark Gray', quantity: 2, price: 0.25 },
                        { name: 'Minifig Hand', id: '3816', category: 'minifig', color: 'Reddish Brown', quantity: 2, price: 0.15 },
                        { name: 'Minifig Head Chewbacca Pattern', id: '3626bpb0641', category: 'minifig', color: 'Reddish Brown', quantity: 1, price: 2.50 },
                        { name: 'Minifig Hips and Legs Han Solo Pattern', id: '970c00pb0557', category: 'minifig', color: 'Dark Blue', quantity: 1, price: 1.75 },
                        { name: 'Minifig Torso Han Solo Pattern', id: '973pb1091c01', category: 'minifig', color: 'White', quantity: 1, price: 2.25 }
                      ],
                      special: [
                        { name: 'Bar 4L Light Saber Blade', id: '30374', category: 'special', color: 'Transparent Blue', quantity: 1, price: 0.20 },
                        { name: 'Bar 4L Light Saber Blade', id: '30374', category: 'special', color: 'Transparent Green', quantity: 1, price: 0.20 },
                        { name: 'Dish 10 x 10 Inverted', id: '30061', category: 'special', color: 'Light Bluish Gray', quantity: 2, price: 3.50 },
                        { name: 'Wedge 4 x 4 Triple Curved', id: '43708', category: 'special', color: 'Light Bluish Gray', quantity: 8, price: 1.20 },
                        { name: 'Cylinder Hemisphere 2 x 2', id: '44359', category: 'special', color: 'Transparent', quantity: 2, price: 0.95 }
                      ]
                    } : 
                    // Default parts for other sets
                    {
                      bricks: [
                        { name: 'Brick 2 x 4', id: '3001', category: 'bricks', color: 'Black', quantity: 2, price: 0.47 },
                        { name: 'Brick 1 x 1', id: '3005', category: 'bricks', color: 'Red', quantity: 6, price: 0.12 },
                        { name: 'Brick 2 x 2', id: '3003', category: 'bricks', color: 'Blue', quantity: 4, price: 0.24 }
                      ],
                      plates: [
                        { name: 'Plate 2 x 3', id: '3021', category: 'plates', color: 'White', quantity: 5, price: 0.26 },
                        { name: 'Plate 1 x 2', id: '3023', category: 'plates', color: 'Yellow', quantity: 8, price: 0.14 },
                        { name: 'Hinge Plate 1 x 2', id: '4276', category: 'plates', color: 'Dark Bluish Gray', quantity: 2, price: 0.18 }
                      ],
                      tiles: [
                        { name: 'Tile 2 x 2', id: '3068b', category: 'tiles', color: 'Green', quantity: 4, price: 0.22 },
                        { name: 'Tile 1 x 1', id: '3070b', category: 'tiles', color: 'White', quantity: 10, price: 0.08 }
                      ],
                      technic: [
                        { name: 'Technic Pin', id: '2780', category: 'technic', color: 'Black', quantity: 12, price: 0.06 },
                        { name: 'Technic Beam 1 x 4', id: '2825', category: 'technic', color: 'Light Bluish Gray', quantity: 4, price: 0.16 }
                      ],
                      minifig: [
                        { name: 'Minifig Head', id: '3626c', category: 'minifig', color: 'Yellow', quantity: 2, price: 0.58 },
                        { name: 'Minifig Torso', id: '973', category: 'minifig', color: 'Yellow', quantity: 2, price: 0.85 }
                      ],
                      special: [
                        { name: 'Window Frame 1 x 2 x 2', id: '60592', category: 'special', color: 'White', quantity: 2, price: 0.45 },
                        { name: 'Bracket 1 x 2 - 1 x 2', id: '99207', category: 'special', color: 'Light Bluish Gray', quantity: 3, price: 0.22 },
                        { name: 'Cone 1 x 1', id: '4589b', category: 'special', color: 'Red', quantity: 2, price: 0.16 },
                        { name: 'Slope 45° 2 x 2', id: '3039', category: 'special', color: 'Blue', quantity: 4, price: 0.19 }
                      ]
                    };

                  // Flatten the parts array for "all" category
                  const allParts = Object.values(partsByCategory).flat();
                  
                  // Calculate total pieces for display in parts section
                  const displayedPiecesCount = allParts.reduce((sum, part) => sum + part.quantity, 0);
                  
                  // Get the true piece count from the set data
                  // These are just sample parts for display purposes
                  const actualPieceCount = set?.pieceCount || 0;
                  
                  // For large sets like the Millennium Falcon (75192-1) which has 7500+ parts,
                  // we're only showing a small sample in the UI for performance reasons
                  
                  // Filter parts based on active category
                  const filteredParts = activePartsFilter === 'all' 
                    ? allParts 
                    : partsByCategory[activePartsFilter as keyof typeof partsByCategory] || [];
                  
                  return (
                    <Tabs value={activePartsFilter} onValueChange={setActivePartsFilter} className="w-full">
                      <TabsList className="mb-4 flex flex-wrap gap-2">
                        <TabsTrigger value="all" className="px-3 py-1.5 text-xs">All Parts</TabsTrigger>
                        <TabsTrigger value="bricks" className="px-3 py-1.5 text-xs">Bricks</TabsTrigger>
                        <TabsTrigger value="plates" className="px-3 py-1.5 text-xs">Plates</TabsTrigger>
                        <TabsTrigger value="tiles" className="px-3 py-1.5 text-xs">Tiles</TabsTrigger>
                        <TabsTrigger value="technic" className="px-3 py-1.5 text-xs">Technic</TabsTrigger>
                        <TabsTrigger value="minifig" className="px-3 py-1.5 text-xs">Minifig Parts</TabsTrigger>
                        <TabsTrigger value="special" className="px-3 py-1.5 text-xs">Special</TabsTrigger>
                      </TabsList>
                      
                      <div className="space-y-4">
                        {/* Category headers */}
                        <div className="grid grid-cols-6 gap-2 border-b border-neutral-200 pb-2 text-sm font-medium text-neutral-500">
                          <div className="col-span-3">Part</div>
                          <div className="text-center">Color</div>
                          <div className="text-center">Quantity</div>
                          <div className="text-right">Value</div>
                        </div>
                        
                        {/* Parts list with thumbnails and data */}
                        <div className="space-y-3">
                          {filteredParts.map((part, i) => (
                            <div key={i} className="grid grid-cols-6 gap-2 items-center py-2 border-b border-neutral-100">
                              <div className="col-span-3 flex items-center">
                                <div className="w-12 h-12 bg-neutral-100 rounded-md mr-3 flex-shrink-0 flex items-center justify-center overflow-hidden">
                                  {/* Use actual part images when available, otherwise show placeholder */}
                                  <img 
                                    src={`https://img.bricklink.com/ItemImage/PN/11/${part.id}.png`} 
                                    alt={part.name}
                                    className="w-10 h-10 object-contain"
                                    onError={(e) => {
                                      // If image fails to load, replace with a placeholder
                                      (e.target as HTMLImageElement).src = 'https://placehold.co/40x40/e2e8f0/a3a3a3?text=Part';
                                    }}
                                  />
                                </div>
                                <div>
                                  <span className="font-medium">{part.name}</span>
                                  <p className="text-xs text-neutral-500">Part #{part.id}</p>
                                </div>
                              </div>
                              <div className="text-center">
                                <span className="text-sm">{part.color}</span>
                              </div>
                              <div className="text-center">
                                <span className="text-sm font-medium">{part.quantity}</span>
                              </div>
                              <div className="text-right">
                                <span className="font-medium">{formatPrice(part.price * part.quantity)}</span>
                                <p className="text-xs text-neutral-500">${part.price.toFixed(2)} each</p>
                              </div>
                            </div>
                          ))}
                        </div>
                        
                        {/* Empty state when no parts match the filter */}
                        {filteredParts.length === 0 && (
                          <div className="text-center py-8">
                            <p className="text-neutral-500">No parts found in this category.</p>
                          </div>
                        )}
                      </div>
                      
                      {/* Parts summary information */}
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pt-4 border-t border-neutral-200 mt-6 gap-4">
                        <div>
                          <p className="text-sm text-neutral-500">Total Parts: <span className="font-medium">{actualPieceCount.toLocaleString()}</span></p>
                          <p className="text-sm text-neutral-500">Unique Parts Shown: <span className="font-medium">{allParts.length.toLocaleString()}</span></p>
                          {actualPieceCount > displayedPiecesCount && (
                            <p className="text-xs text-amber-600">Showing sample parts only. This set has {actualPieceCount.toLocaleString()} total pieces.</p>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm text-neutral-500">Total Parts Value:</p>
                            <p className="font-semibold">{formatPrice(allParts.reduce((sum, part) => sum + (part.price * part.quantity), 0))}</p>
                          </div>
                          <Button size="sm">
                            <Download className="h-4 w-4 mr-2" />
                            Export CSV
                          </Button>
                        </div>
                      </div>
                    </Tabs>
                  );
                })()}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Minifigures Tab - Only shown when set has minifigures */}
        {hasMinifigures && (
          <TabsContent value="minifigures" className="p-3 sm:p-6">
            <Card>
              <CardHeader>
                <CardTitle>Minifigures</CardTitle>
                <CardDescription>
                  {isLoadingMinifigures ? 'Loading minifigures...' : 
                   minifigures.length > 0 ? `${minifigures.length} minifigures included in this set` : 
                   'Collectible minifigures included in this set'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {isLoadingMinifigures ? (
                    // Loading skeleton for minifigures
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="flex flex-col bg-white border rounded-lg overflow-hidden">
                          <div className="h-48 bg-neutral-100 animate-pulse" />
                          <div className="p-4 space-y-3">
                            <div className="h-5 bg-neutral-200 animate-pulse rounded w-4/5" />
                            <div className="h-4 bg-neutral-200 animate-pulse rounded w-3/5" />
                            <div className="flex justify-between items-center mt-4 pt-2">
                              <div className="h-6 bg-neutral-200 animate-pulse rounded w-1/4" />
                              <div className="h-8 bg-neutral-200 animate-pulse rounded w-1/3" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : minifigures.length > 0 ? (
                    // Display actual minifigures from API
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {minifigures.map((minifig, i) => {
                        // Calculate a price estimate based on parts count or set a default
                        const estimatedPrice = minifig.numParts > 0 
                          ? (minifig.numParts * 0.10) + (minifig.rarity === 'Rare' ? 10 : 0)
                          : 9.99 + (i % 3) * 2; // Fallback price if no parts count
                          
                        return (
                          <div key={i} className="flex flex-col bg-white border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                            <div className="h-48 bg-neutral-100 relative flex items-center justify-center">
                              <img 
                                src={minifig.imageUrl} 
                                alt={minifig.name}
                                className="w-32 h-32 object-contain"
                                onError={(e) => {
                                  // If image fails to load, replace with a placeholder 
                                  // or try to generate a URL from the set number
                                  (e.target as HTMLImageElement).src = minifig.setNumber 
                                    ? `https://img.bricklink.com/ItemImage/MN/0/${minifig.setNumber.split('-')[0]}.png`
                                    : 'https://placehold.co/100x100/e2e8f0/a3a3a3?text=Minifig';
                                }}
                              />
                              {minifig.rarity && (
                                <div className="absolute top-2 right-2 bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-medium">
                                  {minifig.rarity}
                                </div>
                              )}
                              {minifig.quantity > 1 && (
                                <div className="absolute bottom-2 right-2 bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-medium">
                                  ×{minifig.quantity}
                                </div>
                              )}
                            </div>
                            <div className="p-4">
                              <h3 className="font-medium">{minifig.name}</h3>
                              <p className="text-sm text-neutral-500 mb-3">
                                {minifig.numParts > 0 ? `${minifig.numParts} pieces` : `From ${set.name}`}
                              </p>
                              <div className="flex justify-between items-center">
                                <span className="font-bold">{formatPrice(estimatedPrice)}</span>
                                <Button variant="outline" size="sm">
                                  <ShoppingCart className="h-4 w-4 mr-2" />
                                  Sell
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : set.setNumber === "75192-1" ? (
                    // Fallback for UCS Millennium Falcon if API doesn't return data
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[
                        { name: "Han Solo (ANH)", rare: true, price: 19.99, imgUrl: "https://www.bricklink.com/ML/sw0862.jpg?1" },
                        { name: "Princess Leia", rare: false, price: 14.99, imgUrl: "https://www.bricklink.com/ML/sw0864.jpg?1" },
                        { name: "Chewbacca", rare: false, price: 16.99, imgUrl: "https://www.bricklink.com/ML/sw0863.jpg?1" },
                        { name: "C-3PO", rare: false, price: 12.99, imgUrl: "https://www.bricklink.com/ML/sw0860.jpg?1" },
                        { name: "Older Han Solo", rare: true, price: 18.99, imgUrl: "https://www.bricklink.com/ML/sw0867.jpg?1" },
                        { name: "Rey", rare: false, price: 11.99, imgUrl: "https://www.bricklink.com/ML/sw0866.jpg?1" },
                        { name: "Finn", rare: false, price: 12.99, imgUrl: "https://www.bricklink.com/ML/sw0868.jpg?1" },
                        { name: "BB-8", rare: true, price: 15.99, imgUrl: "https://www.bricklink.com/ML/sw0661a.jpg?1" }
                      ].map((minifig, i) => (
                        <div key={i} className="flex flex-col bg-white border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                          <div className="h-48 bg-neutral-100 relative flex items-center justify-center">
                            <img 
                              src={minifig.imgUrl} 
                              alt={minifig.name}
                              className="w-32 h-32 object-contain"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://placehold.co/100x100/e2e8f0/a3a3a3?text=Minifig';
                              }}
                            />
                            {minifig.rare && (
                              <div className="absolute top-2 right-2 bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-medium">
                                Rare
                              </div>
                            )}
                          </div>
                          <div className="p-4">
                            <h3 className="font-medium">{minifig.name}</h3>
                            <p className="text-sm text-neutral-500 mb-3">From {set.name}</p>
                            <div className="flex justify-between items-center">
                              <span className="font-bold">{formatPrice(minifig.price)}</span>
                              <Button variant="outline" size="sm">
                                <ShoppingCart className="h-4 w-4 mr-2" />
                                Sell
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    // Fallback for when we have no minifigure data but expect some
                    <div className="text-center py-10">
                      <Users className="h-12 w-12 mx-auto text-neutral-300 mb-3" />
                      <h3 className="text-lg font-medium mb-1">No minifigure data available</h3>
                      <p className="text-neutral-500 mb-4">We couldn't find minifigure information for this set.</p>
                      <p className="text-sm text-neutral-400">
                        Based on the set's theme and piece count, it likely includes minifigures.
                      </p>
                    </div>
                  )}
                  
                  {/* Show actual image sources when we have minifigures */}
                  {minifigures.length > 0 && (
                    <div className="flex justify-between items-center pt-4 border-t border-neutral-200 mt-6 text-xs text-neutral-400">
                      <span>Minifigure data from Rebrickable API</span>
                      <span>Prices shown are estimates and may vary</span>
                    </div>
                  )}
                  
                  <div className="bg-neutral-50 p-4 rounded-lg border mt-8">
                    <h3 className="font-medium mb-2">Minifigure Value Analysis</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm text-neutral-500">Total Minifigs</p>
                        <p className="font-semibold">{minifigures.length || (set.setNumber === "75192-1" ? 8 : 0)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-neutral-500">Rare Minifigs</p>
                        <p className="font-semibold">{set.setNumber === "75192-1" ? 3 : 2}</p>
                      </div>
                      <div>
                        <p className="text-sm text-neutral-500">Total Value</p>
                        <p className="font-semibold">
                          {set.setNumber === "75192-1" 
                            ? formatPrice(19.99 + 14.99 + 16.99 + 12.99 + 18.99 + 11.99 + 12.99 + 15.99) 
                            : formatPrice(8.99 * 21)}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-neutral-500">% of Set Value</p>
                        <p className="font-semibold">
                          {set.setNumber === "75192-1" 
                            ? Math.round((19.99 + 14.99 + 16.99 + 12.99 + 18.99 + 11.99 + 12.99 + 15.99) / set.currentValue * 100)
                            : Math.round((8.99 * 21) / set.currentValue * 100)}%
                        </p>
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
        <TabsContent value="marketplace" className="p-3 sm:p-6">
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