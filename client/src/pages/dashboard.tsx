import { PortfolioOverview } from "@/components/dashboard/portfolio-overview";
import { PortfolioGrowth } from "@/components/dashboard/portfolio-growth";
import { CollectionTable } from "@/components/collection/collection-table";
import { MarketplaceListing } from "@/components/marketplace/marketplace-listing";
import { TrendItem } from "@/components/trends/trend-item";
import { ThemePerformance } from "@/components/trends/theme-performance";
import { useApp } from "@/context/AppContext";
import { trendingSetsData } from "@/lib/legoData";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";

export default function Dashboard() {
  const { 
    collections, 
    marketListings,
    portfolioStats,
    isLoadingCollections,
    isLoadingMarketplace
  } = useApp();

  return (
    <div className="container mx-auto">
      {/* Portfolio Overview */}
      <div className="mb-6">
        <h1 className="text-2xl font-heading font-bold mb-6 text-primary">Portfolio Overview</h1>
        
        <PortfolioOverview 
          stats={portfolioStats} 
          loading={isLoadingCollections} 
        />
        
        <PortfolioGrowth />
      </div>

      {/* My Collection */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold">My Collection</h2>
          <Link href="/collection">
            <div className="text-primary hover:underline text-sm font-medium cursor-pointer">
              View All Collection
            </div>
          </Link>
        </div>
        
        {isLoadingCollections ? (
          <Card>
            <CardContent className="p-6">
              <Skeleton className="h-[200px] w-full" />
            </CardContent>
          </Card>
        ) : (
          <CollectionTable 
            data={collections.slice(0, 4)} 
            pagination={false}
          />
        )}
      </div>

      {/* Marketplace Highlights */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold">Marketplace Highlights</h2>
          <Link href="/marketplace">
            <div className="text-primary hover:underline text-sm font-medium cursor-pointer">
              View All Listings
            </div>
          </Link>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoadingMarketplace ? (
            Array(4).fill(0).map((_, index) => (
              <Card key={index}>
                <Skeleton className="h-48 w-full" />
                <CardContent className="p-4">
                  <Skeleton className="h-4 w-3/4 mb-2" />
                  <Skeleton className="h-4 w-1/2 mb-4" />
                  <Skeleton className="h-8 w-full" />
                </CardContent>
              </Card>
            ))
          ) : (
            marketListings.slice(0, 4).map((listing) => (
              <MarketplaceListing key={listing.id} listing={listing} />
            ))
          )}
        </div>
      </div>

      {/* Market Trends */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold">Market Trends</h2>
          <Link href="/trends">
            <div className="text-primary hover:underline text-sm font-medium cursor-pointer">
              View Complete Analysis
            </div>
          </Link>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 dashboard-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading font-semibold text-primary">Highest Appreciation (Last 30 Days)</h3>
              <select className="bg-neutral-200 rounded-lg px-2 py-1 text-sm text-neutral-500 outline-none focus:ring-1 focus:ring-primary">
                <option>Last 30 Days</option>
                <option>Last 90 Days</option>
                <option>Last Year</option>
              </select>
            </div>
            
            <div className="space-y-3">
              {trendingSetsData.map((set) => (
                <TrendItem key={set.id} set={set} />
              ))}
            </div>
          </div>
          
          <ThemePerformance />
        </div>
      </div>
    </div>
  );
}
