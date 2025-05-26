import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LegoSet, User, insertMarketListingSchema, MarketListingWithDetails, CollectionItemWithDetails } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LegoLoadingAnimation } from "@/components/lego-loading-animation";

// Import our new components
import { SetHeader } from "@/components/sets/SetHeader";
import { SetDetailsTabs } from "@/components/sets/SetDetailsTabs";
import { ListingDialog } from "@/components/marketplace/ListingDialog";
import { PurchaseDialog } from "@/components/marketplace/purchase-dialog";

export default function SetDetails() {
  const [, params] = useRoute<{ id: string }>("/set/:id");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const setId = parseInt(params?.id || "0");
  const { user } = useAuth();
  const userId = user?.id;
  
  // Dialog states
  const [showListingDialog, setShowListingDialog] = useState(false);
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);
  const [selectedListing, setSelectedListing] = useState<MarketListingWithDetails | null>(null);
  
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
    retry: 0,
  });
  
  // Fetch BrickLink market data - this is new!
  const { data: marketData, isLoading: isLoadingMarketData } = useQuery({
    queryKey: [`/api/market/${set?.setNumber}`],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/market/${set?.setNumber}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch market data: ${response.status}`);
        }
        return await response.json();
      } catch (error) {
        console.error("Error fetching market data:", error);
        return null;
      }
    },
    enabled: !!set?.setNumber,
    retry: 1,
  });
  
  // Fetch marketplace listings for this set
  const { data: marketListings = [] } = useQuery<MarketListingWithDetails[]>({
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

      {/* Set header with image and details */}
      <SetHeader 
        set={set}
        retailPricing={retailPricing}
        marketData={marketData}
        marketListings={marketListings}
        userOwnsSet={userOwnsSet}
        userHasListing={userHasListing}
        userCollectionForSale={userCollectionForSale}
        onOpenListingDialog={() => setShowListingDialog(true)}
        onOpenPurchaseDialog={(listing) => {
          setSelectedListing(listing);
          setShowPurchaseDialog(true);
        }}
      />

      {/* Tabs for set details and market data */}
      <SetDetailsTabs 
        set={set}
        marketData={marketData}
        isLoadingMarketData={isLoadingMarketData}
      />
      
      {/* Listing Dialog */}
      <ListingDialog 
        open={showListingDialog} 
        onOpenChange={setShowListingDialog}
        set={set}
        setId={setId}
        userId={userId || 0}
        userHasListing={userHasListing}
        userCollectionForSale={userCollectionForSale}
        marketListings={marketListings}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: [`/api/marketplace/set/${setId}`] });
          queryClient.invalidateQueries({ queryKey: ["/api/marketplace"] });
        }}
      />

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
    </div>
  );
}