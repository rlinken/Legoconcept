import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { LegoSet } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice, formatDate } from "@/lib/utils";
import { 
  Package, Star, TrendingUp, BarChart2, History, AlertCircle 
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Import our new components
import { MarketDataSection } from "@/components/sets/MarketDataSection";
import { PartsSection } from "@/components/sets/PartsSection";
import { MinifiguresSection } from "@/components/sets/MinifiguresSection";

interface SetDetailsTabsProps {
  set: LegoSet;
  marketData: any;
  isLoadingMarketData: boolean;
}

export function SetDetailsTabs({ set, marketData, isLoadingMarketData }: SetDetailsTabsProps) {
  const [hasMinifigures, setHasMinifigures] = useState(false);

  // Fetch minifigures to determine if the set has any
  const { data: minifiguresData } = useQuery<{count: number, minifigures: any[]}>({
    queryKey: [`/api/minifigures/${set?.setNumber}`],
    enabled: !!set?.setNumber,
  });
  
  // Check if set has minifigures based on API response or theme
  useEffect(() => {
    const minifigures = minifiguresData?.minifigures || [];
    
    if (minifigures && minifigures.length > 0) {
      // We have actual minifigure data
      setHasMinifigures(true);
    } else if (set) {
      // Fallback to theme-based detection if API returned no results
      // Certain themes almost always include minifigures
      const minifigThemes = [
        'Star Wars', 'City', 'Harry Potter', 'Marvel', 'DC', 
        'Ninjago', 'Friends', 'Disney', 'Castle', 'Minecraft',
        'Indiana Jones', 'Lord of the Rings', 'Pirates',
        'Super Heroes', 'Creator Expert', 'Ideas'
      ];
      
      // Technic, Architecture rarely have minifigures
      const nonMinifigThemes = ['Technic', 'Architecture', 'Art'];
      
      if (minifigThemes.some(theme => set.theme.includes(theme))) {
        setHasMinifigures(true);
      } else if (nonMinifigThemes.some(theme => set.theme.includes(theme))) {
        setHasMinifigures(false);
      } else {
        // Default to showing tab based on piece count - sets with more pieces likely have minifigs
        setHasMinifigures(set.pieceCount > 100);
      }
    }
  }, [set, minifiguresData]);

  return (
    <div className="bg-white rounded-lg shadow-sm mt-4 sm:mt-6">
      <Tabs defaultValue="details" className="w-full">
        <TabsList className="grid w-full grid-cols-3 lg:grid-cols-4 p-0 h-auto border-b rounded-none">
          <TabsTrigger value="details" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
            Details
          </TabsTrigger>
          <TabsTrigger value="parts" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
            Parts
          </TabsTrigger>
          {hasMinifigures && (
            <TabsTrigger value="minifigures" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
              Minifigures
            </TabsTrigger>
          )}
          <TabsTrigger value="market-data" className="py-3 rounded-none data-[state=active]:border-b-2 border-primary">
            Market Analytics
          </TabsTrigger>
        </TabsList>
        
        {/* Set Details Tab */}
        <TabsContent value="details" className="p-4 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-semibold mb-4">Set Information</h3>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="font-medium text-neutral-500">Set Number</dt>
                <dd>{set.setNumber}</dd>
                
                <dt className="font-medium text-neutral-500">Release Year</dt>
                <dd>{set.releaseYear}</dd>
                
                <dt className="font-medium text-neutral-500">Theme</dt>
                <dd>{set.theme}</dd>
                
                <dt className="font-medium text-neutral-500">Pieces</dt>
                <dd>{set.pieceCount}</dd>
                
                <dt className="font-medium text-neutral-500">Status</dt>
                <dd>{set.isRetired ? "Retired" : "Active"}</dd>
                
                {/* Add BrickLink data if available */}
                {marketData?.setDetails?.weight && (
                  <>
                    <dt className="font-medium text-neutral-500">Weight</dt>
                    <dd>{marketData.setDetails.weight}g</dd>
                  </>
                )}
                
                {marketData?.setDetails?.dimensions && (
                  <>
                    <dt className="font-medium text-neutral-500">Dimensions</dt>
                    <dd>
                      {marketData.setDetails.dimensions.x} x {marketData.setDetails.dimensions.y} x {marketData.setDetails.dimensions.z} cm
                    </dd>
                  </>
                )}
              </dl>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold mb-4">Investment Information</h3>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="font-medium text-neutral-500">Original Retail</dt>
                <dd>{formatPrice(set.retailPrice || 0)}</dd>
                
                <dt className="font-medium text-neutral-500">Current Value</dt>
                <dd className="font-semibold">
                  {marketData?.priceGuide?.newAvg 
                    ? formatPrice(marketData.priceGuide.newAvg)
                    : formatPrice(set.currentValue)}
                </dd>
                
                <dt className="font-medium text-neutral-500">Price Trend</dt>
                <dd className={
                  marketData?.marketMetrics?.priceTrend?.includes('Upward') 
                    ? "text-green-600" 
                    : marketData?.marketMetrics?.priceTrend?.includes('Downward')
                      ? "text-red-600"
                      : "text-yellow-600"
                }>
                  {marketData?.marketMetrics?.priceTrend || "Unknown"}
                </dd>
                
                <dt className="font-medium text-neutral-500">Investment Rating</dt>
                <dd className="flex items-center">
                  {[1, 2, 3, 4, 5].map((star) => {
                    // Calculate rating based on trend and retirement status
                    const rating = 
                      marketData?.marketMetrics?.priceTrend?.includes('Strong Upward') ? 5 :
                      marketData?.marketMetrics?.priceTrend?.includes('Moderate Upward') ? 4 :
                      marketData?.marketMetrics?.priceTrend?.includes('Stable') ? 3 :
                      marketData?.marketMetrics?.priceTrend?.includes('Moderate Downward') ? 2 : 
                      1;
                      
                    return (
                      <Star 
                        key={star}
                        className={`h-4 w-4 ${
                          star <= rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
                        }`}
                      />
                    );
                  })}
                </dd>
              </dl>
              
              {marketData?.marketMetrics?.projections && (
                <div className="mt-6">
                  <h4 className="text-sm font-semibold mb-2">Value Projections</h4>
                  <dl className="grid grid-cols-3 gap-2 text-sm">
                    <div className="bg-muted rounded-md p-2">
                      <dt className="text-xs text-neutral-500">3 Month</dt>
                      <dd className="font-semibold">
                        {formatPrice(marketData.marketMetrics.projections.threeMonth)}
                      </dd>
                    </div>
                    <div className="bg-muted rounded-md p-2">
                      <dt className="text-xs text-neutral-500">6 Month</dt>
                      <dd className="font-semibold">
                        {formatPrice(marketData.marketMetrics.projections.sixMonth)}
                      </dd>
                    </div>
                    <div className="bg-muted rounded-md p-2">
                      <dt className="text-xs text-neutral-500">1 Year</dt>
                      <dd className="font-semibold">
                        {formatPrice(marketData.marketMetrics.projections.oneYear)}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          </div>
          
          {/* Show related sets if available */}
          {marketData?.setDetails?.relatedSets && marketData.setDetails.relatedSets.length > 0 && (
            <div className="mt-8">
              <h3 className="text-lg font-semibold mb-4">Related Sets</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {marketData.setDetails.relatedSets.map((relatedSet: any) => (
                  <Card key={relatedSet.setNumber} className="overflow-hidden">
                    <div className="h-32 bg-gray-100 flex items-center justify-center p-2">
                      <img 
                        src={relatedSet.imageUrl || `https://placehold.co/300x300?text=${relatedSet.setNumber}`}
                        alt={relatedSet.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <CardContent className="p-3">
                      <h4 className="text-sm font-medium line-clamp-2">{relatedSet.name}</h4>
                      <p className="text-xs text-neutral-500 mt-1">{relatedSet.setNumber}</p>
                      <Badge className="mt-2 text-xs">{relatedSet.relationshipType}</Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
        
        {/* Parts Tab */}
        <TabsContent value="parts" className="p-4 sm:p-6">
          <PartsSection setNumber={set.setNumber} />
        </TabsContent>
        
        {/* Minifigures Tab */}
        {hasMinifigures && (
          <TabsContent value="minifigures" className="p-4 sm:p-6">
            <MinifiguresSection setNumber={set.setNumber} />
          </TabsContent>
        )}
        
        {/* Market Data Tab */}
        <TabsContent value="market-data" className="p-4 sm:p-6">
          <MarketDataSection 
            setNumber={set.setNumber}
            setData={set}
            marketData={marketData}
            isLoading={isLoadingMarketData}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}