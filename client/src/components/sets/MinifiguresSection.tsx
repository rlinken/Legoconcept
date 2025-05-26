import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

interface MinifiguresSectionProps {
  setNumber: string;
}

export function MinifiguresSection({ setNumber }: MinifiguresSectionProps) {
  // Fetch minifigures from Rebrickable API
  const { data: minifiguresData, isLoading: isLoadingMinifigures } = useQuery<{count: number, minifigures: any[]}>({
    queryKey: [`/api/minifigures/${setNumber}`],
    enabled: !!setNumber,
  });
  
  // Extract minifigures array from the response or use empty array as fallback
  const minifigures = minifiguresData?.minifigures || [];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
      {isLoadingMinifigures ? (
        // Loading skeleton
        [...Array(4)].map((_, i) => (
          <div key={i} className="border rounded-lg p-3 flex flex-col items-center">
            <Skeleton className="w-24 h-24 rounded-md mb-2" />
            <Skeleton className="w-32 h-5 mb-1" />
            <Skeleton className="w-20 h-4" />
          </div>
        ))
      ) : minifigures.length > 0 ? (
        minifigures.map((minifig: any, index: number) => (
          <div key={minifig.id || index} className="border rounded-lg p-3 flex flex-col items-center">
            <div className="w-24 h-24 bg-neutral-50 rounded-md flex items-center justify-center mb-2">
              <img 
                src={minifig.imageUrl || minifig.set_img_url || 'https://placehold.co/200x200?text=Minifigure'} 
                alt={minifig.name}
                className="max-w-[90%] max-h-[90%] object-contain"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.onerror = null;
                  target.src = 'https://placehold.co/200x200?text=Minifigure';
                }}
              />
            </div>
            <h4 className="text-sm font-medium text-center">{minifig.name}</h4>
            <p className="text-xs text-neutral-500 mt-1">
              Parts: {minifig.numParts || minifig.num_parts || 0}
            </p>
          </div>
        ))
      ) : (
        <div className="col-span-full flex flex-col items-center justify-center p-8">
          <p className="text-neutral-500">No minifigures data available</p>
        </div>
      )}
    </div>
  );
}