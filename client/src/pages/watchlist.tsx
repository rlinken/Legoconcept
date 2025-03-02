import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, ChevronRight, X, TrendingUp, AlertTriangle } from "lucide-react";
import { formatPrice, formatGrowthPercentage } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { WatchlistItemWithDetails } from "@shared/schema";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

export default function Watchlist() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const userId = user?.id;
  
  // Get user's watchlist
  const { data: watchlistItems, isLoading } = useQuery<WatchlistItemWithDetails[]>({
    queryKey: userId ? [`/api/watchlist/${userId}`] : ['watchlist', 'empty'],
    enabled: !!userId, // Only run query if userId exists
  });

  // Mutation to remove item from watchlist
  const removeFromWatchlist = async (userId: number, setId: number) => {
    if (!userId) return; // Make sure userId is defined
    await apiRequest("DELETE", `/api/watchlist/${userId}/${setId}`);
    // Invalidate the watchlist query to refresh the data
    queryClient.invalidateQueries({ queryKey: [`/api/watchlist/${userId}`] });
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Watchlist</h1>
          <p className="text-neutral-500">Track price changes and market trends for your favorite sets</p>
        </div>
        <Button variant="ghost" onClick={() => navigate("/marketplace")}>
          Add More Sets <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      </div>

      {isLoading ? (
        // Loading skeleton
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <div className="h-40 bg-neutral-100">
                <Skeleton className="h-full w-full" />
              </div>
              <CardHeader className="pb-2">
                <Skeleton className="h-5 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-full mb-2" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : watchlistItems?.length === 0 ? (
        // Empty state
        <Card className="bg-neutral-50 border-dashed">
          <CardContent className="pt-6 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
              <Heart className="h-6 w-6 text-neutral-400" />
            </div>
            <h3 className="text-lg font-medium mb-2">Your watchlist is empty</h3>
            <p className="text-neutral-500 mb-6 max-w-md mx-auto">
              Add sets to your watchlist to track prices and get notifications about market changes.
            </p>
            <Button onClick={() => navigate("/marketplace")}>
              Browse Marketplace
            </Button>
          </CardContent>
        </Card>
      ) : (
        // Watchlist grid
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {watchlistItems?.map((item) => (
            <Card key={item.id} className="overflow-hidden group">
              <div className="relative h-40 bg-neutral-100 flex items-center justify-center p-4 overflow-hidden">
                {/* Set image */}
                {item.legoSet.imageUrl && (
                  <img
                    src={item.legoSet.imageUrl}
                    alt={item.legoSet.name}
                    className="max-h-full max-w-full object-contain"
                    onError={(e) => {
                      // Fallback image if the main one fails to load
                      const target = e.target as HTMLImageElement;
                      target.src = `https://img.bricklink.com/ItemImage/SN/0/${item.legoSet.setNumber.split('-')[0]}.png`;
                      target.onerror = () => {
                        target.src = 'https://placehold.co/200x200/f1f5f9/94a3b8?text=No+Image';
                        target.onerror = null; // Prevent infinite loop
                      };
                    }}
                  />
                )}
                
                {/* Remove button (appears on hover) */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 hover:bg-white"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (userId) removeFromWatchlist(userId, item.setId);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
                
                {/* Status badges */}
                <div className="absolute bottom-2 left-2 flex gap-1">
                  {item.legoSet.isRetired && (
                    <Badge variant="outline" className="bg-amber-100 border-none text-amber-800 text-xs">
                      Retired
                    </Badge>
                  )}
                </div>
              </div>
              
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium line-clamp-1">
                  {item.legoSet.name}
                </CardTitle>
                <CardDescription className="flex items-center">
                  {item.legoSet.setNumber} • {item.legoSet.theme}
                </CardDescription>
              </CardHeader>
              
              <CardContent>
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-neutral-500">Current Value</span>
                  <span className="font-semibold">{formatPrice(item.legoSet.currentValue)}</span>
                </div>
                
                {/* Show price trend comparing retail to current value */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <TrendingUp className="h-4 w-4 text-green-500" />
                    <span className="text-sm font-medium text-green-600">
                      {formatGrowthPercentage((item.legoSet.currentValue - item.legoSet.retailPrice) / item.legoSet.retailPrice * 100)}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => navigate(`/set/${item.setId}`)}
                  >
                    View Details
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      
      {/* Price Alert section */}
      <Card className="mb-20 md:mb-4">
        <CardHeader>
          <CardTitle className="text-lg flex items-center">
            <AlertTriangle className="h-5 w-5 mr-2 text-amber-500" />
            Price Alerts
          </CardTitle>
          <CardDescription>
            Get notified when prices change significantly for your tracked sets
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <Button variant="outline" className="sm:w-auto sm:flex-none">
              Configure Alerts
            </Button>
            <p className="text-sm text-neutral-500 my-auto">
              You currently have no active price alerts.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}