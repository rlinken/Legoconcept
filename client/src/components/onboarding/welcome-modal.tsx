import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AppTour } from "./app-tour";
import { CheckCircle2, Info, Lightbulb, Play } from "lucide-react";

interface WelcomeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  username?: string;
}

export function WelcomeModal({ open, onOpenChange, username = "there" }: WelcomeModalProps) {
  const [startTour, setStartTour] = useState(false);
  
  const handleStartTour = () => {
    setStartTour(true);
    onOpenChange(false);
    
    // Mark the user as new in session storage for the tour to pick up
    sessionStorage.setItem('new_user_login', 'true');
  };
  
  const handleSkipTour = () => {
    onOpenChange(false);
  };
  
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-center mb-2">
              Welcome to BrickTrax!
            </DialogTitle>
            <DialogDescription className="text-center">
              Hello {username.split(' ')[0]}! Let's help you get started with your LEGO investment journey.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <div className="flex items-start space-x-3">
              <Lightbulb className="h-5 w-5 text-amber-500 mt-0.5" />
              <div>
                <h3 className="font-medium text-sm">Track Your Collection</h3>
                <p className="text-sm text-neutral-500">
                  Add your LEGO sets to track their value over time and see how your investment is performing.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5" />
              <div>
                <h3 className="font-medium text-sm">Buy and Sell</h3>
                <p className="text-sm text-neutral-500">
                  Trade with other collectors in our secure marketplace with verified sellers.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <Info className="h-5 w-5 text-blue-500 mt-0.5" />
              <div>
                <h3 className="font-medium text-sm">Investment Insights</h3>
                <p className="text-sm text-neutral-500">
                  Get analytics and trends to make informed decisions about your LEGO investments.
                </p>
              </div>
            </div>
          </div>
          
          <DialogFooter className="flex-col sm:flex-col gap-2">
            <Button
              onClick={handleStartTour}
              className="w-full"
            >
              <Play className="h-4 w-4 mr-2" />
              Take a Quick Tour
            </Button>
            <Button 
              variant="outline" 
              onClick={handleSkipTour}
              className="w-full"
            >
              Skip for Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {startTour && <AppTour forceStart={true} />}
    </>
  );
}