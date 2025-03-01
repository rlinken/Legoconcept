import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatPrice } from "@/lib/utils";
import { LegoSet } from "@shared/schema";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, Info, AlertTriangle } from "lucide-react";

interface BidDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  set: LegoSet;
  onSuccess?: () => void;
}

export function BidDialog({ open, onOpenChange, set, onSuccess }: BidDialogProps) {
  const { toast } = useToast();
  const [bidAmount, setBidAmount] = useState<number | "">("");
  const [recommendedBids, setRecommendedBids] = useState({
    goodBid: 0,
    betterBid: 0,
    buyNow: 0,
  });
  const [isHighDemand, setIsHighDemand] = useState(false);
  const [interestedPeople, setInterestedPeople] = useState(0);

  // Mock bidding function - in a real app, this would submit to your API
  const bidMutation = useMutation({
    mutationFn: async (amount: number) => {
      return apiRequest("POST", "/api/bids", {
        setId: set.id,
        amount,
      });
    },
    onSuccess: () => {
      toast({
        title: "Bid placed!",
        description: `Your bid of ${formatPrice(Number(bidAmount))} for ${set.name} has been placed.`,
      });

      // Close dialog and reset values
      onOpenChange(false);
      setBidAmount("");
      
      // Trigger success callback
      if (onSuccess) {
        onSuccess();
      }
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to place bid",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Calculate recommended bids when the set changes
  useEffect(() => {
    if (!set) return;
    
    // Generate some realistic bid recommendations based on current value
    const baseValue = set.currentValue;
    
    // Good bid is slightly below current value (90-95%)
    const goodBidPercentage = Math.random() * 5 + 90;
    const goodBid = Math.round((baseValue * goodBidPercentage / 100) * 100) / 100;
    
    // Better bid is closer to current value (96-99%)
    const betterBidPercentage = Math.random() * 4 + 96;
    const betterBid = Math.round((baseValue * betterBidPercentage / 100) * 100) / 100;
    
    // Buy now is the current value or slightly above (100-103%)
    const buyNowPercentage = Math.random() * 3 + 100;
    const buyNow = Math.round((baseValue * buyNowPercentage / 100) * 100) / 100;
    
    setRecommendedBids({
      goodBid,
      betterBid,
      buyNow,
    });
    
    // Simulate high demand status and interested people
    setIsHighDemand(Math.random() > 0.5);
    setInterestedPeople(Math.floor(Math.random() * 20) + 5);
    
    // Set initial bid amount to "better bid"
    setBidAmount(betterBid);
  }, [set]);

  // Handle bid submission
  const handleSubmitBid = () => {
    if (!bidAmount || bidAmount <= 0) {
      toast({
        title: "Invalid bid amount",
        description: "Please enter a valid bid amount.",
        variant: "destructive",
      });
      return;
    }
    
    bidMutation.mutate(Number(bidAmount));
  };

  // Select a recommended bid
  const selectRecommendedBid = (amount: number) => {
    setBidAmount(amount);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-xl">Bid on {set.name}</DialogTitle>
          <DialogDescription>
            #{set.setNumber} - {set.theme} ({set.releaseYear})
          </DialogDescription>
        </DialogHeader>
        
        {/* Demand indicator */}
        {isHighDemand && (
          <div className="bg-red-50 dark:bg-red-950 p-3 rounded-md flex items-center gap-2 mb-4">
            <AlertTriangle className="text-red-500 h-5 w-5" />
            <div>
              <p className="text-sm font-medium text-red-700 dark:text-red-400">High Demand</p>
              <p className="text-xs text-red-600 dark:text-red-500">{interestedPeople} people are interested in this product</p>
            </div>
          </div>
        )}
        
        {/* StockX-style Recommended bid options */}
        <div className="mb-4">
          <h3 className="text-sm font-medium mb-2">Pricing Options</h3>
          <div className="grid grid-cols-3 gap-2">
            <button 
              className="border rounded-md p-3 text-center hover:border-primary/50 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20" 
              onClick={() => selectRecommendedBid(recommendedBids.goodBid)}
            >
              <p className="text-lg font-semibold">{formatPrice(recommendedBids.goodBid)}</p>
              <p className="text-xs text-muted-foreground">Good Bid</p>
            </button>
            
            <button 
              className="border rounded-md p-3 text-center border-primary hover:border-primary/70 bg-primary/5 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20"
              onClick={() => selectRecommendedBid(recommendedBids.betterBid)}
            >
              <p className="text-lg font-semibold text-primary">{formatPrice(recommendedBids.betterBid)}</p>
              <p className="text-xs text-primary">Better Bid</p>
            </button>
            
            <button 
              className="border rounded-md p-3 text-center hover:border-primary/50 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20"
              onClick={() => selectRecommendedBid(recommendedBids.buyNow)}
            >
              <p className="text-lg font-semibold">{formatPrice(recommendedBids.buyNow)}</p>
              <p className="text-xs text-muted-foreground">Buy Now</p>
            </button>
          </div>
        </div>
        
        {/* Custom bid input */}
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Or Name Your Price</h3>
          <div className="flex items-center mb-2">
            <Label htmlFor="bidAmount" className="sr-only">Bid Amount</Label>
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground">
                $
              </span>
              <Input
                id="bidAmount"
                type="number"
                step="0.01"
                min="0"
                className="pl-8"
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value === "" ? "" : Number(e.target.value))}
              />
            </div>
          </div>
          
          <div className="rounded-md bg-muted p-3 text-sm">
            <div className="flex gap-2 items-center mb-1">
              <Info className="h-4 w-4 text-muted-foreground" />
              <p className="font-medium">Competitive Price</p>
            </div>
            <p className="text-muted-foreground text-xs">
              This is a competitive price that is more likely to match with a seller
            </p>
          </div>
        </div>
        
        <DialogFooter className="mt-6 sm:justify-between flex-col gap-2 sm:flex-row">
          <div className="order-2 sm:order-1 w-full sm:w-auto">
            <Badge variant="outline" className="flex gap-1 items-center p-2 w-full sm:w-auto justify-center">
              <TrendingUp className="h-4 w-4" />
              <span className="text-xs">Current value: {formatPrice(set.currentValue)}</span>
            </Badge>
          </div>
          <Button 
            className="order-1 sm:order-2 w-full sm:w-auto" 
            onClick={handleSubmitBid}
            disabled={bidMutation.isPending}
          >
            {bidMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Placing Bid...
              </>
            ) : (
              "Place Bid"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}