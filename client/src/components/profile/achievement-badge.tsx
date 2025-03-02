import { useState } from "react";
import { 
  Trophy,
  TrendingUp, 
  Zap, 
  Award, 
  Star,
  HelpCircle
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface AchievementBadgeProps {
  id: string;
  type: "collection_size" | "value" | "roi" | "rarity" | "theme_complete";
  title: string;
  description: string;
  value: string | number;
  unlocked: boolean;
  progress?: number; // Progress as a percentage (0-100)
  nearCompletion?: boolean; // Whether the user is close to achieving this milestone
  className?: string;
}

export function AchievementBadge({ 
  id, 
  type, 
  title, 
  description, 
  value, 
  unlocked, 
  progress = 0, 
  nearCompletion = false,
  className 
}: AchievementBadgeProps) {
  const [isHovered, setIsHovered] = useState(false);
  
  // Determine icon based on badge type
  const getBadgeIcon = () => {
    switch (type) {
      case "collection_size":
        return <Trophy className="h-5 w-5" />;
      case "value":
        return <TrendingUp className="h-5 w-5" />;
      case "roi":
        return <Zap className="h-5 w-5" />;
      case "rarity":
        return <Award className="h-5 w-5" />;
      case "theme_complete":
        return <Star className="h-5 w-5" />;
      default:
        return <HelpCircle className="h-5 w-5" />;
    }
  };
  
  // Determine background and border colors based on badge type
  const getBadgeColors = () => {
    if (!unlocked) {
      return {
        bg: "bg-gray-100 dark:bg-gray-800",
        border: "border-gray-200 dark:border-gray-700",
        text: "text-gray-400 dark:text-gray-500"
      };
    }
    
    switch (type) {
      case "collection_size":
        return {
          bg: "bg-amber-50 dark:bg-amber-950",
          border: "border-amber-200 dark:border-amber-800",
          text: "text-amber-600 dark:text-amber-400"
        };
      case "value":
        return {
          bg: "bg-emerald-50 dark:bg-emerald-950",
          border: "border-emerald-200 dark:border-emerald-800",
          text: "text-emerald-600 dark:text-emerald-400"
        };
      case "roi":
        return {
          bg: "bg-blue-50 dark:bg-blue-950",
          border: "border-blue-200 dark:border-blue-800",
          text: "text-blue-600 dark:text-blue-400"
        };
      case "rarity":
        return {
          bg: "bg-purple-50 dark:bg-purple-950",
          border: "border-purple-200 dark:border-purple-800",
          text: "text-purple-600 dark:text-purple-400"
        };
      case "theme_complete":
        return {
          bg: "bg-red-50 dark:bg-red-950",
          border: "border-red-200 dark:border-red-800",
          text: "text-red-600 dark:text-red-400"
        };
      default:
        return {
          bg: "bg-gray-50 dark:bg-gray-800",
          border: "border-gray-200 dark:border-gray-700",
          text: "text-gray-600 dark:text-gray-400"
        };
    }
  };
  
  const colors = getBadgeColors();
  
  // Determine if we should show the progress indicator
  const showProgress = !unlocked && progress > 0;
  
  // Determine if we should show the "almost there" indicator
  const showNearCompletion = !unlocked && nearCompletion;
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div 
            className={cn(
              "flex flex-col items-center justify-center w-16 h-16 rounded-lg border-2 transition-all duration-200 relative",
              colors.bg,
              colors.border,
              colors.text,
              !unlocked && !nearCompletion && "opacity-50 saturate-0",
              !unlocked && nearCompletion && "opacity-80 saturate-50",
              isHovered && (unlocked || nearCompletion) && "scale-110 shadow-md",
              className
            )}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {getBadgeIcon()}
            <div className="text-xs font-semibold mt-1 text-center">
              {value}
            </div>
            
            {/* Show a pulsing dot for near-completion badges */}
            {showNearCompletion && (
              <div className="absolute top-0 right-0 -mt-1 -mr-1">
                <span className="flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                </span>
              </div>
            )}
            
            {/* Progress indicator */}
            {showProgress && (
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-200 dark:bg-gray-700 rounded-b-lg overflow-hidden">
                <div 
                  className="h-full bg-amber-400 dark:bg-amber-500" 
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs">{description}</div>
          
          {showProgress && (
            <div className="text-xs mt-1 text-amber-500 font-medium">
              Progress: {progress}% complete
            </div>
          )}
          
          {showNearCompletion && (
            <div className="text-xs mt-1 text-amber-500 font-medium animate-pulse">
              Almost there!
            </div>
          )}
          
          {!unlocked && !showProgress && !showNearCompletion && (
            <div className="text-xs mt-1 italic">Not yet unlocked</div>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}