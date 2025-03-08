import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface BrickProps {
  index: number;
  color?: string;
  delay: number;
  size: "sm" | "md" | "lg";
}

interface LegoLoadingAnimationProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  color?: string;
  className?: string;
}

// LEGO brick component that will animate in a stacking motion
const LegoBrick = ({ index, color, delay, size }: BrickProps) => {
  // Generate a random LEGO color if no specific color is provided
  const legoColors = [
    "#E3000B", // Red
    "#F8B404", // Yellow
    "#01A3Df", // Blue
    "#58AB41", // Green
    "#9C54A4", // Purple
    "#FFA3B5", // Pink
    "#FB6203", // Orange
  ];
  
  const brickColor = color || legoColors[index % legoColors.length];
  
  // Determine size dimensions based on the size prop
  const sizeClasses = {
    sm: "w-10 h-4 rounded-sm",
    md: "w-16 h-6 rounded-md",
    lg: "w-20 h-8 rounded-lg"
  };
  
  // Calculate the vertical position based on the index (stacked upward)
  const yOffset = {
    sm: -index * 8,
    md: -index * 12,
    lg: -index * 16
  };
  
  // Add studs to the brick (the little circular parts on top)
  const StudRow = ({ count }: { count: number }) => {
    return (
      <div className="absolute top-0 left-0 right-0 flex justify-center">
        {Array.from({ length: count }).map((_, i) => (
          <div 
            key={i}
            className={cn(
              "bg-white opacity-90 rounded-full absolute",
              {
                "w-2 h-2 top-[-4px]": size === "sm",
                "w-3 h-3 top-[-6px]": size === "md",
                "w-4 h-4 top-[-8px]": size === "lg"
              }
            )}
            style={{
              left: `${((i + 1) / (count + 1)) * 100}%`,
              transform: "translateX(-50%)"
            }}
          />
        ))}
      </div>
    );
  };
  
  // Number of studs for each size
  const studCount = {
    sm: 2,
    md: 4,
    lg: 6
  };
  
  return (
    <motion.div
      className={cn(
        "relative shadow-md", 
        sizeClasses[size]
      )}
      initial={{ 
        y: 100, 
        opacity: 0,
        rotate: index % 2 === 0 ? 10 : -10
      }}
      animate={{ 
        y: yOffset[size], 
        opacity: 1,
        rotate: 0
      }}
      exit={{ 
        y: -100, 
        opacity: 0,
        rotate: index % 2 === 0 ? -10 : 10,
        transition: { duration: 0.3 }
      }}
      transition={{ 
        delay: delay,
        type: "spring",
        damping: 12,
        stiffness: 100
      }}
      style={{ 
        backgroundColor: brickColor,
        zIndex: 10 - index
      }}
    >
      <StudRow count={studCount[size]} />
    </motion.div>
  );
};

export const LegoLoadingAnimation = ({ 
  size = "md", 
  text = "Loading...",
  color,
  className 
}: LegoLoadingAnimationProps) => {
  const [isVisible, setIsVisible] = useState(true);
  const [cycle, setCycle] = useState(0);
  
  // Create a cycle effect to re-render the animation every few seconds
  // This creates a continuous building effect
  useEffect(() => {
    const interval = setInterval(() => {
      setIsVisible(false);
      
      // Short timeout to ensure the exit animation completes
      setTimeout(() => {
        setCycle(prev => prev + 1);
        setIsVisible(true);
      }, 500);
    }, 5000);
    
    return () => clearInterval(interval);
  }, []);
  
  // Number of bricks to show based on size
  const brickCount = {
    sm: 3,
    md: 4,
    lg: 5
  };
  
  // Text size based on animation size
  const textClasses = {
    sm: "text-xs mt-5",
    md: "text-sm mt-7",
    lg: "text-base mt-9"
  };
  
  return (
    <div className={cn("flex flex-col items-center justify-center", className)}>
      <div className="relative flex justify-center items-end h-24">
        <AnimatePresence>
          {isVisible && (
            <>
              {Array.from({ length: brickCount[size] }).map((_, i) => (
                <LegoBrick 
                  key={`${cycle}-${i}`}
                  index={i} 
                  delay={i * 0.15} 
                  color={color}
                  size={size}
                />
              ))}
            </>
          )}
        </AnimatePresence>
      </div>
      
      {text && (
        <motion.div 
          className={cn(
            "text-center font-medium text-neutral-600",
            textClasses[size]
          )}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {text}
        </motion.div>
      )}
    </div>
  );
};