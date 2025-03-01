import { PortfolioOverview } from "@/components/dashboard/portfolio-overview";
import { PortfolioGrowth } from "@/components/dashboard/portfolio-growth";
import { CollectionTable } from "@/components/collection/collection-table";
import { MarketplaceListing } from "@/components/marketplace/marketplace-listing";
import { TrendItem } from "@/components/trends/trend-item";
import { ThemePerformance } from "@/components/trends/theme-performance";
import { useApp } from "@/context/AppContext";
import { trendingSetsData } from "@/lib/legoData";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Boxes, Plus, TrendingUp, DollarSign } from "lucide-react";

export default function Dashboard() {
  const { user } = useAuth();
  const { 
    collections, 
    marketListings,
    portfolioStats,
    isLoadingCollections,
    isLoadingMarketplace,
    hasCollection
  } = useApp();

  return (
    <div className="container mx-auto">
      {/* Welcome Banner for New Users */}
      {user && !hasCollection && !isLoadingCollections && (
        <Card className="mb-6 bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200">
          <CardHeader>
            <CardTitle className="text-2xl">Welcome to BrickVest, {user.name ? user.name.split(' ')[0] : user.username}!</CardTitle>
            <CardDescription>
              Start tracking your LEGO collection and discover investment opportunities.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <Card className="bg-white">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-center mb-4">
                    <Boxes className="h-12 w-12 text-primary" />
                  </div>
                  <h3 className="text-center font-semibold mb-2">Add Your First Set</h3>
                  <p className="text-center text-muted-foreground text-sm">
                    Start by adding your LEGO sets to your collection.
                  </p>
                </CardContent>
                <CardFooter className="flex justify-center pb-6 pt-0">
                  <Link href="/collection">
                    <Button className="w-full">
                      <Plus className="mr-2 h-4 w-4" />
                      Add Sets
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
              
              <Card className="bg-white">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-center mb-4">
                    <TrendingUp className="h-12 w-12 text-green-500" />
                  </div>
                  <h3 className="text-center font-semibold mb-2">Track Market Trends</h3>
                  <p className="text-center text-muted-foreground text-sm">
                    Stay informed on LEGO set values and market changes.
                  </p>
                </CardContent>
                <CardFooter className="flex justify-center pb-6 pt-0">
                  <Link href="/trends">
                    <Button variant="outline" className="w-full">
                      View Trends
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
              
              <Card className="bg-white">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-center mb-4">
                    <DollarSign className="h-12 w-12 text-amber-500" />
                  </div>
                  <h3 className="text-center font-semibold mb-2">Explore Marketplace</h3>
                  <p className="text-center text-muted-foreground text-sm">
                    Find investment opportunities in the LEGO marketplace.
                  </p>
                </CardContent>
                <CardFooter className="flex justify-center pb-6 pt-0">
                  <Link href="/marketplace">
                    <Button variant="outline" className="w-full">
                      Browse Marketplace
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Portfolio Overview */}
      <div className="mb-6">
        <h1 className="text-2xl font-heading font-bold mb-6">Portfolio Overview</h1>
        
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
            <div className="text-red-600 hover:underline text-sm font-medium cursor-pointer">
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
        ) : hasCollection ? (
          <CollectionTable 
            data={collections.slice(0, 4)} 
            pagination={false}
          />
        ) : (
          <Card className="bg-gray-50 border-dashed border-gray-300">
            <CardContent className="p-8 flex flex-col items-center justify-center">
              <Boxes className="h-16 w-16 text-gray-400 mb-4" />
              <h3 className="text-xl font-medium text-gray-700 mb-2">Your collection is empty</h3>
              <p className="text-gray-500 text-center mb-6 max-w-md">
                Add your first LEGO set to start tracking your collection value and investment performance.
              </p>
              <Link href="/collection">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Sets to Collection
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Marketplace Highlights */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold">Marketplace Highlights</h2>
          <Link href="/marketplace">
            <div className="text-red-600 hover:underline text-sm font-medium cursor-pointer">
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
            <div className="text-red-600 hover:underline text-sm font-medium cursor-pointer">
              View Complete Analysis
            </div>
          </Link>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading font-semibold">Highest Appreciation (Last 30 Days)</h3>
              <select className="bg-neutral-200 rounded-lg px-2 py-1 text-sm text-neutral-500 outline-none focus:ring-1 focus:ring-accent">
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
