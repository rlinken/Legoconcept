import React from "react";
import { Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Seller verification level information
 */
export const SELLER_LEVELS = {
  ELITE: {
    name: "Verified Elite Seller",
    description: "Top-tier sellers with 50+ completed transactions and 4.8+ star rating",
    badge: "A+",
    bgColor: "bg-green-600",
    textColor: "text-green-700",
    badgeBg: "bg-green-100",
    hoverBg: "hover:bg-green-200",
    minTransactions: 50,
    minRating: 4.8
  },
  TRUSTED: {
    name: "Trusted Seller",
    description: "Established sellers with 20+ completed transactions and 4.5+ star rating",
    badge: "A",
    bgColor: "bg-blue-600",
    textColor: "text-blue-700",
    badgeBg: "bg-blue-100",
    hoverBg: "hover:bg-blue-200",
    minTransactions: 20,
    minRating: 4.5
  },
  VERIFIED: {
    name: "Verified Seller",
    description: "ID-verified sellers with 5+ completed transactions",
    badge: "B",
    bgColor: "bg-amber-500",
    textColor: "text-amber-700",
    badgeBg: "bg-amber-100",
    hoverBg: "hover:bg-amber-200",
    minTransactions: 5,
    minRating: 0
  },
  NEW: {
    name: "New Seller",
    description: "New to the platform with fewer than 5 completed sales",
    badge: "C",
    bgColor: "bg-neutral-400",
    textColor: "text-neutral-700",
    badgeBg: "bg-neutral-100",
    hoverBg: "hover:bg-neutral-200",
    minTransactions: 0,
    minRating: 0
  }
};

export interface SellerBadgeProps {
  level: keyof typeof SELLER_LEVELS;
  showTooltip?: boolean;
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

/**
 * Component that displays a seller verification badge
 */
export function SellerBadge({ 
  level, 
  showTooltip = true,
  size = "md",
  showIcon = true,
  className = "" 
}: SellerBadgeProps) {
  const sellerLevel = SELLER_LEVELS[level];
  
  const badgeContent = (
    <Badge 
      className={`
        ${sellerLevel.badgeBg} 
        ${sellerLevel.textColor} 
        ${sellerLevel.hoverBg}
        ${size === "sm" ? "text-xs py-0 px-1.5" : size === "lg" ? "text-sm py-1 px-3" : "text-xs py-0.5 px-2"}
        ${className}
      `}
    >
      {showIcon && <Shield className={size === "sm" ? "h-2.5 w-2.5 mr-0.5" : size === "lg" ? "h-3.5 w-3.5 mr-1.5" : "h-3 w-3 mr-1"} />}
      {sellerLevel.name}
    </Badge>
  );
  
  if (!showTooltip) {
    return badgeContent;
  }
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {badgeContent}
        </TooltipTrigger>
        <TooltipContent>
          <p className="text-xs">{sellerLevel.description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Determines the seller level based on transaction count and rating
 */
export function getSellerLevel(transactionCount: number, rating: number): keyof typeof SELLER_LEVELS {
  if (transactionCount >= SELLER_LEVELS.ELITE.minTransactions && rating >= SELLER_LEVELS.ELITE.minRating) {
    return "ELITE";
  } else if (transactionCount >= SELLER_LEVELS.TRUSTED.minTransactions && rating >= SELLER_LEVELS.TRUSTED.minRating) {
    return "TRUSTED";
  } else if (transactionCount >= SELLER_LEVELS.VERIFIED.minTransactions) {
    return "VERIFIED";
  } else {
    return "NEW";
  }
}

/**
 * Component that displays a seller verification badge icon (letter in circle without text)
 */
export function SellerBadgeIcon({ 
  level,
  showTooltip = true,
  size = "md",
  className = ""
}: Omit<SellerBadgeProps, "showIcon"> & { className?: string }) {
  const sellerLevel = SELLER_LEVELS[level];
  const dimensions = size === "sm" ? "h-4 w-4 text-[10px]" : size === "lg" ? "h-8 w-8 text-sm" : "h-6 w-6 text-xs";
  
  const badgeIcon = (
    <div className={`${sellerLevel.bgColor} rounded-full text-white flex items-center justify-center font-bold ${dimensions} ${className}`}>
      {sellerLevel.badge}
    </div>
  );
  
  if (!showTooltip) {
    return badgeIcon;
  }
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {badgeIcon}
        </TooltipTrigger>
        <TooltipContent>
          <p className="font-medium">{sellerLevel.name}</p>
          <p className="text-xs">{sellerLevel.description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}