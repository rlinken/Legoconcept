import { useEffect, useState } from "react";
import Joyride, { CallBackProps, STATUS, Step } from "react-joyride";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { HelpCircle } from "lucide-react";

// Define the tour steps
const tourSteps: Step[] = [
  {
    target: "body",
    content: (
      <div className="text-center">
        <h2 className="text-xl font-bold mb-2">Welcome to BrickTrax!</h2>
        <p>Let's take a quick tour to help you get started with the platform.</p>
      </div>
    ),
    placement: "center",
    disableBeacon: true,
  },
  {
    target: ".dashboard-overview",
    content: (
      <div>
        <h3 className="font-bold mb-1">Dashboard</h3>
        <p>This is your dashboard where you can see an overview of your LEGO collection and its value.</p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: ".collection-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Your Collection</h3>
        <p>Add and manage your LEGO sets in your personal collection.</p>
      </div>
    ),
  },
  {
    target: ".marketplace-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Marketplace</h3>
        <p>Buy and sell LEGO sets with other collectors in our trusted marketplace.</p>
      </div>
    ),
  },
  {
    target: ".trends-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Market Trends</h3>
        <p>View trending LEGO sets and market performance data to make informed investment decisions.</p>
      </div>
    ),
  },
  {
    target: ".transactions-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Transaction History</h3>
        <p>Track your buying and selling activity in one convenient location.</p>
      </div>
    ),
  },
  {
    target: ".watchlist-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Watchlist</h3>
        <p>Keep track of LEGO sets you're interested in and monitor their prices.</p>
      </div>
    ),
  },
  {
    target: ".alerts-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Price Alerts</h3>
        <p>Set up notifications for when LEGO sets reach your target price points.</p>
      </div>
    ),
  },
  {
    target: ".help-center-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Help Center</h3>
        <p>Access help resources, FAQs, and restart this tour anytime from here.</p>
      </div>
    ),
  },
  {
    target: ".global-search",
    content: (
      <div>
        <h3 className="font-bold mb-1">Search</h3>
        <p>Find specific LEGO sets by name, number, or theme using the search bar.</p>
      </div>
    ),
  },
  {
    target: ".profile-dropdown",
    content: (
      <div>
        <h3 className="font-bold mb-1">Your Profile</h3>
        <p>Access your profile, settings, and more from this menu.</p>
      </div>
    ),
  },
  {
    target: "body",
    content: (
      <div className="text-center">
        <h2 className="text-xl font-bold mb-2">You're all set!</h2>
        <p>You can restart this tour anytime from the Help Center.</p>
        <p className="mt-4 text-xs">Let's start building your collection!</p>
      </div>
    ),
    placement: "center",
    disableBeacon: true,
  }
];

interface AppTourProps {
  forceStart?: boolean;
  onComplete?: () => void;
}

export function AppTour({ forceStart = false, onComplete }: AppTourProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [run, setRun] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [steps] = useState<Step[]>(tourSteps);

  // Check if it's the user's first time on the platform
  useEffect(() => {
    if (!user) return;
    
    const hasCompletedTour = localStorage.getItem(`tour_completed_${user.id}`);
    const isFirstLogin = sessionStorage.getItem('new_user_login');
    
    if ((isFirstLogin && !hasCompletedTour) || forceStart) {
      // Small delay to ensure the UI is fully loaded
      const timer = setTimeout(() => {
        setRun(true);
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [user, forceStart]);

  const handleJoyrideCallback = (data: CallBackProps) => {
    const { status, index, type } = data;
    
    // Update the step index
    if (type === 'step:after' && index < steps.length - 1) {
      setStepIndex(index + 1);
    }
    
    // Tour has been completed or skipped
    if (status === STATUS.FINISHED || status === STATUS.SKIPPED) {
      setRun(false);
      setStepIndex(0);
      
      if (user) {
        localStorage.setItem(`tour_completed_${user.id}`, 'true');
      }
      
      // Remove the first-time login flag
      sessionStorage.removeItem('new_user_login');
      
      if (status === STATUS.FINISHED) {
        toast({
          title: "Tour completed!",
          description: "You can restart the tour anytime from the Help Center.",
        });
      }
      
      if (onComplete) {
        onComplete();
      }
    }
  };

  // If no user or tour should not run, don't render the component
  if (!user || !run) return null;

  return (
    <Joyride
      callback={handleJoyrideCallback}
      continuous
      hideCloseButton
      run={run}
      scrollToFirstStep
      showProgress
      showSkipButton
      stepIndex={stepIndex}
      steps={steps}
      styles={{
        options: {
          zIndex: 10000,
          primaryColor: '#fbbf24',
          arrowColor: '#fff',
          backgroundColor: '#fff',
          textColor: '#334155',
          overlayColor: 'rgba(0, 0, 0, 0.5)',
        },
        tooltipContainer: {
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          padding: '12px',
        },
        tooltip: {
          fontSize: '14px',
          padding: '10px 15px',
        },
        buttonNext: {
          backgroundColor: '#fbbf24',
          borderRadius: '4px',
          color: 'white',
          fontSize: '14px',
        },
        buttonBack: {
          color: '#64748b',
          fontSize: '14px',
          marginRight: '8px',
        },
        buttonSkip: {
          color: '#64748b',
          fontSize: '14px',
        },
      }}
      locale={{
        back: 'Back',
        close: 'Close',
        last: 'Finish',
        next: 'Next',
        skip: 'Skip',
      }}
    />
  );
}

export function StartTourButton() {
  const [tourRunning, setTourRunning] = useState(false);
  
  const handleStartTour = () => {
    setTourRunning(true);
  };
  
  return (
    <>
      <Button 
        onClick={handleStartTour} 
        variant="default"
        size="default"
        className="flex items-center gap-2 w-full"
      >
        <HelpCircle className="h-4 w-4" />
        <span>Start Platform Tour</span>
      </Button>
      
      {tourRunning && (
        <AppTour 
          forceStart={true} 
          onComplete={() => setTourRunning(false)}
        />
      )}
    </>
  );
}