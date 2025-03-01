import { TrendingSet } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { LegoImage } from "@/components/ui/lego-image";

interface TrendItemProps {
  set: TrendingSet;
}

export function TrendItem({ set }: TrendItemProps) {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg hover:bg-neutral-50 transition-colors">
      <div className="flex items-center space-x-3">
        <LegoImage 
          src={set.imageUrl} 
          alt={set.name} 
          setNumber={set.setNumber}
          size="sm"
        />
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
