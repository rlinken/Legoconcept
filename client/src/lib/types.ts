import {
  User,
  LegoSet,
  UserCollection,
  MarketListing,
  MarketTransaction,
  CollectionItemWithDetails,
  MarketListingWithDetails
} from "@shared/schema";

// Dashboard types
export interface PortfolioStats {
  totalValue: number;
  investmentValue: number;
  totalROI: number;
  collectionSize: number;
  listedForSale: number;
}

export interface GrowthDataPoint {
  date: string;
  value: number;
}

// Market trends
export interface ThemePerformance {
  theme: string;
  growth: number;
  percentage: number;
}

export interface TrendingSet {
  id: number;
  setNumber: string;
  name: string;
  theme: string;
  currentValue: number;
  growth: number;
  imageUrl: string;
}

// Additional collection types
export type CollectionItemStatus = "All" | "For Sale" | "Not For Sale" | "Retired";
export type SortOption = "Best Performance" | "Recent Additions" | "Current Value" | "ROI";

// Marketplace types
export type ListingStatus = "New" | "Trending" | "Retired" | "Hot Deal";
