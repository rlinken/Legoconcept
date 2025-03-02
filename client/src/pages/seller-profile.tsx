import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { 
  User, 
  MarketListingWithDetails, 
  MarketTransaction,
  CollectionItemWithDetails
} from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { SellerBadge, SELLER_LEVELS } from "@/components/marketplace/seller-badge";

import {
  ArrowLeft,
  Star,
  Shield,
  Clock,
  Package,
  Award,
  ShoppingBag,
  Calendar,
  Check,
  AlertTriangle,
  MessageSquare,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { MarketplaceListing } from "@/components/marketplace/marketplace-listing";

export default function SellerProfile() {
  const [, params] = useRoute<{ id: string }>("/seller/:id");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const sellerId = parseInt(params?.id || "0");
  const { user } = useAuth();
  const userId = user?.id;
  const isOwnProfile = userId === sellerId;
  
  // Fetch seller data
  const { data: seller, isLoading: isLoadingSeller } = useQuery<User>({
    queryKey: [`/api/users/${sellerId}`],
    enabled: !!sellerId,
  });
  
  // Fetch seller's active listings
  const { data: sellerListings = [], isLoading: isLoadingListings } = useQuery<MarketListingWithDetails[]>({
    queryKey: [`/api/marketplace/seller/${sellerId}`],
    enabled: !!sellerId,
  });
  
  // Fetch seller's collection
  const { data: sellerCollection = [], isLoading: isLoadingCollection } = useQuery<CollectionItemWithDetails[]>({
    queryKey: [`/api/collections/${sellerId}`],
    enabled: !!sellerId && (isOwnProfile || (seller?.isPublicProfile && seller?.showCollection)),
  });
  
  // Fetch seller ratings and reviews
  const { data: sellerReviews = [], isLoading: isLoadingReviews } = useQuery<any[]>({
    queryKey: [`/api/users/${sellerId}/reviews`],
    enabled: !!sellerId,
  });
  
  // Fetch seller transaction history with the current user
  const { data: transactions = [], isLoading: isLoadingTransactions } = useQuery<MarketTransaction[]>({
    queryKey: [`/api/users/${userId}/transactions/with/${sellerId}`],
    enabled: !!sellerId && !!userId,
  });
  
  // Calculate seller ratings
  const calculateSellerRating = () => {
    if (!sellerReviews || sellerReviews.length === 0) return 0;
    
    const total = sellerReviews.reduce((sum, review) => sum + review.rating, 0);
    return total / sellerReviews.length;
  };
  
  // Get seller level based on ratings and transaction count
  const getSellerLevel = () => {
    if (!seller) return null;
    if (!seller.isSeller) return null;
    
    const transactionCount = sellerReviews.length;
    const rating = calculateSellerRating();
    
    if (transactionCount >= 50 && rating >= 4.8) {
      return "ELITE";
    } else if (transactionCount >= 20 && rating >= 4.5) {
      return "TRUSTED";
    } else if (transactionCount >= 5) {
      return "VERIFIED";
    } else {
      return "NEW";
    }
  };
  
  // Render the seller badge based on ratings and transaction count
  const renderSellerBadge = () => {
    if (!seller) return null;
    if (!seller.isSeller) return null;
    
    const level = getSellerLevel();
    if (!level) return null;
    
    return <SellerBadge level={level as keyof typeof SELLER_LEVELS} />;
  };
  
  // Format join date
  const formatJoinDate = (dateInput: string | Date) => {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
  };
  
  // Render seller stats
  const renderSellerStats = () => {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col items-center justify-center text-center">
              <Package className="h-5 w-5 text-neutral-500 mb-1" />
              <p className="text-2xl font-bold">{sellerListings.length}</p>
              <p className="text-xs text-neutral-500">Active Listings</p>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col items-center justify-center text-center">
              <ShoppingBag className="h-5 w-5 text-neutral-500 mb-1" />
              <p className="text-2xl font-bold">{sellerReviews.length}</p>
              <p className="text-xs text-neutral-500">Completed Sales</p>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col items-center justify-center text-center">
              <Star className="h-5 w-5 text-neutral-500 mb-1" />
              <p className="text-2xl font-bold">{calculateSellerRating().toFixed(1)}</p>
              <p className="text-xs text-neutral-500">Average Rating</p>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col items-center justify-center text-center">
              <Calendar className="h-5 w-5 text-neutral-500 mb-1" />
              <p className="text-2xl font-bold">
                {seller?.createdAt ? 
                  new Date().getFullYear() - new Date(seller.createdAt).getFullYear() : 
                  "N/A"
                }
              </p>
              <p className="text-xs text-neutral-500">Years on BrickTrax</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };
  
  // Render seller ratings
  const renderSellerRatings = () => {
    if (sellerReviews.length === 0) {
      return (
        <div className="text-center p-8">
          <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto mb-2" />
          <h3 className="text-lg font-medium mb-1">No Reviews Yet</h3>
          <p className="text-neutral-500 text-sm">
            This seller hasn't received any reviews yet.
          </p>
        </div>
      );
    }
    
    return (
      <div className="space-y-4 mt-4">
        {sellerReviews.slice(0, 5).map((review, index) => (
          <Card key={index}>
            <CardContent className="p-4">
              <div className="flex items-start">
                <Avatar className="h-8 w-8 mr-3">
                  <AvatarImage src={review.buyer?.avatarUrl} />
                  <AvatarFallback>
                    {review.buyer?.name?.[0]?.toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium">{review.buyer?.name || 'Anonymous'}</p>
                      <div className="flex mt-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3 w-3 ${
                              star <= review.rating 
                                ? "fill-yellow-400 text-yellow-400" 
                                : "text-gray-300"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <span className="text-xs text-neutral-500">{new Date(review.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-sm mt-2">{review.comment}</p>
                  
                  {review.itemCondition && (
                    <div className="mt-2 text-xs">
                      <Badge variant="outline" className="text-xs mr-2">
                        Item as described
                        <Check className="ml-1 h-3 w-3 text-green-500" />
                      </Badge>
                      
                      <Badge variant="outline" className="text-xs">
                        {review.shippingSpeed === 'fast' 
                          ? 'Fast shipping' 
                          : review.shippingSpeed === 'average' 
                            ? 'Average shipping' 
                            : 'Slow shipping'
                        }
                        {review.shippingSpeed === 'fast' && (
                          <Check className="ml-1 h-3 w-3 text-green-500" />
                        )}
                      </Badge>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        
        {sellerReviews.length > 5 && (
          <Button variant="outline" className="w-full">
            View All {sellerReviews.length} Reviews
          </Button>
        )}
      </div>
    );
  };
  
  if (isLoadingSeller) {
    return (
      <div className="container max-w-7xl mx-auto p-6">
        <div className="flex items-center mb-6">
          <Button variant="ghost" disabled>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center">
            <Skeleton className="h-16 w-16 rounded-full" />
            <div className="ml-4 flex-1">
              <Skeleton className="h-6 w-48 mb-2" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-8">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-lg" />
            ))}
          </div>
          
          <Skeleton className="h-10 w-full mt-8" />
          
          <div className="mt-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36 w-full mb-4 rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }
  
  if (!seller) {
    return (
      <div className="container max-w-7xl mx-auto p-6">
        <div className="flex items-center mb-6">
          <Button variant="ghost" onClick={() => navigate("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>
        
        <Card className="text-center p-8">
          <CardContent>
            <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Seller Not Found</h2>
            <p className="text-neutral-500 mb-6">
              The seller profile you're looking for doesn't exist or may have been removed.
            </p>
            <Button onClick={() => navigate("/")}>Return to Marketplace</Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  return (
    <div className="w-full sm:container max-w-full sm:max-w-7xl mx-auto p-1 sm:p-6">
      {/* Back button */}
      <div className="flex items-center mb-4 sm:mb-6">
        <Button variant="ghost" onClick={() => navigate("/")} size="sm" className="sm:text-base">
          <ArrowLeft className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
          Back
        </Button>
      </div>
      
      {/* Seller Profile */}
      <div className="bg-white rounded-lg shadow-sm mb-6 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center">
          <div className="flex items-center">
            <Avatar className="h-16 w-16 sm:h-20 sm:w-20">
              <AvatarImage src={seller.avatarUrl || undefined} />
              <AvatarFallback className="text-xl">
                {seller.name?.[0]?.toUpperCase() || 'S'}
              </AvatarFallback>
            </Avatar>
            
            <div className="ml-4">
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-xl sm:text-2xl font-bold">{seller.name}</h1>
                {renderSellerBadge()}
              </div>
              
              <p className="text-neutral-500 text-sm">
                Member since {formatJoinDate(seller.createdAt)}
              </p>
              
              <div className="flex items-center mt-1">
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-4 w-4 ${
                        star <= calculateSellerRating()
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-300"
                      }`}
                    />
                  ))}
                </div>
                <span className="ml-2 text-sm">
                  {calculateSellerRating().toFixed(1)} ({sellerReviews.length} reviews)
                </span>
              </div>
            </div>
          </div>
          
          <div className="mt-4 sm:mt-0 sm:ml-auto">
            <Button 
              onClick={() => navigate(`/messaging?new=1&sellerId=${sellerId}`)}
              className="w-full sm:w-auto"
            >
              <MessageSquare className="mr-2 h-4 w-4" />
              Contact Seller
            </Button>
          </div>
        </div>
        
        {/* Seller Bio - only if public profile and bio sharing is enabled */}
        {seller.bio && (isOwnProfile || (seller.isPublicProfile && seller.showBio)) && (
          <div className="mt-6">
            <h3 className="text-sm font-medium mb-2">About {seller.name}</h3>
            <p className="text-sm text-neutral-600">{seller.bio}</p>
          </div>
        )}
        
        {/* Seller Dream Set and First Set - only if bio sharing is enabled */}
        {(isOwnProfile || (seller.isPublicProfile && seller.showBio)) && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {seller.dreamLego && (
              <div>
                <p className="text-xs text-neutral-500">Dream LEGO set:</p>
                <p className="text-sm">{seller.dreamLego}</p>
              </div>
            )}
            
            {seller.firstLego && (
              <div>
                <p className="text-xs text-neutral-500">First LEGO set:</p>
                <p className="text-sm">{seller.firstLego}</p>
              </div>
            )}
          </div>
        )}
        
        {/* Seller Stats */}
        {renderSellerStats()}
      </div>
      
      {/* Tabs for Reviews/Listings/Collection */}
      <Tabs defaultValue="listings" className="bg-white rounded-lg shadow-sm">
        <TabsList className="border-b rounded-none p-0 h-auto">
          <TabsTrigger 
            value="listings" 
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary flex-1 py-3"
          >
            Active Listings
          </TabsTrigger>
          <TabsTrigger 
            value="reviews" 
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary flex-1 py-3"
          >
            Reviews
          </TabsTrigger>
          {/* Only show collection tab if the seller has made it public or it's your own profile */}
          {(isOwnProfile || (seller.isPublicProfile && seller.showCollection)) && (
            <TabsTrigger 
              value="collection" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary flex-1 py-3"
            >
              Collection
            </TabsTrigger>
          )}
        </TabsList>
        
        <TabsContent value="listings" className="p-4">
          {isLoadingListings ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-48 w-full rounded-lg" />
              ))}
            </div>
          ) : sellerListings.length === 0 ? (
            <div className="text-center p-8">
              <Package className="h-8 w-8 text-neutral-400 mx-auto mb-2" />
              <h3 className="text-lg font-medium mb-1">No Active Listings</h3>
              <p className="text-neutral-500 text-sm">
                This seller doesn't have any active listings right now.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sellerListings.map((listing) => (
                <MarketplaceListing key={listing.id} listing={listing as any} />
              ))}
            </div>
          )}
        </TabsContent>
        
        <TabsContent value="reviews" className="p-4">
          {isLoadingReviews ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-lg" />
              ))}
            </div>
          ) : (
            renderSellerRatings()
          )}
        </TabsContent>
        
        {/* Collection Tab - only visible if the seller has made it public or it's your own profile */}
        {(isOwnProfile || (seller.isPublicProfile && seller.showCollection)) && (
          <TabsContent value="collection" className="p-4">
            {isLoadingCollection ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-48 w-full rounded-lg" />
                ))}
              </div>
            ) : sellerCollection.length === 0 ? (
              <div className="text-center p-8">
                <Package className="h-8 w-8 text-neutral-400 mx-auto mb-2" />
                <h3 className="text-lg font-medium mb-1">Collection Empty</h3>
                <p className="text-neutral-500 text-sm">
                  {isOwnProfile 
                    ? "You haven't added any sets to your collection yet."
                    : "This seller hasn't added any sets to their collection yet."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sellerCollection.map((item) => (
                    <Card key={item.id} className="overflow-hidden">
                      <div className="aspect-[3/2] w-full relative">
                        <div className="absolute inset-0 flex items-center justify-center">
                          {item.legoSet?.imageUrl ? (
                            <img 
                              src={item.legoSet.imageUrl} 
                              alt={item.legoSet.name} 
                              className="w-full h-full object-contain p-4"
                            />
                          ) : (
                            <Package className="h-12 w-12 text-neutral-300" />
                          )}
                        </div>
                      </div>
                      <CardContent className="p-4">
                        <h3 className="font-medium line-clamp-1">{item.legoSet.name}</h3>
                        <div className="flex justify-between items-center mt-1 text-sm">
                          <span className="text-neutral-500">{item.legoSet.setNumber}</span>
                          <span className="font-medium">{item.condition}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}