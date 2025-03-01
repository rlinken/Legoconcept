import { TrendingSet } from "@/lib/types";
import { formatPrice } from "@/lib/utils";

interface TrendItemProps {
  set: TrendingSet;
}

export function TrendItem({ set }: TrendItemProps) {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg hover:bg-neutral-50 transition-colors">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded overflow-hidden flex-shrink-0">
          <img 
            src={set.imageUrl} 
            alt={set.name} 
            className="w-full h-full object-cover"
            onError={(e) => {
              // If image fails to load, try to fetch from BrickLink
              const target = e.target as HTMLImageElement;
              target.onerror = null; // Prevent infinite callback loop
              
              // Try to load from a fallback URL based on set number
              const setNumber = set.setNumber.split('-')[0]; // Remove suffix
              target.src = `https://img.bricklink.com/ItemImage/SN/0/${setNumber}.png`;
              
              // If that fails too, show our custom default lego image
              target.onerror = () => {
                target.src = "/static/default-lego-image.svg";
              };
            }}
          />
        </div>
        <div>
          <div className="font-medium">{set.name}</div>
          <div className="text-xs text-neutral-500">Set #{set.setNumber}</div>
        </div>
      </div>
      <div className="text-center">
        <div className="font-medium">{formatPrice(set.currentValue)}</div>
        <div className="text-sm text-green-600">+{set.growth.toFixed(1)}%</div>
      </div>
    </div>
  );
}
