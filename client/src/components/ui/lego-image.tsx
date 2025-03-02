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
  
  // Size classes mapping - significantly increased sizes
  const sizeClasses = {
    sm: "w-20 h-20",
    md: "w-36 h-36",
    lg: "w-full h-full max-w-full"
  };
  
  // Default LEGO brick SVG component - stacked blocks like the empty state image
  const DefaultLegoImage = () => (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 100 100" 
      className={`w-full h-full p-2 bg-neutral-100 ${className}`}
      fill="none"
    >
      {/* Red stacked blocks logo */}
      <g transform="translate(25, 25) scale(0.5)">
        {/* First cube (bottom left) */}
        <polygon points="0,35 30,15 60,35 30,55" fill="#e11d48" stroke="#be123c" strokeWidth="1" />
        <polygon points="0,35 0,65 30,85 30,55" fill="#be123c" stroke="#9f1239" strokeWidth="1" />
        <polygon points="30,55 30,85 60,65 60,35" fill="#9f1239" stroke="#881337" strokeWidth="1" />
        
        {/* Second cube (top middle) */}
        <polygon points="30,15 60,-5 90,15 60,35" fill="#e11d48" stroke="#be123c" strokeWidth="1" />
        <polygon points="30,15 30,45 60,65 60,35" fill="#be123c" stroke="#9f1239" strokeWidth="1" />
        <polygon points="60,35 60,65 90,45 90,15" fill="#9f1239" stroke="#881337" strokeWidth="1" />
        
        {/* Third cube (bottom right) */}
        <polygon points="60,35 90,15 120,35 90,55" fill="#e11d48" stroke="#be123c" strokeWidth="1" />
        <polygon points="60,35 60,65 90,85 90,55" fill="#be123c" stroke="#9f1239" strokeWidth="1" />
        <polygon points="90,55 90,85 120,65 120,35" fill="#9f1239" stroke="#881337" strokeWidth="1" />
      </g>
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