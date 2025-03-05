import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LegoSet, User, MarketListing, WatchlistItem, insertMarketListingSchema, MarketListingWithDetails, CollectionItemWithDetails } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { formatPrice, formatGrowthPercentage, createLegoImageFallbackChain } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { AreaChart, LineChart, BarChart, XAxis, YAxis, Area, Line, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, Bar } from 'recharts';
import EbayMarketData from "@/components/sets/eBayMarketData";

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
  const { data: set, isLoading: isLoadingSet } = useQuery<LegoSet>({
    queryKey: [`/api/sets/${setId}`],
    enabled: !!setId,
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
      // Check if this is an update or a new listing
      const existingListing = marketListings.find(
        listing => listing.userId === userId && listing.setId === setId
      );
      
      if (existingListing && existingListing.id) {
        // This is an update to an existing listing
        const res = await apiRequest({
          method: "PATCH",
          url: `/api/marketplace/${existingListing.id}`,
          data
        });
        return { updated: true, data: await res.json() };
      } else {
        // This is a new listing
        const res = await apiRequest({
          method: "POST",
          url: "/api/marketplace",
          data
        });
        return { updated: false, data: await res.json() };
      }
    },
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
      const res = await apiRequest({
        method: "POST",
        url: "/api/watchlist",
        data: { userId, setId }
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
      await apiRequest({
        method: "DELETE",
        url: `/api/watchlist/${userId}/${setId}`
      });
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
    if (watchlistStatus && watchlistStatus.inWatchlist !== undefined && isInWatchlist !== watchlistStatus.inWatchlist) {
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
              {/* Check if the set is in the user's collection */}
              {user && userId && userOwnsSet ? (
                // Show either Manage Listing or List For Sale button based on whether the set is already listed
                <div className="flex items-center space-x-2 flex-1">
                  {userHasListing || userCollectionForSale ? (
                    // User already has a listing for this set
                    <Button 
                      className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-medium border-0" 
                      size="sm"
                      onClick={() => {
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
                    <Button 
                      className="flex-1" 
                      variant="default" 
                      size="sm"
                      onClick={() => {
                        toast({
                          title: "Create Listing",
                          description: "Opening the listing dialog...",
                        });
                        setShowListingDialog(true);
                      }}
                    >
                      <ShoppingCart className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                      List For Sale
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
                      <Button 
                        className="flex-1" 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setShowListingDialog(true);
                          toast({
                            title: "Create Listing",
                            description: "Opening the listing dialog...",
                          });
                        }}
                      >
                        <ShoppingCart className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                        List This Set For Sale
                      </Button>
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
          <TabsList className="grid w-full grid-cols-4 lg:grid-cols-5 p-0 h-auto border-b rounded-none">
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
              Market Data
            </TabsTrigger>
            <TabsTrigger value="ebay-data" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
              eBay Data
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
              {/* Placeholder for parts display */}
              {[...Array(12)].map((_, i) => (
                <div key={i} className="border rounded p-2 flex flex-col items-center">
                  <div className="w-16 h-16 bg-neutral-100 rounded flex items-center justify-center mb-2">
                    <div className="w-12 h-12 bg-neutral-200 rounded"></div>
                  </div>
                  <div className="text-xs text-center font-medium truncate w-full">Part #{i+1}</div>
                  <div className="text-xs text-neutral-500">x{Math.floor(Math.random() * 6) + 1}</div>
                </div>
              ))}
            </div>
          </TabsContent>
          
          {hasMinifigures && (
            <TabsContent value="minifigures" className="p-4 sm:p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {minifigures?.length > 0 ? (
                  minifigures.map((minifig: any, index: number) => (
                    <div key={index} className="border rounded-lg p-3 flex flex-col items-center">
                      <div className="w-24 h-24 bg-neutral-50 rounded-md flex items-center justify-center mb-2">
                        <img 
                          src={minifig.set_img_url || 'https://placehold.co/200x200?text=Minifigure'} 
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
                      <p className="text-xs text-neutral-500 mt-1">Parts: {minifig.num_parts}</p>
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
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <h3 className="text-lg font-semibold mb-4">Price History</h3>
                <div className="h-80 bg-white">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={allPricePoints} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis 
                        dataKey="date" 
                        tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })}
                      />
                      <YAxis
                        tickFormatter={(value) => `$${value}`}
                      />
                      <CartesianGrid strokeDasharray="3 3" />
                      <RechartsTooltip 
                        formatter={(value) => [`$${value}`, 'Price']}
                        labelFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="price" 
                        stroke="#0ea5e9" 
                        fillOpacity={1} 
                        fill="url(#colorPrice)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-end space-x-2 mt-2">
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
              </div>
              
              <div>
                <h3 className="text-lg font-semibold mb-4">Market Insights</h3>
                <div className="space-y-4">
                  <div className="bg-neutral-50 p-4 rounded-lg">
                    <h4 className="text-sm font-medium text-neutral-700 mb-2 flex items-center">
                      <TrendingUp className="h-4 w-4 mr-1" /> Market Trend
                    </h4>
                    <p className="text-sm text-neutral-600">
                      This set is <span className="font-medium text-green-600">trending upward</span> with a {formatGrowthPercentage(calculateGrowth())} increase over the past year.
                    </p>
                  </div>
                  
                  <div className="bg-neutral-50 p-4 rounded-lg">
                    <h4 className="text-sm font-medium text-neutral-700 mb-2 flex items-center">
                      <BarChart2 className="h-4 w-4 mr-1" /> Value Projection
                    </h4>
                    <p className="text-sm text-neutral-600">
                      Based on current trends, this set could be worth approximately <span className="font-medium">{formatPrice(set.currentValue * 1.15)}</span> in the next 12 months.
                    </p>
                  </div>
                  
                  <div className="bg-neutral-50 p-4 rounded-lg">
                    <h4 className="text-sm font-medium text-neutral-700 mb-2 flex items-center">
                      <DollarSign className="h-4 w-4 mr-1" /> Price Range
                    </h4>
                    <p className="text-sm text-neutral-600">
                      Most recent sales range from <span className="font-medium">{formatPrice(set.currentValue * 0.85)}</span> to <span className="font-medium">{formatPrice(set.currentValue * 1.1)}</span> depending on condition.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="ebay-data" className="p-4 sm:p-6">
            <EbayMarketData setNumber={set.setNumber} />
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
                return;
              }
              createListingMutation.mutate(data);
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
                        apiRequest({
                          method: "DELETE",
                          url: `/api/marketplace/${userListing.id}`
                        })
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

      <div className="bg-white rounded-lg shadow-sm mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
          <div className="flex items-center justify-center p-6">
            <Skeleton className="w-full h-80 rounded-lg" />
          </div>

          <div className="flex flex-col">
            <Skeleton className="h-8 w-3/4 mb-4" />

            <div className="flex flex-wrap items-center gap-2 mb-3">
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