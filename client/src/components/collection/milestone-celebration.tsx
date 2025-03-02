import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Award, Star, TrendingUp, Trophy, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import confetti from "canvas-confetti";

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
  const [isVisible, setIsVisible] = useState(false);

  // Render the appropriate icon based on milestone type
  const renderIcon = () => {
    switch (milestone.icon) {
      case "trophy":
        return <Trophy className="h-12 w-12 text-yellow-500" />;
      case "star":
        return <Star className="h-12 w-12 text-yellow-500" />;
      case "award":
        return <Award className="h-12 w-12 text-blue-500" />;
      case "trending":
        return <TrendingUp className="h-12 w-12 text-green-500" />;
      case "zap":
        return <Zap className="h-12 w-12 text-purple-500" />;
      default:
        return <Trophy className="h-12 w-12 text-yellow-500" />;
    }
  };

  // Trigger confetti animation
  const triggerConfetti = () => {
    const duration = 3000;
    const end = Date.now() + duration;

    // First burst
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#FFD700', '#FFA500', '#FF4500', '#008000', '#0000FF', '#4B0082', '#EE82EE'],
    });

    // Continuous smaller bursts for the duration
    const interval = setInterval(() => {
      if (Date.now() > end) {
        return clearInterval(interval);
      }

      confetti({
        particleCount: 50,
        angle: Math.random() * 360,
        spread: 60,
        origin: { 
          x: Math.random(), 
          y: Math.random() - 0.2 
        },
        colors: ['#FFD700', '#FFA500', '#FF4500', '#008000', '#0000FF', '#4B0082', '#EE82EE'],
      });
    }, 250);
  };

  useEffect(() => {
    // Set visible after a short delay for animation purposes
    const showTimeout = setTimeout(() => {
      setIsVisible(true);
      triggerConfetti();
    }, 300);

    // Auto close after specified delay if enabled
    let closeTimeout: NodeJS.Timeout;
    if (autoClose) {
      closeTimeout = setTimeout(() => {
        setIsVisible(false);
        setTimeout(onClose, 300); // Allow exit animation to complete
      }, autoCloseDelay);
    }

    // Cleanup timeouts on unmount
    return () => {
      clearTimeout(showTimeout);
      if (autoClose) clearTimeout(closeTimeout);
    };
  }, [autoClose, autoCloseDelay, onClose]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.4 }}
          >
            <Card className="w-[350px] max-w-full mx-auto overflow-hidden shadow-xl">
              <div className="relative pt-6 pb-4 px-6 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-center">
                <div className="absolute top-0 left-0 w-full h-full opacity-20">
                  <div className="absolute top-0 left-0 right-0 h-8 bg-white/10"></div>
                  <div className="absolute bottom-0 left-0 right-0 h-8 bg-black/10"></div>
                </div>
                <h2 className="text-xl font-bold relative z-10">Milestone Achieved!</h2>
              </div>
          
              <CardContent className="p-6 flex flex-col items-center text-center">
                <div className="mb-4 p-4 rounded-full bg-neutral-100">
                  {renderIcon()}
                </div>
                
                <h3 className="text-xl font-bold mb-2">{milestone.title}</h3>
                <p className="text-neutral-600 mb-6">{milestone.description}</p>
                
                <div className="bg-neutral-100 rounded-lg py-2 px-4 mb-6 w-full">
                  <span className="text-lg font-semibold text-primary">
                    {typeof milestone.value === 'number' ? `${milestone.value.toLocaleString()}` : milestone.value}
                  </span>
                </div>
                
                <Button 
                  onClick={() => {
                    setIsVisible(false);
                    setTimeout(onClose, 300); // Allow exit animation to complete
                  }}
                  className="w-full"
                >
                  Awesome!
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}