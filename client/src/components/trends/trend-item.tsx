import { TrendingSet } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { useState, useEffect } from "react";

interface TrendItemProps {
  set: TrendingSet;
}

export function TrendItem({ set }: TrendItemProps) {
  const [imgSrc, setImgSrc] = useState<string>(set.imageUrl);
  const [imgLoaded, setImgLoaded] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);

  // Pre-load the default SVG to ensure it's ready if needed
  useEffect(() => {
    const preloadImage = new Image();
    preloadImage.src = "/static/default-lego-image.svg";
  }, []);

  // Handle image error fallback chain
  const handleImageError = () => {
    if (!imgError) {
      // If this is the first error, try BrickLink
      setImgError(true);
      const setNumber = set.setNumber.split('-')[0]; // Remove suffix
      setImgSrc(`https://img.bricklink.com/ItemImage/SN/0/${setNumber}.png`);
    } else {
      // If we already tried BrickLink, use default image
      setImgSrc("/static/default-lego-image.svg");
    }
  };

  return (
    <div className="flex items-center justify-between p-3 rounded-lg hover:bg-neutral-50 transition-colors">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded overflow-hidden flex-shrink-0 bg-neutral-100 relative">
          {/* Show skeleton loader until image loads */}
          {!imgLoaded && (
            <div className="absolute inset-0 animate-pulse bg-neutral-200 rounded"></div>
          )}
          <img 
            src={imgSrc} 
            alt={set.name} 
            loading="lazy"
            className={`w-full h-full object-cover transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setImgLoaded(true)}
            onError={handleImageError}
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
