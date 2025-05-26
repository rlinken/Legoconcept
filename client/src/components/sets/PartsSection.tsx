import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Package } from "lucide-react";

interface PartsSectionProps {
  setNumber: string;
}

export function PartsSection({ setNumber }: PartsSectionProps) {
  const [activePartsFilter, setActivePartsFilter] = useState('all');
  
  // Fetch parts data from Rebrickable API
  const { data: parts = [], isLoading: isLoadingParts } = useQuery<any[]>({
    queryKey: [`/api/parts/${setNumber}`],
    enabled: !!setNumber,
  });

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button 
          variant={activePartsFilter === 'all' ? "default" : "outline"} 
          size="sm"
          onClick={() => setActivePartsFilter('all')}
        >
          All Parts
        </Button>
        <Button 
          variant={activePartsFilter === 'rare' ? "default" : "outline"} 
          size="sm"
          onClick={() => setActivePartsFilter('rare')}
        >
          Rare Parts
        </Button>
        <Button 
          variant={activePartsFilter === 'common' ? "default" : "outline"} 
          size="sm"
          onClick={() => setActivePartsFilter('common')}
        >
          Common Parts
        </Button>
      </div>
      
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 mt-4">
        {isLoadingParts ? (
          // Loading skeleton
          [...Array(12)].map((_, i) => (
            <div key={i} className="border rounded p-2 flex flex-col items-center">
              <Skeleton className="w-16 h-16 rounded mb-2" />
              <Skeleton className="w-16 h-4 mb-1" />
              <Skeleton className="w-8 h-3" />
            </div>
          ))
        ) : parts.length === 0 ? (
          // No parts data available
          <div className="col-span-full text-center py-8">
            <div className="text-neutral-400 mb-2">
              <Package className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>No parts data available for this set</p>
            </div>
            <p className="text-sm text-neutral-500">
              We're working on expanding our parts database.
            </p>
          </div>
        ) : (
          // Filter parts according to the selected filter
          parts
            .filter(part => {
              if (activePartsFilter === 'all') return true;
              if (activePartsFilter === 'rare') return part.rarity === 'Rare';
              if (activePartsFilter === 'common') return part.rarity === 'Common';
              return true;
            })
            .map((part, i) => (
              <div key={part.id || i} className="border rounded p-2 flex flex-col items-center">
                <div className="w-16 h-16 bg-neutral-50 rounded flex items-center justify-center mb-2 overflow-hidden">
                  {part.imageUrl ? (
                    <img 
                      src={part.imageUrl} 
                      alt={part.name} 
                      className="max-w-full max-h-full object-contain"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.onerror = null;
                        target.src = `https://placehold.co/300x300/f8fafc/94a3b8?text=${part.partNumber}`;
                      }}
                    />
                  ) : (
                    <Package className="w-8 h-8 text-neutral-300" />
                  )}
                </div>
                <div className="text-xs text-center font-medium truncate w-full" title={part.name}>
                  {part.name || `Part #${part.partNumber}`}
                </div>
                <div className="text-xs text-neutral-500">
                  x{part.quantity} 
                  {part.colorName && <span className="ml-1">({part.colorName})</span>}
                </div>
                {part.rarity && part.rarity !== 'Common' && (
                  <Badge variant="outline" className={`mt-1 text-[10px] py-0 h-4 ${
                    part.rarity === 'Rare' ? 'bg-orange-50 text-orange-600 border-orange-200' :
                    'bg-blue-50 text-blue-600 border-blue-200'
                  }`}>
                    {part.rarity}
                  </Badge>
                )}
              </div>
            ))
        )}
      </div>
    </div>
  );
}