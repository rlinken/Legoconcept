import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

// Collection of minifigure head URLs
const MINIFIGURE_HEADS = [
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb1493.png", // Classic Smiley
  "https://img.bricklink.com/ItemImage/PN/11/3626cpb1398.png", // Happy Face with Freckles
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb1564.png", // Surprised Face
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb1741.png", // Grin with White Pupils
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb1515.png", // Female with Pink Lips
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb1113.png", // Smile with Open Mouth
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb2493.png", // Glasses with Brown Eyebrows
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb2570.png", // Male with Beard
  "https://img.bricklink.com/ItemImage/PN/90/3626cpb2420.png", // Pirate Head with Bandana
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb2672.png", // Female with Red Lips and Eyelashes
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb0984.png", // Hero with Confident Grin
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb2673.png", // Male with Beard and Glasses
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb0983.png", // Brown Headband and Determined Expression
  "https://img.bricklink.com/ItemImage/PN/11/3626cpb2585.png", // Yellow with Light Blue Glasses
  "https://img.bricklink.com/ItemImage/PN/3/3626cpb1815.png", // Face with Black Eyebrows and Smile
];

// Simple function to generate a pseudorandom number from a string
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

interface LegoAvatarProps {
  name?: string | null;
  username?: string | null;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  fallback?: React.ReactNode;
}

export function LegoAvatar({ 
  name, 
  username, 
  src, 
  size = "md", 
  className = "",
  fallback
}: LegoAvatarProps) {
  // Either use provided image or get a deterministic random minifigure head based on username
  const userIdentifier = username || name || "user";
  
  // Get a fixed minifigure head for this user
  const headIndex = hashString(userIdentifier) % MINIFIGURE_HEADS.length;
  const minifigureHead = MINIFIGURE_HEADS[headIndex];
  
  // Set the size class based on the size prop
  const sizeClasses = {
    sm: "h-8 w-8",
    md: "h-10 w-10",
    lg: "h-12 w-12",
    xl: "h-16 w-16"
  };
  
  // Default initials as fallback text
  const initials = fallback || ((name || username) ? 
    (name || username)?.split(' ')[0].charAt(0).toUpperCase() : 'U');

  return (
    <div className={`${sizeClasses[size]} ${className} rounded-full overflow-hidden relative flex items-center justify-center bg-yellow-300`}>
      {src ? (
        <img src={src} alt={name || username || "User"} className="w-full h-full object-cover" />
      ) : (
        <img 
          src={minifigureHead} 
          alt={name || username || "User"} 
          className="p-1 object-contain h-full w-full"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
            // Show fallback
            const parent = target.parentElement;
            if (parent) {
              const fallbackEl = document.createElement('div');
              fallbackEl.className = 'bg-yellow-300 text-yellow-800 font-bold w-full h-full flex items-center justify-center';
              fallbackEl.textContent = typeof initials === 'string' ? initials : 'U';
              parent.appendChild(fallbackEl);
            }
          }}
        />
      )}
    </div>
  );
}