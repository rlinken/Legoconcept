import { useEffect, useRef } from "react";
import { Trophy, Star, Award, TrendingUp, Zap, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import confetti from "canvas-confetti";
import { MilestoneType } from "@/hooks/use-collection-milestones";

interface MilestoneCelebrationProps {
  milestone: {
    type: "collection_size" | "value" | "roi" | "rarity" | "theme_complete";
    value: number | string;
    threshold: number | string;
    icon: "trophy" | "star" | "award" | "trending" | "zap";
    title: string;
    description: string;
  };
  onClose: () => void;
  autoClose?: boolean;
  autoCloseDelay?: number;
}

export function MilestoneCelebration({ 
  milestone, 
  onClose,
  autoClose = true,
  autoCloseDelay = 8000
}: MilestoneCelebrationProps) {
  const confettiRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    // Trigger confetti animation on mount
    if (confettiRef.current) {
      const { width, height, left, top } = confettiRef.current.getBoundingClientRect();
      const originX = (left + width / 2) / window.innerWidth;
      const originY = (top + height / 2) / window.innerHeight;
      
      // Create celebratory confetti
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { x: originX, y: originY },
        colors: ['#FFD700', '#FF4500', '#4169E1', '#32CD32', '#FF1493']
      });
    }
    
    // Auto close the celebration after delay if enabled
    let timeout: NodeJS.Timeout;
    if (autoClose) {
      timeout = setTimeout(onClose, autoCloseDelay);
    }
    
    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [onClose, autoClose, autoCloseDelay]);
  
  // Map icon types to Lucide components
  const getIcon = () => {
    switch (milestone.icon) {
      case 'trophy':
        return <Trophy className="h-8 w-8 text-yellow-500" />;
      case 'star':
        return <Star className="h-8 w-8 text-blue-500" />;
      case 'award':
        return <Award className="h-8 w-8 text-purple-500" />;
      case 'trending':
        return <TrendingUp className="h-8 w-8 text-green-500" />;
      case 'zap':
        return <Zap className="h-8 w-8 text-amber-500" />;
      default:
        return <Trophy className="h-8 w-8 text-yellow-500" />;
    }
  };
  
  // Get background color based on milestone type
  const getBackgroundColor = () => {
    switch (milestone.type) {
      case 'collection_size':
        return 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200';
      case 'value':
        return 'bg-gradient-to-br from-green-50 to-green-100 border-green-200';
      case 'roi':
        return 'bg-gradient-to-br from-amber-50 to-amber-100 border-amber-200';
      case 'rarity':
        return 'bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200';
      case 'theme_complete':
        return 'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200';
      default:
        return 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200';
    }
  };
  
  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <motion.div
          ref={confettiRef}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={{ type: "spring", bounce: 0.5 }}
          className={`relative max-w-md w-11/12 p-6 rounded-xl shadow-2xl border-2 ${getBackgroundColor()}`}
        >
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onClose}
            className="absolute right-2 top-2 text-neutral-500 hover:text-neutral-700 hover:bg-transparent"
          >
            <X className="h-5 w-5" />
          </Button>
          
          <div className="flex flex-col items-center text-center space-y-4">
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="p-3 rounded-full bg-white shadow-md"
            >
              {getIcon()}
            </motion.div>
            
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="space-y-2"
            >
              <h3 className="text-xl font-bold font-heading text-neutral-800">
                {milestone.title}
              </h3>
              
              <p className="text-neutral-600">
                {milestone.description}
              </p>
              
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.6, type: "spring" }}
                className="mt-4 py-2 px-4 bg-white rounded-full inline-block font-semibold shadow-sm"
              >
                {typeof milestone.value === 'number' 
                  ? `${milestone.value} ${milestone.type === 'collection_size' ? 'Sets' : ''}`
                  : milestone.value}
              </motion.div>
            </motion.div>
            
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="mt-3"
            >
              <Button 
                onClick={onClose}
                className="bg-primary hover:bg-primary/90 text-white"
              >
                Continue Building
              </Button>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}