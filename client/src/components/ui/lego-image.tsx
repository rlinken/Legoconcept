import { useState } from "react";

interface LegoImageProps {
  src: string;
  alt: string;
  setNumber: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * A component that displays a LEGO set image with built-in fallbacks.
 * If the primary image fails, it tries to load from BrickLink,
 * and if that fails, it shows a LEGO brick SVG.
 */
export function LegoImage({ src, alt, setNumber, className = "", size = "md" }: LegoImageProps) {
  const [showDefaultImage, setShowDefaultImage] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  // Get base set number without any suffix (e.g., "71043-1" -> "71043")
  const baseSetNumber = setNumber.split('-')[0];
  
  // Size classes mapping
  const sizeClasses = {
    sm: "w-10 h-10",
    md: "w-16 h-16",
    lg: "w-full h-full max-w-md"
  };
  
  // Default LEGO brick SVG component
  const DefaultLegoImage = () => (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 100 100" 
      className={`w-full h-full p-2 bg-neutral-100 ${className}`}
      fill="none"
      stroke="currentColor"
    >
      <rect x="20" y="30" width="60" height="30" rx="3" fill="#e5e5e5" stroke="#d4d4d4" />
      <rect x="30" y="20" width="15" height="10" rx="2" fill="#f5f5f5" stroke="#d4d4d4" />
      <rect x="55" y="20" width="15" height="10" rx="2" fill="#f5f5f5" stroke="#d4d4d4" />
      <text x="50" y="70" textAnchor="middle" fontSize="10" fill="#a3a3a3">LEGO</text>
    </svg>
  );

  return (
    <div className={`overflow-hidden rounded bg-neutral-100 relative ${sizeClasses[size]}`}>
      {/* Show skeleton loader while loading */}
      {!imgLoaded && !showDefaultImage && (
        <div className="absolute inset-0 animate-pulse bg-neutral-200 rounded"></div>
      )}
      
      {/* Show default image or attempt to load the provided image */}
      {showDefaultImage ? (
        <DefaultLegoImage />
      ) : (
        <img 
          src={src} 
          alt={alt} 
          loading="lazy"
          className={`w-full h-full object-cover transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'} ${className}`}
          onLoad={() => setImgLoaded(true)}
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            
            // Try BrickLink as fallback
            target.onerror = () => {
              // If BrickLink fails too, show default SVG
              setShowDefaultImage(true);
            };
            
            // Try BrickLink image
            target.src = `https://img.bricklink.com/ItemImage/SN/0/${baseSetNumber}.png`;
          }}
        />
      )}
    </div>
  );
}