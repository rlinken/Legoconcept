import React, { createContext, useContext, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CollectionItemWithDetails, MarketListingWithDetails } from "@shared/schema";
import { calculatePortfolioStats } from "@/lib/legoData";
import { PortfolioStats } from "@/lib/types";
import { useAuth } from "@/hooks/use-auth";

interface AppContextType {
  userId: number | null;
  collections: CollectionItemWithDetails[];
  marketListings: MarketListingWithDetails[];
  portfolioStats: PortfolioStats;
  isLoadingCollections: boolean;
  isLoadingMarketplace: boolean;
  refetchCollections: () => void;
  refetchMarketplace: () => void;
  hasCollection: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// Default empty portfolio stats
const defaultPortfolioStats: PortfolioStats = {
  totalValue: 0,
  investmentValue: 0,
  totalROI: 0,
  collectionSize: 0,
  listedForSale: 0,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  // Get the authenticated user from auth context
  const { user } = useAuth();
  const userId = user?.id || null;
  
  const {
    data: collections = [],
    isLoading: isLoadingCollections,
    refetch: refetchCollections
  } = useQuery<CollectionItemWithDetails[]>({
    queryKey: userId ? [`/api/collections/${userId}`] : ['collections', 'empty'],
    enabled: !!userId, // Only run query if userId exists
  });
  
  const {
    data: marketListings = [],
    isLoading: isLoadingMarketplace,
    refetch: refetchMarketplace
  } = useQuery<MarketListingWithDetails[]>({
    queryKey: ['/api/marketplace'],
  });
  
  const [portfolioStats, setPortfolioStats] = useState<PortfolioStats>(defaultPortfolioStats);
  const hasCollection = collections.length > 0;
  
  useEffect(() => {
    if (collections.length > 0) {
      setPortfolioStats(calculatePortfolioStats(collections));
    } else {
      setPortfolioStats(defaultPortfolioStats);
    }
  }, [collections]);
  
  return (
    <AppContext.Provider
      value={{
        userId,
        collections,
        marketListings,
        portfolioStats,
        isLoadingCollections,
        isLoadingMarketplace,
        refetchCollections,
        refetchMarketplace,
        hasCollection
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
