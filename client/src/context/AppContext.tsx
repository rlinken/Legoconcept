import React, { createContext, useContext, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CollectionItemWithDetails, MarketListingWithDetails } from "@shared/schema";
import { calculatePortfolioStats } from "@/lib/legoData";
import { PortfolioStats } from "@/lib/types";

interface AppContextType {
  userId: number;
  collections: CollectionItemWithDetails[];
  marketListings: MarketListingWithDetails[];
  portfolioStats: PortfolioStats;
  isLoadingCollections: boolean;
  isLoadingMarketplace: boolean;
  refetchCollections: () => void;
  refetchMarketplace: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  // In a real app, this would come from auth context
  const userId = 1;
  
  const {
    data: collections = [],
    isLoading: isLoadingCollections,
    refetch: refetchCollections
  } = useQuery<CollectionItemWithDetails[]>({
    queryKey: [`/api/collections/${userId}`],
  });
  
  const {
    data: marketListings = [],
    isLoading: isLoadingMarketplace,
    refetch: refetchMarketplace
  } = useQuery<MarketListingWithDetails[]>({
    queryKey: ['/api/marketplace'],
  });
  
  const [portfolioStats, setPortfolioStats] = useState<PortfolioStats>({
    totalValue: 0,
    investmentValue: 0,
    totalROI: 0,
    collectionSize: 0,
    listedForSale: 0,
  });
  
  useEffect(() => {
    if (collections.length > 0) {
      setPortfolioStats(calculatePortfolioStats(collections));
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
        refetchMarketplace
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
