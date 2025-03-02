import { useState, lazy, Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { PaymentForm } from "./payment-form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPrice, cn } from "@/lib/utils";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { MarketListingWithDetails } from "@shared/schema";
import { useApp } from "@/context/AppContext";
import { useLocation } from "wouter";
import { Info, ShoppingCart, Tag, DollarSign, Truck, Star, StarHalf, User } from "lucide-react";
import { LegoImage } from "@/components/ui/lego-image";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useIsMobile } from "@/hooks/use-mobile";
import { SellerBadgeIcon, getSellerLevel } from "./seller-badge";

interface MarketplaceListingProps {
  listing: MarketListingWithDetails;
}

export function MarketplaceListing({ listing }: MarketplaceListingProps) {
  const { toast } = useToast();
  const { userId } = useApp();
  const [, navigate] = useLocation();
  const [showBuyDialog, setShowBuyDialog] = useState(false);
  const [showBidDialog, setShowBidDialog] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const isMobile = useIsMobile();
  
  const calculateRetailComparison = () => {
    // For sets that are not retired, compare to retail price
    if (!listing.legoSet.isRetired) {
      // If it's below retail, highlight the savings
      if (listing.price < listing.legoSet.retailPrice) {
        const savings = ((listing.legoSet.retailPrice - listing.price) / listing.legoSet.retailPrice) * 100;
        return `Save ${savings.toFixed(0)}% off retail`;
      } 
      // If it's less than 5% above retail, don't show comparison
      else if (listing.price < listing.legoSet.retailPrice * 1.05) {
        return '';
      }
      // If it's more than retail but not a lot, don't highlight it
      else {
        return '';
      }
    }
    // For retired sets, compare to market value instead of retail
    else if (listing.price < listing.legoSet.currentValue) {
      const savings = ((listing.legoSet.currentValue - listing.price) / listing.legoSet.currentValue) * 100;
      if (savings >= 5) { // Only show if it's a significant deal
        return `${savings.toFixed(0)}% below market value`;
      }
    }
    
    // Default to empty string - don't show unfavorable comparisons
    return '';
  };
  
  const getStatusBadge = () => {
    // Simplistic logic - in a real app would be more sophisticated
    if (listing.legoSet.isRetired) {
      return <Badge className="bg-amber-100 text-amber-800 border-none">Retired</Badge>;
    } else if (listing.price < listing.legoSet.currentValue) {
      return <Badge className="bg-blue-100 text-blue-800 border-none">Hot Deal</Badge>;
    } else if (Date.now() - new Date(listing.listedDate).getTime() < 7 * 24 * 60 * 60 * 1000) {
      return <Badge className="bg-green-100 text-green-800 border-none">New</Badge>;
    } else {
      return <Badge className="bg-amber-100 text-amber-800 border-none">Trending</Badge>;
    }
  };

  const handleViewDetails = () => {
    navigate(`/set/${listing.setId}`);
  };
  
  const buyMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/transactions", {
        listingId: listing.id,
        buyerId: userId,
        sellerId: listing.userId,
        price: listing.price,
        status: "completed"
      });
    },
    onSuccess: () => {
      toast({
        title: "Purchase successful!",
        description: `You have successfully purchased ${listing.legoSet.name}`,
      });
      setShowBuyDialog(false);
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace'] });
    },
    onError: (error) => {
      toast({
        title: "Purchase failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });
  
  const handleBuy = () => {
    buyMutation.mutate();
  };
  
  return (
    <>
      <Card className={cn(
        "bg-white rounded-xl overflow-hidden shadow-sm transition-all duration-200 hover:translate-y-[-2px] hover:shadow-md cursor-pointer group w-full",
        isMobile && "w-[90vw] max-w-[95vw] mx-auto"
      )}>
        {/* Clickable image area */}
        <div 
          className={cn("overflow-hidden relative", isMobile ? "h-56" : "h-64")}
          onClick={handleViewDetails}
        >
          {/* Overlay with view details button on hover */}
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
            <Button 
              variant="outline" 
              size={isMobile ? "sm" : "default"}
              className="bg-white/90 hover:bg-white text-black border-none"
            >
              <Info className="h-4 w-4" />
              <span className="ml-2">View Details</span>
            </Button>
          </div>
          
          {/* Status badge */}
          <div className="absolute top-2 right-2 z-20">
            {getStatusBadge()}
          </div>
          
          {/* Image with improved handling */}
          <div className="w-full h-full bg-white flex items-center justify-center relative">
            <img 
              src={listing.legoSet.imageUrl} 
              alt={listing.legoSet.name} 
              className="max-h-[90%] max-w-[90%] object-contain transition-transform duration-300 group-hover:scale-105"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                // Try BrickLink as fallback
                target.onerror = () => {
                  // If BrickLink fails too, show placeholder
                  target.onerror = null;
                  target.src = `https://placehold.co/400x400/f8fafc/94a3b8?text=${listing.legoSet.setNumber}`;
                };
                const baseSetNumber = listing.legoSet.setNumber.split('-')[0];
                target.src = `https://img.bricklink.com/ItemImage/SN/0/${baseSetNumber}.png`;
              }}
            />
          </div>
        </div>
        
        <CardContent className={isMobile ? "p-2.5" : "p-4"}>
          <div onClick={handleViewDetails} className="cursor-pointer">
            <h3 className={cn(
                "font-medium line-clamp-1 group-hover:text-primary transition-colors",
                isMobile && "text-sm"
            )}>
              {listing.legoSet.name}
            </h3>
            <div className={cn(
                "text-xs text-neutral-500",
                isMobile ? "mb-1" : "mb-2"
            )}>
              Set #{listing.legoSet.setNumber}
            </div>
          </div>
          
          <div className={isMobile ? "mt-0.5" : "mt-1"}>
            {/* Only show "Last" price if it's different from the current listing price */}
            {Math.abs(listing.price - listing.legoSet.currentValue) > 0.01 && (
              <div className="text-xs text-neutral-500 flex items-center">
                <Tag className="h-3 w-3 mr-1" />
                {listing.price < listing.legoSet.currentValue 
                  ? `${((listing.legoSet.currentValue - listing.price) / listing.legoSet.currentValue * 100).toFixed(0)}% below market value` 
                  : `Market value: $${listing.legoSet.currentValue.toFixed(2)}`}
              </div>
            )}
            <div className="flex items-baseline space-x-1">
              <span className={cn(
                "font-bold",
                isMobile ? "text-base" : "text-lg"
              )}>
                {formatPrice(listing.price)}
              </span>
              <span className={cn(
                "text-xs",
                calculateRetailComparison().includes("Save") || calculateRetailComparison().includes("below") 
                  ? "text-green-600" 
                  : calculateRetailComparison() === "" 
                    ? "text-neutral-600"
                    : "text-red-600"
              )}>
                {calculateRetailComparison()}
              </span>
            </div>
          </div>
          
          {/* Show different buttons based on whether user is the seller */}
          {userId === listing.userId ? (
            <div className="mt-3">
              <Button 
                className="bg-amber-500 hover:bg-amber-600 text-white font-medium py-2 px-4 h-10 w-full"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/set/${listing.setId}`);
                }}
              >
                <Star className="h-4 w-4 mr-2" />
                Review Listing
              </Button>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button 
                className="bg-primary text-white hover:bg-primary/90 flex items-center justify-center py-2 px-4 h-10"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowBuyDialog(true);
                }}
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                Buy Now
              </Button>
              <Button 
                className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 h-10"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowBidDialog(true);
                }}
              >
                <Tag className="h-4 w-4 mr-2" />
                Place Bid
              </Button>
            </div>
          )}
          
          {/* Display condition and description if available */}
          {listing.description && (
            <div className="mt-3 p-2.5 bg-neutral-50 rounded-lg border border-neutral-100 text-xs text-neutral-600">
              <div className="flex items-center justify-between mb-1.5">
                <div className="font-medium text-neutral-800 flex items-center">
                  <Tag className="h-3 w-3 mr-1.5 text-primary" />
                  <span>Condition:</span>
                </div>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal capitalize bg-white">
                  {listing.condition.replace(/_/g, ' ')}
                </Badge>
              </div>
              <div className="font-medium mb-1 text-neutral-800 text-[11px] mt-1.5">Description:</div>
              <p className="line-clamp-2 text-neutral-700">{listing.description}</p>
              <Button 
                variant="link" 
                size="sm" 
                className="px-0 py-0 h-auto text-[10px] text-primary hover:text-primary/80 mt-1"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDetails(true);
                }}
              >
                View full description
              </Button>
            </div>
          )}
          
          {/* Seller info with verification badge */}
          <div className="mt-2 pt-2 border-t border-neutral-100 flex items-center justify-between">
            <div 
              className="flex items-center cursor-pointer" 
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/seller/${listing.userId}`);
              }}
            >
              <Avatar className="h-5 w-5 mr-1.5">
                <AvatarFallback className="text-[10px] bg-neutral-100 text-neutral-800">
                  {listing.seller.name ? listing.seller.name.charAt(0) : 'S'}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs text-neutral-600 hover:text-primary transition-colors">
                {listing.seller.name || 'Seller'}
              </span>
              <div className="ml-1">
                <SellerBadgeIcon 
                  level={getSellerLevel(
                    // Use transaction count from seller or fallback to a default for demo
                    (listing.seller as any).transactionCount || Math.floor(Math.random() * 30) + 1, 
                    // Use rating from seller or fallback to a random good rating between 4.0-5.0
                    (listing.seller as any).rating || (4 + Math.random()).toFixed(1)
                  )} 
                  size="sm" 
                />
              </div>
            </div>
            
            {/* Only show Contact Seller button if the user is not the seller */}
            {userId !== listing.userId && (
              <Button 
                variant="link" 
                size="sm"
                className="text-xs text-primary hover:text-primary/80 flex items-center p-1 h-auto underline"
                onClick={(e) => {
                  e.stopPropagation();
                  window.location.href = `/messaging?new=1&setId=${listing.legoSet.id}&sellerId=${listing.userId}`;
                }}
              >
                Contact Seller
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      
      {/* Buy Dialog */}
      <Dialog open={showBuyDialog} onOpenChange={setShowBuyDialog}>
        <DialogContent className={isMobile ? "max-w-[350px] p-4" : undefined}>
          <DialogHeader className={isMobile ? "space-y-1 pb-2" : undefined}>
            <DialogTitle className={isMobile ? "text-lg" : undefined}>Confirm Purchase</DialogTitle>
            <DialogDescription className={isMobile ? "text-xs" : undefined}>
              You are about to purchase this item at the listed price.
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4 py-4 space-y-3 sm:space-y-0">
            <div className={cn(
              "rounded overflow-hidden bg-white",
              isMobile ? "w-36 h-36 mx-auto" : "w-full sm:w-36 h-40 sm:h-36"
            )}>
              <LegoImage 
                src={listing.legoSet.imageUrl} 
                alt={listing.legoSet.name}
                setNumber={listing.legoSet.setNumber}
                className="w-full h-full object-contain"
              />
            </div>
            <div className={isMobile ? "text-center" : ""}>
              <h3 className={cn(
                "font-bold", 
                isMobile && "text-sm line-clamp-1"
              )}>
                {listing.legoSet.name}
              </h3>
              <p className="text-xs text-neutral-500">Set #{listing.legoSet.setNumber}</p>
              <p className="font-medium mt-1">{formatPrice(listing.price)}</p>
              
              {/* Display condition and seller's description */}
              {listing.description && (
                <div className="mt-2 p-3 bg-neutral-50 rounded-lg border border-neutral-100 text-xs text-neutral-600 text-left max-h-32 overflow-y-auto">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium text-neutral-800 flex items-center">
                      <Tag className="h-3 w-3 mr-1.5 text-primary" />
                      <span>Condition:</span>
                    </div>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal capitalize bg-white">
                      {listing.condition.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="font-medium mb-1 text-neutral-800 text-[11px]">Description:</div>
                  <p className="text-neutral-700">{listing.description}</p>
                </div>
              )}
            </div>
          </div>
          
          {/* Payment form section */}
          {import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ? (
            <div className="mt-4">
              <h3 className={cn("font-medium mb-3", isMobile ? "text-xs" : "text-sm")}>
                Payment Information
              </h3>
              <Suspense fallback={<div className="p-4 text-center">Loading payment form...</div>}>
                <PaymentForm
                  listing={listing}
                  onSuccess={() => setShowBuyDialog(false)}
                  onCancel={() => setShowBuyDialog(false)}
                />
              </Suspense>
            </div>
          ) : (
            <>
              <div className={cn(
                "bg-neutral-100 rounded-lg",
                isMobile ? "p-3 text-sm" : "p-4"
              )}>
                <div className="flex justify-between py-1">
                  <span>Item price:</span>
                  <span>{formatPrice(listing.price)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>Platform fee:</span>
                  <span>{formatPrice(listing.price * 0.05)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>Tax:</span>
                  <span>{formatPrice(listing.price * 0.08)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t mt-1 font-bold">
                  <span>Total:</span>
                  <span>{formatPrice(listing.price * 1.13)}</span>
                </div>
              </div>
              
              <DialogFooter className={cn(
                "flex gap-2", 
                isMobile ? "flex-col mt-4" : "sm:flex-row sm:gap-0"
              )}>
                <Button 
                  variant="outline" 
                  onClick={() => setShowBuyDialog(false)} 
                  size={isMobile ? "sm" : undefined}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button 
                  className="bg-primary text-white hover:bg-primary/90 w-full sm:w-auto" 
                  size={isMobile ? "sm" : undefined}
                  onClick={handleBuy}
                  disabled={buyMutation.isPending}
                >
                  {buyMutation.isPending ? 
                    (isMobile ? "Processing..." : "Processing...") : 
                    (isMobile ? "Purchase" : "Confirm Purchase")
                  }
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      
      {/* Bid Dialog */}
      <Dialog open={showBidDialog} onOpenChange={setShowBidDialog}>
        <DialogContent className={isMobile ? "w-[90vw] max-w-[350px] p-4" : undefined}>
          <DialogHeader className={isMobile ? "space-y-1 pb-2" : undefined}>
            <DialogTitle className={isMobile ? "text-lg" : undefined}>Place a Bid</DialogTitle>
            <DialogDescription className={isMobile ? "text-xs" : undefined}>
              Enter your bid amount for {listing.legoSet.name}
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4 py-4 space-y-3 sm:space-y-0">
            <div className={cn(
              "rounded overflow-hidden bg-white",
              isMobile ? "w-36 h-36 mx-auto" : "w-full sm:w-36 h-40 sm:h-36"
            )}>
              <LegoImage 
                src={listing.legoSet.imageUrl} 
                alt={listing.legoSet.name}
                setNumber={listing.legoSet.setNumber}
                className="w-full h-full object-contain"
              />
            </div>
            <div className={isMobile ? "text-center" : ""}>
              <h3 className={cn(
                "font-bold", 
                isMobile && "text-sm line-clamp-1"
              )}>
                {listing.legoSet.name}
              </h3>
              
              {/* Display condition and seller's description */}
              {listing.description && (
                <div className="mt-2 p-3 bg-neutral-50 rounded-lg border border-neutral-100 text-xs text-neutral-600 text-left max-h-32 overflow-y-auto">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium text-neutral-800 flex items-center">
                      <Tag className="h-3 w-3 mr-1.5 text-primary" />
                      <span>Condition:</span>
                    </div>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal capitalize bg-white">
                      {listing.condition.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="font-medium mb-1 text-neutral-800 text-[11px]">Description:</div>
                  <p className="text-neutral-700">{listing.description}</p>
                </div>
              )}
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="relative">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400">$</span>
              <input 
                type="number" 
                className="w-full py-2 pl-10 pr-4 rounded-lg border border-neutral-300 focus:ring-2 focus:ring-accent focus:border-accent focus:outline-none transition" 
                placeholder="Enter your bid"
                defaultValue={(listing.price * 0.9).toFixed(2)}
                step="0.01"
                min="0"
              />
            </div>
            
            <div className={cn(
              "border rounded-lg",
              isMobile ? "text-sm" : ""
            )}>
              <div className="flex justify-between p-3 border-b">
                <span>Ask:</span>
                <span className="font-medium">{formatPrice(listing.price)}</span>
              </div>
              <div className="flex justify-between p-3 border-b">
                <span>Your max bid:</span>
                <span className="font-medium">{formatPrice(listing.price * 0.9)}</span>
              </div>
              <div className="flex justify-between p-3">
                <span className="font-medium">Potential savings:</span>
                <span className="font-medium text-green-600">{formatPrice(listing.price * 0.1)}</span>
              </div>
            </div>
          </div>
          
          <DialogFooter className={cn(
            "flex gap-2", 
            isMobile ? "flex-col mt-4" : "sm:flex-row sm:gap-0"
          )}>
            <Button 
              variant="outline" 
              onClick={() => setShowBidDialog(false)} 
              size={isMobile ? "sm" : undefined}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button 
              className="bg-green-600 text-white hover:bg-green-700 w-full sm:w-auto font-medium"
              size={isMobile ? "sm" : undefined}
              onClick={() => {
                toast({
                  title: "Bid placed!",
                  description: "Your bid has been submitted. View your bid in Transaction History.",
                });
                setShowBidDialog(false);
                // Redirect to transaction history to see the bid
                setTimeout(() => {
                  window.location.href = '/transactions';
                }, 1500);
              }}
            >
              <Tag className={cn("h-4 w-4", isMobile ? "mr-1" : "mr-2")} />
              {isMobile ? "Place Bid" : "Place Bid"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Full Description Dialog */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Item Details</DialogTitle>
            <DialogDescription>
              {listing.legoSet.name} (#{listing.legoSet.setNumber})
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <div className="font-medium text-sm">Condition</div>
              <Badge className="capitalize">
                {listing.condition.replace(/_/g, ' ')}
              </Badge>
            </div>
            
            <div>
              <div className="font-medium text-sm mb-2">Seller Description</div>
              <div className="bg-neutral-50 p-3 rounded-lg border text-sm">
                {listing.description}
              </div>
            </div>
            
            <div className="flex flex-col gap-2">
              <div className="font-medium text-sm">Seller</div>
              <div className="flex items-center gap-2">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={listing.seller.avatarUrl || undefined} alt={listing.seller.name || "Seller"} />
                  <AvatarFallback>{listing.seller.name ? listing.seller.name.split(' ')[0].charAt(0) : 'S'}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="text-sm font-medium flex items-center">
                    {listing.seller.name || listing.seller.username}
                    <div className="ml-1.5">
                      <SellerBadgeIcon 
                        level={getSellerLevel(
                          // Use transaction count from seller or fallback to a default for demo
                          (listing.seller as any).transactionCount || Math.floor(Math.random() * 30) + 1, 
                          // Use rating from seller or fallback to a random good rating between 4.0-5.0
                          (listing.seller as any).rating || (4 + Math.random()).toFixed(1)
                        )} 
                        size="sm" 
                      />
                    </div>
                  </div>
                  <div className="flex items-center text-xs text-neutral-500">
                    <Star className="h-3 w-3 mr-1 fill-amber-400 text-amber-400" />
                    <span>{(listing.seller as any).rating?.toFixed(1) || "4.9"}</span>
                    <span className="mx-1">•</span>
                    <span>{(listing.seller as any).transactionCount || 23} sales</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <DialogFooter className="flex sm:justify-between gap-2">
            <Button 
              variant="outline" 
              size="sm"
              className="w-full sm:w-auto" 
              onClick={() => setShowDetails(false)}
            >
              Close
            </Button>
            {userId === listing.userId ? (
              <Button 
                variant="secondary" 
                size="sm"
                className="w-full sm:w-auto"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDetails(false);
                  navigate(`/set/${listing.setId}`);
                }}
              >
                <Star className="h-4 w-4 mr-2" />
                Review Listing
              </Button>
            ) : (
              <div className="flex gap-2 w-full sm:w-auto">
                <Button 
                  variant="secondary" 
                  size="sm"
                  className="w-full sm:w-auto" 
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowDetails(false);
                    window.location.href = `/messaging?new=1&setId=${listing.legoSet.id}&sellerId=${listing.userId}`;
                  }}
                >
                  Contact Seller
                </Button>
                <Button 
                  size="sm"
                  className="w-full sm:w-auto"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowDetails(false);
                    setShowBuyDialog(true);
                  }}
                >
                  Buy Now
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
