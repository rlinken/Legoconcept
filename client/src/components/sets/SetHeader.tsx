import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LegoSet, MarketListingWithDetails } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatPrice, formatGrowthPercentage } from "@/lib/utils";
import { 
  Heart, ShoppingCart, Tag, Layers
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { VerificationFlow } from "@/components/marketplace/verification-flow";

interface SetHeaderProps {
  set: LegoSet;
  retailPricing: any;
  marketData: any;
  marketListings: MarketListingWithDetails[];
  userOwnsSet: boolean;
  userHasListing: boolean;
  userCollectionForSale: boolean;
  onOpenListingDialog: () => void;
  onOpenPurchaseDialog: (listing: MarketListingWithDetails) => void;
}

export function SetHeader({
  set,
  retailPricing,
  marketData,
  marketListings,
  userOwnsSet,
  userHasListing,
  userCollectionForSale,
  onOpenListingDialog,
  onOpenPurchaseDialog
}: SetHeaderProps) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const userId = user?.id;
  const isMobile = useIsMobile();
  
  // Track watchlist status locally to prevent re-render loops
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  
  // Check if set is in watchlist
  const { data: watchlistStatus } = useQuery<{ inWatchlist: boolean }>({
    queryKey: [`/api/watchlist/${userId}/${set.id}`],
    enabled: !!set.id && !!userId,
    retry: false,
    throwOnError: false,
    initialData: { inWatchlist: false }
  });
  
  // Add to watchlist mutation
  const addToWatchlistMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest(
        "POST",
        "/api/watchlist",
        { userId, setId: set.id }
      );
      return await res.json();
    },
    throwOnError: true,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}/${set.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}`] });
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
        `/api/watchlist/${userId}/${set.id}`
      );
    },
    throwOnError: true,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}/${set.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}`] });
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
  
  // Update watchlist status when data changes
  if (watchlistStatus && watchlistStatus.inWatchlist !== isInWatchlist) {
    setIsInWatchlist(watchlistStatus.inWatchlist);
  }
  
  // Get current value and growth data from market data if available
  const currentValue = marketData?.priceGuide?.newAvg || set.currentValue;
  const growthPercent = marketData?.marketMetrics?.priceTrend 
    ? (marketData.marketMetrics.priceTrend.includes('Upward') ? 5.2 : -5.2)  // Example value based on trend
    : ((currentValue - (set.retailPrice || 0)) / (set.retailPrice || 1) * 100);

  return (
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
                target.onerror = null;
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
                {formatPrice(currentValue)}
              </span>
              <span className={`text-xs sm:text-sm ${growthPercent > 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatGrowthPercentage(growthPercent)}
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
                    onClick={onOpenListingDialog}
                  >
                    <Layers className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                    Manage Listing
                  </Button>
                ) : (
                  // User owns the set but hasn't listed it yet
                  <VerificationFlow
                    onVerified={onOpenListingDialog}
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
                          </div>
                        </div>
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
                          toast({
                            title: "Authentication required",
                            description: "Please log in to purchase this item",
                          });
                          navigate("/auth");
                          return;
                        }
                        
                        const bestListing = marketListings.length > 0 ? marketListings[0] : null;
                        if (bestListing) {
                          onOpenPurchaseDialog(bestListing);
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
                </div>
              ) : (
                // Show no listings available but with an Add Listing option
                <div className="flex items-center space-x-2 flex-1">
                  <Button 
                    className="flex-1" 
                    variant="outline" 
                    size="sm"
                    disabled
                  >
                    No Listings Available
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
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}