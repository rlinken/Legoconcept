import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { MarketplaceListing } from "@/components/marketplace/marketplace-listing";
import { PaymentHelpCard } from "@/components/marketplace/payment-help-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Filter, Database, ChevronDown, ChevronUp, ShoppingBag, HelpCircle, AlertTriangle } from "lucide-react";
import { MarketListingWithDetails } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";

interface ApiStatus {
  dataAccuracy: {
    overall: 'excellent' | 'good' | 'poor' | 'critical';
    qualityDescription: string;
    recommendations: string[];
  };
  brickEconomy: {
    connected: boolean;
    message: string;
  };
  brickLink: {
    connected: boolean;
    message: string;
  };
}

export default function Marketplace() {
  const { marketListings, isLoadingMarketplace } = useApp();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTheme, setSelectedTheme] = useState<string>("");
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showDetailedDescriptionsOnly, setShowDetailedDescriptionsOnly] = useState(false);

  // Fetch API status for transparency
  const { data: apiStatus } = useQuery<ApiStatus>({
    queryKey: ['/api/pricing/status'],
    refetchInterval: 60000,
  });

  // Get unique themes from listings
  const uniqueThemes = marketListings.length > 0
    ? ["All", ...Array.from(new Set(marketListings.map(listing => listing.legoSet.theme)))]
    : ["All"];

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedTheme("");
    setMinPrice(0);
    setMaxPrice(0);
    setSelectedStatuses([]);
    setShowDetailedDescriptionsOnly(false);
  };

  // Filter listings
  const filteredListings = marketListings.filter(listing => {
    const matchesSearch = searchQuery === "" || 
      listing.legoSet.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      listing.legoSet.setNumber.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesTheme = selectedTheme === "" || listing.legoSet.theme === selectedTheme;
    
    const matchesPrice = 
      (minPrice === 0 || listing.price >= minPrice) && 
      (maxPrice === 0 || listing.price <= maxPrice);
    
    const matchesStatus = 
      selectedStatuses.length === 0 || 
      selectedStatuses.includes(listing.condition) || 
      (selectedStatuses.includes("Retired") && listing.legoSet.isRetired);
    
    // Check if listing has a detailed description (more than 30 characters)
    const hasDetailedDescription = !showDetailedDescriptionsOnly || 
      (listing.description && listing.description.length > 30);
    
    return matchesSearch && matchesTheme && matchesPrice && matchesStatus && hasDetailedDescription;
  });

  return (
    <div className="container mx-auto">
      <div className="mb-6">
        {/* API Integration Info Summary Card */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-2xl">
                <span>Marketplace</span>
                <Badge variant="outline" className="ml-2">BETA</Badge>
              </CardTitle>
            </div>
            <CardDescription className="flex items-center">
              <Database className="h-3 w-3 mr-2" />
              {apiStatus && apiStatus.brickLink.connected && apiStatus.brickEconomy.connected ? (
                <span>Pricing data from BrickLink marketplace and Brick Economy</span>
              ) : apiStatus && apiStatus.brickEconomy.connected ? (
                <span>Pricing data from Brick Economy (BrickLink marketplace data unavailable)</span>
              ) : (
                <span>Limited pricing data available - some sources offline</span>
              )}
            </CardDescription>
          </CardHeader>
        </Card>

        {/* Data Quality Warning */}
        {apiStatus && !apiStatus.brickLink.connected && (
          <Alert className="mb-6 border-amber-500 bg-amber-50" data-testid="alert-marketplace-data-quality">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <AlertTitle className="text-amber-900 font-semibold">Marketplace Data Limitations</AlertTitle>
            <AlertDescription className="text-amber-800">
              <p className="mb-2">
                BrickLink marketplace data is currently unavailable. Seller asking prices may not reflect current market values. We recommend verifying prices on BrickLink before purchasing.
              </p>
              <p className="text-sm">
                <Link href="/admin/api-diagnostics">
                  <span className="underline cursor-pointer font-medium">View API diagnostics</span>
                </Link>
              </p>
            </AlertDescription>
          </Alert>
        )}
        
        {/* Main content tabs: Browse & Help Center */}
        <Tabs defaultValue="browse" className="mb-6">
          <TabsList className="mb-6 bg-white">
            <TabsTrigger value="browse" className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              Browse Listings
            </TabsTrigger>
            <TabsTrigger value="help" className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4" />
              Help Center
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="help" className="pt-4">
            <PaymentHelpCard />
          </TabsContent>
          
          <TabsContent value="browse">
        
        {/* Mobile filter toggle */}
        <div className="lg:hidden mb-4">
          <Button 
            onClick={() => setShowMobileFilters(!showMobileFilters)}
            variant="outline"
            className="w-full flex items-center justify-between"
          >
            <span>Filters ({filteredListings.length} results)</span>
            {showMobileFilters ? 
              <ChevronUp className="h-4 w-4 ml-2" /> : 
              <ChevronDown className="h-4 w-4 ml-2" />
            }
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Filters sidebar - both mobile and desktop */}
          <div className={`lg:col-span-1 ${showMobileFilters ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-white rounded-xl shadow-sm p-5 lg:sticky lg:top-20">
              <h2 className="font-bold text-lg mb-4">Filters</h2>
              
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Search</label>
                <div className="relative">
                  <Input
                    type="text"
                    placeholder="Search listings..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
                </div>
              </div>
              
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Theme</label>
                <select 
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:ring-2 focus:ring-accent focus:border-accent focus:outline-none"
                  value={selectedTheme}
                  onChange={(e) => setSelectedTheme(e.target.value)}
                >
                  <option value="">All Themes</option>
                  {uniqueThemes.filter(t => t !== "All").map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Price Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    placeholder="Min"
                    min={0}
                    value={minPrice === 0 ? "" : minPrice}
                    onChange={(e) => setMinPrice(Number(e.target.value))}
                  />
                  <Input
                    type="number"
                    placeholder="Max"
                    min={0}
                    value={maxPrice === 0 ? "" : maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                  />
                </div>
              </div>
              
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Status</label>
                <div className="space-y-2">
                  {["New", "Used", "Retired", "Hot Deal"].map((status) => (
                    <div key={status} className="flex items-center">
                      <Checkbox
                        id={`status-${status}`}
                        checked={selectedStatuses.includes(status)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedStatuses([...selectedStatuses, status]);
                          } else {
                            setSelectedStatuses(selectedStatuses.filter(s => s !== status));
                          }
                        }}
                      />
                      <label
                        htmlFor={`status-${status}`}
                        className="ml-2 text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                      >
                        {status}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Features</label>
                <div className="space-y-2">
                  <div className="flex items-center">
                    <Checkbox
                      id="detailed-description"
                      checked={showDetailedDescriptionsOnly}
                      onCheckedChange={(checked) => {
                        setShowDetailedDescriptionsOnly(!!checked);
                      }}
                    />
                    <label
                      htmlFor="detailed-description"
                      className="ml-2 text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      Detailed Descriptions
                    </label>
                  </div>
                  <div className="text-xs text-neutral-500 ml-6">
                    Only show listings with thorough condition details
                  </div>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  variant="outline"
                  className="w-full sm:w-1/2"
                  onClick={() => resetFilters()}
                >
                  Reset
                </Button>
                <Button
                  className="w-full sm:w-1/2 bg-red-600 hover:bg-red-700 text-white"
                  onClick={() => setShowMobileFilters(false)}
                >
                  Apply Filters
                </Button>
              </div>
            </div>
          </div>
          
          {/* Listings */}
          <div className={`lg:col-span-3 ${showMobileFilters ? 'hidden lg:block' : 'block'}`}>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-2">
              <h2 className="text-lg font-semibold">
                {filteredListings.length} Available Listings
              </h2>
              <select className="w-full sm:w-auto bg-neutral-200 rounded-lg px-3 py-1 text-neutral-500 outline-none focus:ring-1 focus:ring-accent text-sm">
                <option>Latest</option>
                <option>Price: Low to High</option>
                <option>Price: High to Low</option>
                <option>Most Popular</option>
              </select>
            </div>
            
            {isLoadingMarketplace ? (
              <div className="flex flex-wrap justify-center md:justify-start gap-5">
                {Array(6).fill(0).map((_, index) => (
                  <Card key={index} className="w-[90vw] max-w-[95vw] sm:w-[46%] md:w-[31%] xl:w-[23%]">
                    <Skeleton className="h-64 w-full" />
                    <CardContent className="p-4">
                      <Skeleton className="h-4 w-3/4 mb-2" />
                      <Skeleton className="h-4 w-1/2 mb-4" />
                      <Skeleton className="h-8 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                <h3 className="text-lg font-medium mb-2">No listings found</h3>
                <p className="text-neutral-500">Try adjusting your filters to find what you're looking for.</p>
              </div>
            ) : (
              <div className="flex flex-wrap justify-center md:justify-start gap-5">
                {filteredListings.map((listing) => (
                  <div key={listing.id} className="flex-none max-w-full sm:max-w-[46%] md:max-w-[31%] xl:max-w-[23%]">
                    <MarketplaceListing listing={listing} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
