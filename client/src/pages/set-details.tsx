import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LegoSet, User, MarketListing, WatchlistItem, insertMarketListingSchema, MarketListingWithDetails, CollectionItemWithDetails } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatPrice, formatGrowthPercentage, createLegoImageFallbackChain } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { AreaChart, LineChart, BarChart, XAxis, YAxis, Area, Line, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, Bar } from 'recharts';
import MarketAnalytics from "@/components/sets/MarketAnalytics";
import { ValueTrendChart } from "@/components/sets/ValueTrendChart";
import { LegoLoadingAnimation } from "@/components/lego-loading-animation";
import { VerificationFlow } from "@/components/marketplace/verification-flow";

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
  BarChart2,
  DollarSign,
  Clock,
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  Users,
  Star,
  Download,
  MessageSquare,
  PenSquare,
  AlertCircle,
  Info,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { LegoImage } from "@/components/ui/lego-image";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { PurchaseDialog } from "@/components/marketplace/purchase-dialog";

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
  const isMobile = useIsMobile();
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
  
  // Add console log for debugging
  useEffect(() => {
    console.log("showListingDialog state changed:", showListingDialog);
  }, [showListingDialog]);
  
  // For purchase dialog
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);
  const [selectedListing, setSelectedListing] = useState<MarketListingWithDetails | null>(null);
  
  // Create a more strict version of the insertMarketListingSchema
  const listingFormSchema = insertMarketListingSchema.extend({
    price: z.coerce.number().min(1, "Price must be greater than $0"),
    condition: z.string().min(1, "Please select a condition"),
    description: z.string().min(10, "Description must be at least 10 characters").max(1000, "Description cannot exceed 1000 characters"),
  });
  
  // Form for the listing dialog
  type ListingFormValues = z.infer<typeof listingFormSchema>;
  
  // Fetch set data
  const { data: set, isLoading: isLoadingSet, error: setError } = useQuery<LegoSet>({
    queryKey: [`/api/sets/${setId}`],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/sets/${setId}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch set details: ${response.status}`);
        }
        return await response.json();
      } catch (error) {
        console.error("Error fetching set details:", error);
        throw error;
      }
    },
    enabled: !!setId,
    throwOnError: false,
    retry: 1,
  });
  
  // Fetch retail pricing data if available
  const { data: retailPricing, isLoading: isLoadingRetailPricing } = useQuery({
    queryKey: [`/api/retail-pricing/${set?.setNumber}`],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/retail-pricing/${set?.setNumber}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch retail pricing: ${response.status}`);
        }
        return await response.json();
      } catch (error) {
        console.error("Error fetching retail pricing:", error);
        return null;
      }
    },
    enabled: !!set?.setNumber,
    retry: 0, // Don't retry as the retail pricing API might be under development
  });
  
  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: {
      setId,
      userId: userId || 0,
      price: 0,
      condition: 'used_complete', // Set a default condition
      description: '',
      status: 'active'
    },
    mode: 'onChange' // Validate on change to catch issues early
  });
  
  // Update form values when set data is loaded
  useEffect(() => {
    if (set) {
      form.setValue('price', set.currentValue || 0);
    }
  }, [set, form]);
  
  // Create or update listing mutation
  const createListingMutation = useMutation({
    mutationFn: async (data: ListingFormValues) => {
      console.log("Creating listing with data:", data);
      
      // Check if this is an update or a new listing
      const existingListing = marketListings.find(
        listing => listing.userId === userId && listing.setId === setId
      );
      
      try {
        if (existingListing && existingListing.id) {
          // This is an update to an existing listing
          console.log("Updating existing listing:", existingListing.id);
          const res = await apiRequest(
            "PATCH",
            `/api/marketplace/${existingListing.id}`,
            data
          );
          const responseData = await res.json();
          return { updated: true, data: responseData };
        } else {
          // This is a new listing
          console.log("Creating new listing");
          const res = await apiRequest(
            "POST",
            "/api/marketplace",
            data
          );
          const responseData = await res.json();
          return { updated: false, data: responseData };
        }
      } catch (error) {
        console.error("Error in listing mutation:", error);
        throw error;
      }
    },
    throwOnError: true,
    onSuccess: (result) => {
      setShowListingDialog(false);
      form.reset();
      // Invalidate both the specific set's listings and all marketplace listings
      queryClient.invalidateQueries({ queryKey: [`/api/marketplace/set/${setId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace"] });
      
      // Show different toast messages for create vs update
      if (result.updated) {
        toast({
          title: "Listing updated",
          description: "Your listing has been updated on the marketplace",
        });
      } else {
        toast({
          title: "Listing created",
          description: "Your listing has been published to the marketplace",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Failed to save listing",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Fetch marketplace listings for this set
  const { data: marketListings = [] } = useQuery<MarketListing[]>({
    queryKey: [`/api/marketplace/set/${setId}`],
    enabled: !!setId,
  });
  
  // Fetch user's collection to check if they own this set
  const { data: userCollection = [] } = useQuery<CollectionItemWithDetails[]>({
    queryKey: [`/api/collections/${userId}`],
    enabled: !!userId,
  });
  
  // Check if the user owns this set
  const userOwnsSet = userCollection.some(item => item.setId === setId);
  
  // Check if the user has already listed this set for sale
  const userHasListing = marketListings.some(listing => 
    listing.userId === userId && listing.setId === setId
  );
  
  // Also check user's collection items for forSale status
  const userCollectionForSale = userCollection.some(item => 
    item.setId === setId && item.forSale === true
  );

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
      const res = await apiRequest(
        "POST",
        "/api/watchlist",
        { userId, setId }
      );
      return await res.json();
    },
    throwOnError: true,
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
      await apiRequest(
        "DELETE",
        `/api/watchlist/${userId}/${setId}`
      );
    },
    throwOnError: true,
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

  // No more simulated price points - using real data from Brick Economy API only
  const [noDataAvailable, setNoDataAvailable] = useState<boolean>(false);

  useEffect(() => {
    // If we have real price history data, great!
    if (priceHistory.length > 0) {
      setNoDataAvailable(false);
    } else if (set) {
      // If we don't have price history but we have a set, mark as no data available
      setNoDataAvailable(true);
    }
  }, [set, priceHistory]);
  
  // Fetch minifigures from Rebrickable API
  const { data: minifiguresData, isLoading: isLoadingMinifigures } = useQuery<{count: number, minifigures: any[]}>({
    queryKey: [`/api/minifigures/${set?.setNumber}`],
    enabled: !!set?.setNumber,
  });
  
  // Extract minifigures array from the response or use empty array as fallback
  const minifigures = minifiguresData?.minifigures || [];
  
  // Fetch parts data from Rebrickable API
  const { data: parts = [], isLoading: isLoadingParts } = useQuery<any[]>({
    queryKey: [`/api/parts/${set?.setNumber}`],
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
    if (watchlistStatus && watchlistStatus.inWatchlist !== undefined && isInWatchlist !== watchlistStatus.inWatchlist) {
      setIsInWatchlist(watchlistStatus.inWatchlist);
    }
  }, [watchlistStatus, isInWatchlist]);

  // Use real price history data only
  const allPricePoints = priceHistory;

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

  // Handle errors more gracefully
  if (setError) {
    return (
      <div className="container max-w-7xl mx-auto p-6">
        <div className="flex items-center mb-6">
          <Button variant="ghost" onClick={() => navigate("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Collection
          </Button>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <h1 className="text-2xl font-bold mb-4">Error Loading Set</h1>
          <p className="text-neutral-500 mb-6">
            There was a problem loading this LEGO set. Please try again.
          </p>
          <div className="text-sm text-red-500 mb-6">
            {setError instanceof Error ? setError.message : "Unknown error"}
          </div>
          <div className="flex gap-4 justify-center">
            <Button onClick={() => navigate("/")} variant="outline">
              Go to Collection
            </Button>
            <Button onClick={() => window.location.reload()}>
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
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
          <p className="text-neutral-500 mb-6">The LEGO set you're looking for doesn't exist or hasn't been added to our database yet.</p>
          <div className="flex gap-4 justify-center">
            <Button onClick={() => navigate("/")} variant="outline">
              Return to Collection
            </Button>
            <Button onClick={() => navigate("/search")}>
              Search Sets
            </Button>
          </div>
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
                <span className="text-lg sm:text-xl font-semibold">
                  {retailPricing && retailPricing.retailPrice 
                    ? formatPrice(retailPricing.retailPrice) 
                    : formatPrice(set.retailPrice)}
                </span>
                {retailPricing && retailPricing.isDiscounted && (
                  <span className="text-xs text-green-600">
                    {retailPricing.discountPercent}% off
                  </span>
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm text-neutral-500">Current Value</span>
                <span className="text-lg sm:text-xl font-semibold">
                  {retailPricing && retailPricing.currentValue 
                    ? formatPrice(retailPricing.currentValue) 
                    : formatPrice(set.currentValue)}
                </span>
                <span className={`text-xs sm:text-sm ${
                  (retailPricing?.currentValue || set.currentValue) > (retailPricing?.retailPrice || set.retailPrice) 
                    ? 'text-green-600' 
                    : 'text-red-600'}`}>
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
              {/* Check if the set is in the user's collection */}
              {user && userId && userOwnsSet ? (
                // Show either Manage Listing or List For Sale button based on whether the set is already listed
                <div className="flex items-center space-x-2 flex-1">
                  {userHasListing || userCollectionForSale ? (
                    // User already has a listing for this set
                    <Button 
                      className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-medium border-0" 
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        
                        // Find user listing in marketplace
                        const userListing = marketListings.find(listing => 
                          listing.userId === userId && listing.setId === setId
                        );
                        
                        // If we found a listing in the marketplace by this user
                        if (userListing) {
                          // Show listing details in toast
                          toast({
                            title: "Manage Your Listing",
                            description: `Your set is listed for ${formatPrice(userListing.price)}`,
                          });
                          // Pre-fill the form with existing data
                          form.setValue('price', userListing.price);
                          form.setValue('condition', userListing.condition);
                          
                          // Use an empty string for description if it doesn't exist
                          // The MarketListing type might not have description in some interfaces
                          form.setValue('description', '');
                        } else {
                          // Find the collection item that's marked for sale
                          const collectionItem = userCollection.find(item => 
                            item.setId === setId && item.forSale === true
                          );
                          
                          // If we found a collection item marked for sale
                          if (collectionItem) {
                            toast({
                              title: "Create Your Listing",
                              description: "This item is marked for sale but not yet listed",
                            });
                            // Pre-fill with collection data
                            form.setValue('price', collectionItem.askingPrice || set.currentValue);
                            form.setValue('condition', collectionItem.condition);
                            form.setValue('description', '');
                          }
                        }
                        
                        // Show the listing dialog
                        setShowListingDialog(true);
                      }}
                    >
                      <Layers className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                      Manage Listing
                    </Button>
                  ) : (
                    // User owns the set but hasn't listed it yet
                    <VerificationFlow
                      onVerified={() => {
                        toast({
                          title: "Create Listing",
                          description: "Opening the listing dialog...",
                        });
                        setShowListingDialog(true);
                      }}
                    >
                      <Button 
                        className="flex-1" 
                        variant="default" 
                        size="sm"
                      >
                        <ShoppingCart className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                        List For Sale
                      </Button>
                    </VerificationFlow>
                  )}
                  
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
              ) : (
                // Show Buy Now / Place Bid buttons when viewing from Marketplace
                // This allows people to buy multiple of the same set if they want
                marketListings && marketListings.length > 0 ? (
                  <div className="flex-1 space-y-2">
                    {/* Get the best price from available marketplace listings */}
                    {marketListings.length > 0 && (
                      <div className="mb-4">
                        <p className="text-sm text-neutral-500">Available from:</p>
                        <p className="text-xl font-semibold text-primary">
                          {formatPrice(marketListings[0].price)}
                        </p>
                        
                        {/* Seller information */}
                        <div className="mt-2 pt-2 border-t border-gray-100">
                          <div className="flex items-center space-x-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={(marketListings[0] as any).seller?.avatarUrl} />
                              <AvatarFallback className="bg-primary/10 text-primary font-medium text-xs">
                                {(marketListings[0] as any).seller?.name?.[0]?.toUpperCase() || 'S'}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="flex items-center">
                                <Button 
                                  variant="link" 
                                  className="text-sm font-medium p-0 h-auto hover:no-underline"
                                  onClick={() => navigate(`/seller/${(marketListings[0] as any).seller?.id}`)}
                                >
                                  {(marketListings[0] as any).seller?.name || 'BrickTrax Seller'}
                                </Button>
                                {(marketListings[0] as any).seller?.isSeller && (
                                  <Badge variant="outline" className="ml-2 text-xs bg-blue-50 border-blue-200 text-blue-600">Verified</Badge>
                                )}
                              </div>
                              <div className="flex items-center mt-0.5">
                                {/* Seller rating - 5 star system */}
                                <div className="flex items-center">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <Star 
                                      key={star}
                                      className={`h-3 w-3 ${
                                        star <= 4.5 ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
                                      }`}
                                    />
                                  ))}
                                  <span className="ml-1 text-xs text-neutral-500">
                                    4.5 (24 reviews)
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                          <Button 
                            variant="link" 
                            className="text-xs px-0 h-6 mt-1 text-primary" 
                            onClick={() => navigate(`/seller/${(marketListings[0] as any).seller?.id}`)}
                          >
                            View seller profile
                          </Button>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center space-x-2">
                      <Button 
                        className="flex-1" 
                        variant="default" 
                        size="sm"
                        onClick={() => {
                          if (!user) {
                            // Redirect to auth page if user is not logged in
                            toast({
                              title: "Authentication required",
                              description: "Please log in to purchase this item",
                            });
                            navigate("/auth");
                            return;
                          }
                          // Get the best priced listing
                          const bestListing = marketListings.length > 0 ? marketListings[0] : null;
                          if (bestListing) {
                            setSelectedListing(bestListing as any);
                            setShowPurchaseDialog(true);
                            toast({
                              title: "Processing Purchase",
                              description: "Opening purchase form...",
                            });
                          } else {
                            toast({
                              title: "No listings available",
                              description: "This item is currently out of stock",
                              variant: "destructive"
                            });
                          }
                        }}
                      >
                        <ShoppingCart className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                        <span className="text-xs sm:text-sm">{isMobile ? "Buy" : "Buy Now"}</span>
                      </Button>
                      <Button 
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white font-medium border-0" 
                        size="sm"
                        onClick={() => {
                          toast({
                            title: "Bidding Coming Soon",
                            description: "This feature will be available soon!",
                          });
                        }}
                      >
                        <Tag className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                        <span className="text-xs sm:text-sm">{isMobile ? "Bid" : "Place Bid"}</span>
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
                    <Button 
                      variant="ghost" 
                      className="w-full text-primary text-sm" 
                      size="sm"
                      onClick={() => {
                        if (!user) {
                          toast({
                            title: "Authentication required",
                            description: "Please log in to contact the seller",
                          });
                          navigate("/auth");
                          return;
                        }
                        
                        const bestListing = marketListings.length > 0 ? marketListings[0] : null;
                        if (bestListing) {
                          navigate(`/messaging?new=1&setId=${setId}&sellerId=${(bestListing as any).seller?.id}`);
                        }
                      }}
                    >
                      <MessageSquare className="mr-1 h-3 w-3" />
                      Contact Seller
                    </Button>
                  </div>
                ) : (
                  // Show no listings available but with an Add Listing option
                  <div className="flex items-center space-x-2 flex-1">
                    {/* Check if user owns this set in their collection */}
                    {userCollection.some(item => item.setId === setId) ? (
                      <VerificationFlow
                        onVerified={() => {
                          toast({
                            title: "Create Listing",
                            description: "Opening the listing dialog...",
                          });
                          setShowListingDialog(true);
                        }}
                      >
                        <Button 
                          className="flex-1" 
                          variant="outline" 
                          size="sm"
                        >
                          <ShoppingCart className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                          List This Set For Sale
                        </Button>
                      </VerificationFlow>
                    ) : (
                      <Button 
                        className="flex-1" 
                        variant="outline" 
                        size="sm"
                        disabled
                      >
                        No Listings Available
                      </Button>
                    )}
                    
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
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs for set details and market data */}
      <div className="bg-white rounded-lg shadow-sm mt-4 sm:mt-6">
        <Tabs defaultValue="details" className="w-full">
          <TabsList className="grid w-full grid-cols-3 lg:grid-cols-4 p-0 h-auto border-b rounded-none">
            <TabsTrigger value="details" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
              Details
            </TabsTrigger>
            <TabsTrigger value="parts" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
              Parts
            </TabsTrigger>
            {hasMinifigures && (
              <TabsTrigger value="minifigures" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
                Minifigures
              </TabsTrigger>
            )}
            <TabsTrigger value="market-data" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
              Market Analytics
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="details" className="p-4 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-lg font-semibold mb-4">Set Information</h3>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="font-medium text-neutral-500">Set Number</dt>
                  <dd>{set.setNumber}</dd>
                  
                  <dt className="font-medium text-neutral-500">Release Year</dt>
                  <dd>{set.releaseYear}</dd>
                  
                  <dt className="font-medium text-neutral-500">Theme</dt>
                  <dd>{set.theme}</dd>
                  
                  <dt className="font-medium text-neutral-500">Pieces</dt>
                  <dd>{set.pieceCount}</dd>
                  
                  <dt className="font-medium text-neutral-500">Status</dt>
                  <dd>{set.isRetired ? "Retired" : "Active"}</dd>
                </dl>
              </div>
              
              <div>
                <h3 className="text-lg font-semibold mb-4">Investment Information</h3>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="font-medium text-neutral-500">Original Retail</dt>
                  <dd>{formatPrice(set.retailPrice || 0)}</dd>
                  
                  <dt className="font-medium text-neutral-500">Current Value</dt>
                  <dd className="font-semibold">{formatPrice(set.currentValue)}</dd>
                  
                  <dt className="font-medium text-neutral-500">Growth (1yr)</dt>
                  <dd className={set.currentValue > (set.retailPrice || 0) ? "text-green-600" : "text-red-600"}>
                    {formatGrowthPercentage(calculateGrowth())}
                  </dd>
                  
                  <dt className="font-medium text-neutral-500">Investment Rating</dt>
                  <dd className="flex items-center">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star 
                        key={star}
                        className={`h-4 w-4 ${
                          star <= 4 ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
                        }`}
                      />
                    ))}
                  </dd>
                </dl>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="parts" className="p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap gap-2">
              <Button 
                variant={activePartsFilter === 'all' ? "default" : "outline"} 
                size="sm"
                onClick={() => setActivePartsFilter('all')}
              >
                All Parts
              </Button>
              <Button 
                variant={activePartsFilter === 'rare' ? "default" : "outline"} 
                size="sm"
                onClick={() => setActivePartsFilter('rare')}
              >
                Rare Parts
              </Button>
              <Button 
                variant={activePartsFilter === 'common' ? "default" : "outline"} 
                size="sm"
                onClick={() => setActivePartsFilter('common')}
              >
                Common Parts
              </Button>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 mt-4">
              {isLoadingParts ? (
                // Loading skeleton
                [...Array(12)].map((_, i) => (
                  <div key={i} className="border rounded p-2 flex flex-col items-center">
                    <Skeleton className="w-16 h-16 rounded mb-2" />
                    <Skeleton className="w-16 h-4 mb-1" />
                    <Skeleton className="w-8 h-3" />
                  </div>
                ))
              ) : parts.length === 0 ? (
                // No parts data available
                <div className="col-span-full text-center py-8">
                  <div className="text-neutral-400 mb-2">
                    <Package className="h-12 w-12 mx-auto mb-2 opacity-30" />
                    <p>No parts data available for this set</p>
                  </div>
                  <p className="text-sm text-neutral-500">
                    We're working on expanding our parts database.
                  </p>
                </div>
              ) : (
                // Filter parts according to the selected filter
                parts
                  .filter(part => {
                    if (activePartsFilter === 'all') return true;
                    if (activePartsFilter === 'rare') return part.rarity === 'Rare';
                    if (activePartsFilter === 'common') return part.rarity === 'Common';
                    return true;
                  })
                  .map((part, i) => (
                    <div key={part.id || i} className="border rounded p-2 flex flex-col items-center">
                      <div className="w-16 h-16 bg-neutral-50 rounded flex items-center justify-center mb-2 overflow-hidden">
                        {part.imageUrl ? (
                          <img 
                            src={part.imageUrl} 
                            alt={part.name} 
                            className="max-w-full max-h-full object-contain"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.onerror = null;
                              target.src = `https://placehold.co/300x300/f8fafc/94a3b8?text=${part.partNumber}`;
                            }}
                          />
                        ) : (
                          <Package className="w-8 h-8 text-neutral-300" />
                        )}
                      </div>
                      <div className="text-xs text-center font-medium truncate w-full" title={part.name}>
                        {part.name || `Part #${part.partNumber}`}
                      </div>
                      <div className="text-xs text-neutral-500">
                        x{part.quantity} 
                        {part.colorName && <span className="ml-1">({part.colorName})</span>}
                      </div>
                      {part.rarity && part.rarity !== 'Common' && (
                        <Badge variant="outline" className={`mt-1 text-[10px] py-0 h-4 ${
                          part.rarity === 'Rare' ? 'bg-orange-50 text-orange-600 border-orange-200' :
                          'bg-blue-50 text-blue-600 border-blue-200'
                        }`}>
                          {part.rarity}
                        </Badge>
                      )}
                    </div>
                  ))
              )}
            </div>
          </TabsContent>
          
          {hasMinifigures && (
            <TabsContent value="minifigures" className="p-4 sm:p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {minifigures?.length > 0 ? (
                  minifigures.map((minifig: any, index: number) => (
                    <div key={minifig.id || index} className="border rounded-lg p-3 flex flex-col items-center">
                      <div className="w-24 h-24 bg-neutral-50 rounded-md flex items-center justify-center mb-2">
                        <img 
                          src={minifig.imageUrl || minifig.set_img_url || 'https://placehold.co/200x200?text=Minifigure'} 
                          alt={minifig.name}
                          className="max-w-[90%] max-h-[90%] object-contain"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.onerror = null;
                            target.src = 'https://placehold.co/200x200?text=Minifigure';
                          }}
                        />
                      </div>
                      <h4 className="text-sm font-medium text-center">{minifig.name}</h4>
                      <p className="text-xs text-neutral-500 mt-1">
                        Parts: {minifig.numParts || minifig.num_parts || 0}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full flex flex-col items-center justify-center p-8">
                    <p className="text-neutral-500">No minifigures data available</p>
                  </div>
                )}
              </div>
            </TabsContent>
          )}
          
          <TabsContent value="market-data" className="p-4 sm:p-6">
            <div className="bg-blue-50 border border-blue-200 rounded-md p-4 mb-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <Info className="h-5 w-5 text-blue-600" />
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-blue-800">About Market Data</h3>
                  <div className="mt-2 text-sm text-blue-700">
                    <p>
                      Bricktrax uses a hybrid data system to ensure you always have market insights, even when APIs are unavailable:
                    </p>
                    <ul className="list-disc pl-5 mt-1 space-y-1">
                      <li className="text-xs"><span className="font-semibold text-green-700">Live Data:</span> Real-time information from eBay and other marketplaces.</li>
                      <li className="text-xs"><span className="font-semibold text-blue-700">Cached Data:</span> Recent real marketplace data stored in our database.</li>
                      <li className="text-xs"><span className="font-semibold text-yellow-700">Generated Data:</span> Market simulations based on historical trends (fallback only).</li>
                    </ul>
                    <p className="text-xs mt-2">Look for the data source indicators throughout the charts and tables to understand where each piece of information comes from.</p>
                  </div>
                </div>
              </div>
            </div>
            {/* New Interactive Value Trend Visualization */}
            {set && (
              <div className="mb-6">
                <ValueTrendChart 
                  priceHistory={priceHistory} 
                  currentValue={set.currentValue}
                  retailPrice={set.retailPrice}
                  setNumber={set.setNumber}
                />
              </div>
            )}
            
            {/* Existing Market Analytics Component */}
            {set && <MarketAnalytics setNumber={set.setNumber} setData={set} />}
          </TabsContent>
        </Tabs>
      </div>
      
      {/* Listing Dialog */}
      <Dialog open={showListingDialog} onOpenChange={setShowListingDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{(userHasListing || userCollectionForSale) ? `Manage Listing: ${set.name}` : `List ${set.name} for Sale`}</DialogTitle>
            <DialogDescription>
              {(userHasListing || userCollectionForSale) 
                ? "Update or remove your listing from the marketplace."
                : "Create a listing for this LEGO set on the marketplace."}
            </DialogDescription>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => {
              console.log('Form data submitted:', data);
              
              // Check for errors before submitting
              if (Object.keys(form.formState.errors).length > 0) {
                console.error('Form validation errors:', form.formState.errors);
                
                // Show errors in toast for better user feedback
                toast({
                  title: "Validation Errors",
                  description: "Please fix the highlighted errors before submitting.",
                  variant: "destructive"
                });
                return;
              }
              
              // Make sure required fields are present
              if (!data.setId || !data.userId || !data.price) {
                console.error('Missing required fields:', { setId: data.setId, userId: data.userId, price: data.price });
                toast({
                  title: "Missing Information",
                  description: "Some required information is missing. Please try again.",
                  variant: "destructive"
                });
                return;
              }
              
              // Make sure price is a valid number
              if (isNaN(data.price) || data.price <= 0) {
                console.error('Invalid price:', data.price);
                toast({
                  title: "Invalid Price",
                  description: "Please enter a valid price greater than $0.",
                  variant: "destructive"
                });
                return;
              }
              
              // Submit the form data to the mutation
              try {
                createListingMutation.mutate(data);
              } catch (error) {
                console.error('Error submitting listing:', error);
                toast({
                  title: "Submission Error",
                  description: "There was an error creating your listing. Please try again.",
                  variant: "destructive"
                });
              }
            })} className="space-y-4">
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price ($)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        min="0.01" 
                        step="0.01" 
                        placeholder="0.00" 
                        {...field} 
                      />
                    </FormControl>
                    <FormDescription>
                      Suggested price: {formatPrice(set.currentValue)}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="condition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Condition</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select condition" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="new">New (Sealed)</SelectItem>
                        <SelectItem value="new_opened">New (Opened Box)</SelectItem>
                        <SelectItem value="used_complete">Used (Complete)</SelectItem>
                        <SelectItem value="used_incomplete">Used (Incomplete)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe your LEGO set, including any special features or damage" 
                        className="resize-none" 
                        {...field} 
                      />
                    </FormControl>
                    <FormDescription>
                      <div className="mt-2">
                        <p className="text-xs font-medium mb-2 flex items-center gap-1.5">
                          <span className="text-primary">
                            <PenSquare className="h-3.5 w-3.5" />
                          </span>
                          Quick description templates:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                            onClick={() => field.onChange((field.value ? field.value + " " : "") + "Brand new, sealed box. Never opened.")}
                          >
                            Sealed
                          </Button>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                            onClick={() => field.onChange((field.value ? field.value + " " : "") + "Complete set with original box and instructions. All pieces included.")}
                          >
                            Complete
                          </Button>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                            onClick={() => field.onChange((field.value ? field.value + " " : "") + "Box has some shelf wear. All pieces included.")}
                          >
                            Box Wear
                          </Button>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                            onClick={() => field.onChange((field.value ? field.value + " " : "") + "Built once and displayed. Disassembled for sale.")}
                          >
                            Displayed
                          </Button>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                            onClick={() => field.onChange((field.value ? field.value + " " : "") + "No box. Set is complete with instructions.")}
                          >
                            No Box
                          </Button>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                            onClick={() => field.onChange((field.value ? field.value + " " : "") + "Missing some pieces (listed in description). Instructions included.")}
                          >
                            Missing Pieces
                          </Button>
                        </div>
                      </div>
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter className={(userHasListing || userCollectionForSale) ? "flex flex-col space-y-2 sm:flex-row sm:justify-between sm:space-y-0" : "sm:justify-between"}>
                {(userHasListing || userCollectionForSale) && (
                  <Button 
                    type="button" 
                    variant="destructive"
                    className="w-full sm:w-auto order-1 sm:order-none"
                    onClick={() => {
                      // Find user's listing to get its ID
                      const userListing = marketListings.find(listing => 
                        listing.userId === userId && listing.setId === setId
                      );
                      if (userListing && userListing.id) {
                        // Call API to delete the listing
                        apiRequest(
                          "DELETE", 
                          `/api/marketplace/${userListing.id}`
                        )
                          .then(() => {
                            queryClient.invalidateQueries({ queryKey: [`/api/marketplace/set/${setId}`] });
                            queryClient.invalidateQueries({ queryKey: ["/api/marketplace"] });
                            setShowListingDialog(false);
                            toast({
                              title: "Listing removed",
                              description: "Your listing has been removed from the marketplace",
                            });
                          })
                          .catch((error) => {
                            toast({
                              title: "Failed to remove listing",
                              description: error.message,
                              variant: "destructive",
                            });
                          });
                      }
                    }}
                  >
                    Remove Listing
                  </Button>
                )}
                <div className={`flex space-x-2 ${(userHasListing || userCollectionForSale) ? "w-full sm:w-auto justify-between" : ""}`}>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setShowListingDialog(false)}
                    disabled={createListingMutation.isPending}
                    className={(userHasListing || userCollectionForSale) ? "flex-1 sm:flex-none" : ""}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit"
                    disabled={createListingMutation.isPending}
                    className={(userHasListing || userCollectionForSale) ? "flex-1 sm:flex-none" : ""}
                  >
                    {createListingMutation.isPending ? (
                      <>
                        <span className="animate-spin mr-2">⏳</span>
                        {(userHasListing || userCollectionForSale) ? "Updating..." : "Creating..."}
                      </>
                    ) : ((userHasListing || userCollectionForSale) ? "Update Listing" : "Create Listing")}
                  </Button>
                </div>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Purchase Dialog */}
      {selectedListing && (
        <PurchaseDialog
          open={showPurchaseDialog}
          onOpenChange={setShowPurchaseDialog}
          listing={selectedListing}
          onSuccess={() => {
            // Refresh marketplace listings and collections data
            queryClient.invalidateQueries({ queryKey: ["/api/marketplace"] });
            queryClient.invalidateQueries({ queryKey: [`/api/marketplace/set/${setId}`] });
            queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
            
            // Show success toast
            toast({
              title: "Purchase completed",
              description: "The set has been added to your collection",
            });
          }}
        />
      )}
    </div>
  );
}

function SetDetailsLoading() {
  return (
    <div className="w-full sm:container max-w-7xl mx-auto p-6">
      <div className="flex items-center mb-6">
        <Button variant="ghost" disabled>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Collection
        </Button>
      </div>
      
      <div className="bg-white rounded-lg shadow-sm mb-6 py-12">
        <div className="flex flex-col items-center justify-center">
          <LegoLoadingAnimation 
            size="lg"
            text="Assembling set details..."
          />
          <p className="text-neutral-500 mt-8 text-center max-w-md">
            Loading LEGO set information, pricing data, and marketplace listings.
          </p>
        </div>
      </div>
      
      <div className="bg-white rounded-lg shadow-sm">
        <div className="border-b px-6 py-3 flex space-x-6">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
        </div>
        <div className="p-6">
          <div className="flex items-center justify-center py-12">
            {/* Replaced loading animation with skeletons to avoid duplicate animations */}
            <div className="grid grid-cols-3 gap-4 w-full max-w-2xl">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="border rounded p-2 flex flex-col items-center">
                  <Skeleton className="w-16 h-16 rounded mb-2" />
                  <Skeleton className="w-16 h-4 mb-1" />
                  <Skeleton className="w-10 h-3" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}