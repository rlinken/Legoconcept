import { useEffect, useState } from "react";
import Joyride, { CallBackProps, STATUS, Step, ACTIONS } from "react-joyride";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { HelpCircle } from "lucide-react";
import { useLocation } from "wouter";

// Define the main navigation tour steps
const mainTourSteps: Step[] = [
  {
    target: "body",
    content: (
      <div className="text-center">
        <h2 className="text-xl font-bold mb-2">Welcome to BrickTrax!</h2>
        <p>Let's take a quick tour to help you get started.</p>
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
        <p>This is your dashboard where you can see an overview of your collection and its value.</p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: ".collection-nav",
    content: (
      <div>
        <h3 className="font-bold mb-1">Your Collection</h3>
        <p>This is where you'll add and manage all your LEGO sets.</p>
        <p className="mt-2 font-semibold text-primary">This is where we recommend starting!</p>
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
        <p>Track all your buying and selling activity in one convenient place.</p>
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
    target: ".global-search",
    content: (
      <div>
        <h3 className="font-bold mb-1">Search</h3>
        <p>Quickly find specific LEGO sets by name, number, or theme.</p>
      </div>
    ),
  },
  {
    target: "body",
    content: (
      <div className="text-center">
        <h2 className="text-xl font-bold mb-2">Ready to start?</h2>
        <p>Head to <strong>My Collection</strong> to add your first LEGO set.</p>
        <p className="mt-3 text-sm">You can restart this tour anytime from your profile settings.</p>
      </div>
    ),
    placement: "center",
    disableBeacon: true,
  }
];

// Collection page specific steps
const collectionTourSteps: Step[] = [
  {
    target: ".add-set-button",
    content: (
      <div>
        <h3 className="font-bold mb-1">Add a Set</h3>
        <p>Click here to add a new LEGO set to your collection.</p>
      </div>
    ),
  },
  {
    target: ".collection-filter",
    content: (
      <div>
        <h3 className="font-bold mb-1">Filter Your Collection</h3>
        <p>Use these filters to quickly find specific sets in your collection.</p>
      </div>
    ),
  },
  {
    target: ".collection-sort",
    content: (
      <div>
        <h3 className="font-bold mb-1">Sort Your Collection</h3>
        <p>Sort your collection by different criteria like value, performance, or purchase date.</p>
      </div>
    ),
  },
  {
    target: ".collection-view-toggle",
    content: (
      <div>
        <h3 className="font-bold mb-1">View Options</h3>
        <p>Switch between grid and table view to see your collection in different formats.</p>
      </div>
    ),
  },
  {
    target: ".set-actions",
    content: (
      <div>
        <h3 className="font-bold mb-1">Set Actions</h3>
        <p>Edit, list for sale, or remove sets from your collection using these actions.</p>
      </div>
    ),
  }
];

// Marketplace page specific steps
const marketplaceTourSteps: Step[] = [
  {
    target: ".marketplace-filter",
    content: (
      <div>
        <h3 className="font-bold mb-1">Filter Listings</h3>
        <p>Narrow down marketplace listings by theme, price range, or condition.</p>
      </div>
    ),
  },
  {
    target: ".marketplace-sort",
    content: (
      <div>
        <h3 className="font-bold mb-1">Sort Listings</h3>
        <p>Sort listings by price, popularity, or newly listed items.</p>
      </div>
    ),
  },
  {
    target: ".buy-now-button",
    content: (
      <div>
        <h3 className="font-bold mb-1">Buy Now</h3>
        <p>Purchase a LEGO set at the listed price instantly.</p>
      </div>
    ),
  },
  {
    target: ".place-bid-button",
    content: (
      <div>
        <h3 className="font-bold mb-1">Place Bid</h3>
        <p>Make an offer on a LEGO set that's open to bidding.</p>
      </div>
    ),
  },
  {
    target: ".seller-profile",
    content: (
      <div>
        <h3 className="font-bold mb-1">Seller Profile</h3>
        <p>View seller ratings, reviews, and other listings from the same seller.</p>
      </div>
    ),
  }
];

// Market Trends page specific steps
const trendsTourSteps: Step[] = [
  {
    target: ".trends-chart",
    content: (
      <div>
        <h3 className="font-bold mb-1">Price Trends</h3>
        <p>View historical price data and future projections for LEGO sets.</p>
      </div>
    ),
  },
  {
    target: ".theme-performance",
    content: (
      <div>
        <h3 className="font-bold mb-1">Theme Performance</h3>
        <p>See which LEGO themes are performing best in the investment market.</p>
      </div>
    ),
  },
  {
    target: ".trending-sets",
    content: (
      <div>
        <h3 className="font-bold mb-1">Trending Sets</h3>
        <p>Discover which sets are currently popular and might be good investments.</p>
      </div>
    ),
  },
  {
    target: ".roi-calculator",
    content: (
      <div>
        <h3 className="font-bold mb-1">ROI Calculator</h3>
        <p>Calculate potential return on investment for different LEGO sets.</p>
      </div>
    ),
  },
  {
    target: ".market-insights",
    content: (
      <div>
        <h3 className="font-bold mb-1">Market Insights</h3>
        <p>Get expert insights and analysis on the LEGO investment market.</p>
      </div>
    ),
  }
];

// Transaction History page specific steps
const transactionsTourSteps: Step[] = [
  {
    target: ".purchases-tab",
    content: (
      <div>
        <h3 className="font-bold mb-1">Purchases</h3>
        <p>Track all the sets you've bought on BrickTrax.</p>
      </div>
    ),
  },
  {
    target: ".sales-tab",
    content: (
      <div>
        <h3 className="font-bold mb-1">Sales</h3>
        <p>View all your completed sales and their details.</p>
      </div>
    ),
  },
  {
    target: ".bids-tab",
    content: (
      <div>
        <h3 className="font-bold mb-1">Active Bids</h3>
        <p>Monitor your current bids on marketplace listings.</p>
      </div>
    ),
  },
  {
    target: ".transaction-filter",
    content: (
      <div>
        <h3 className="font-bold mb-1">Filter Transactions</h3>
        <p>Filter your transaction history by date, status, or price range.</p>
      </div>
    ),
  },
  {
    target: ".export-button",
    content: (
      <div>
        <h3 className="font-bold mb-1">Export Data</h3>
        <p>Export your transaction history for recordkeeping or tax purposes.</p>
      </div>
    ),
  }
];

// Watchlist page specific steps
const watchlistTourSteps: Step[] = [
  {
    target: ".watchlist-item",
    content: (
      <div>
        <h3 className="font-bold mb-1">Watched Sets</h3>
        <p>These are the LEGO sets you're currently watching for price changes.</p>
      </div>
    ),
  },
  {
    target: ".price-change",
    content: (
      <div>
        <h3 className="font-bold mb-1">Price Changes</h3>
        <p>See how prices have changed since you added sets to your watchlist.</p>
      </div>
    ),
  },
  {
    target: ".watchlist-actions",
    content: (
      <div>
        <h3 className="font-bold mb-1">Watchlist Actions</h3>
        <p>Create alerts, find marketplace listings, or remove sets from your watchlist.</p>
      </div>
    ),
  },
  {
    target: ".add-to-watchlist",
    content: (
      <div>
        <h3 className="font-bold mb-1">Add to Watchlist</h3>
        <p>Add more sets to your watchlist to track their prices over time.</p>
      </div>
    ),
  }
];

// Price Alerts page specific steps
const alertsTourSteps: Step[] = [
  {
    target: ".create-alert-button",
    content: (
      <div>
        <h3 className="font-bold mb-1">Create Alert</h3>
        <p>Set up a new price alert for a LEGO set you're interested in.</p>
      </div>
    ),
  },
  {
    target: ".active-alerts",
    content: (
      <div>
        <h3 className="font-bold mb-1">Active Alerts</h3>
        <p>View all your current price alerts and their target prices.</p>
      </div>
    ),
  },
  {
    target: ".alert-settings",
    content: (
      <div>
        <h3 className="font-bold mb-1">Alert Settings</h3>
        <p>Configure how you receive notifications when price alerts are triggered.</p>
      </div>
    ),
  },
  {
    target: ".alert-history",
    content: (
      <div>
        <h3 className="font-bold mb-1">Alert History</h3>
        <p>Review your past alerts and when they were triggered.</p>
      </div>
    ),
  }
];

/**
 * Get tour steps based on the current path
 * @param path The current path
 * @returns The appropriate tour steps for the current page
 */
const getTourStepsByPath = (path: string): Step[] => {
  // Normalize the path for consistent matching
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  console.log("Getting tour steps for normalized path:", normalizedPath);
  
  // Default to main tour steps
  if (!normalizedPath || normalizedPath === '/' || normalizedPath === '') {
    console.log("Using main tour steps");
    return mainTourSteps;
  }
  
  // Check for specific page paths and return the appropriate steps
  if (normalizedPath.includes('/collection')) {
    console.log("Using collection tour steps");
    return collectionTourSteps;
  } else if (normalizedPath.includes('/marketplace')) {
    console.log("Using marketplace tour steps");
    return marketplaceTourSteps;
  } else if (normalizedPath.includes('/trends')) {
    console.log("Using trends tour steps");
    return trendsTourSteps;
  } else if (normalizedPath.includes('/transaction-history') || normalizedPath.includes('/transactions')) {
    console.log("Using transactions tour steps");
    return transactionsTourSteps;
  } else if (normalizedPath.includes('/watchlist')) {
    console.log("Using watchlist tour steps");
    return watchlistTourSteps;
  } else if (normalizedPath.includes('/alerts')) {
    console.log("Using alerts tour steps");
    return alertsTourSteps;
  }
  
  // Fallback to main tour
  console.log("No specific tour found, using main tour steps as fallback");
  return mainTourSteps;
};

interface AppTourProps {
  forceStart?: boolean;
  onComplete?: () => void;
  specificPage?: string; // Optional path to force a specific page's tour
}

export function AppTour({ forceStart = false, onComplete, specificPage }: AppTourProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  // Get the current path
  const [currentPath] = useLocation();
  // Initialize run state based on forceStart prop
  const [run, setRun] = useState(forceStart);
  const [stepIndex, setStepIndex] = useState(0);
  
  console.log("AppTour component initialized with:", {
    forceStart,
    specificPage,
    currentPath,
    userLoggedIn: !!user
  });
  
  // Determine which tour steps to use based on specificPage prop or current path
  const activePath = specificPage || currentPath;
  
  // Get steps based on the current path
  const [steps, setSteps] = useState<Step[]>(() => {
    const matchedSteps = getTourStepsByPath(activePath);
    console.log(`Getting tour steps for path "${activePath}". Found ${matchedSteps.length} steps.`);
    return matchedSteps;
  });
  
  // Update steps when specificPage changes
  useEffect(() => {
    if (specificPage) {
      const newSteps = getTourStepsByPath(specificPage);
      console.log(`Updating tour steps for specific page "${specificPage}". Found ${newSteps.length} steps.`);
      setSteps(newSteps);
    }
  }, [specificPage]);

  // Check if it's the user's first time on the platform
  useEffect(() => {
    if (!user) {
      console.log("No user found, tour will not run automatically");
      return;
    }
    
    // Only handle the automatic tour logic if not forced to start
    if (!forceStart) {
      const hasCompletedTour = localStorage.getItem(`tour_completed_${user.id}`);
      const isFirstLogin = sessionStorage.getItem('new_user_login');
      
      if (isFirstLogin && !hasCompletedTour) {
        console.log("First-time user detected, starting tour automatically");
        // Small delay to ensure the UI is fully loaded
        const timer = setTimeout(() => {
          setRun(true);
        }, 1000);
        
        return () => clearTimeout(timer);
      }
    } else {
      console.log("Tour forced to start with forceStart=true");
    }
  }, [user, forceStart]);

  const handleJoyrideCallback = (data: CallBackProps) => {
    const { status, index, type, action } = data;
    
    // For debugging
    console.log('Joyride callback:', { status, type, action, index, stepsLength: steps.length });
    
    // Update the step index
    if (type === 'step:after' && index < steps.length - 1) {
      setStepIndex(index + 1);
    }
    
    // Determine if this is a final step or user is finishing tour
    const isLastStep = index === steps.length - 1;
    const isFinishingTour = status === STATUS.FINISHED || 
                           status === STATUS.SKIPPED ||
                           (isLastStep && type === 'step:after') ||
                           (isLastStep && action === ACTIONS.NEXT) ||
                           // Handle edge case where there's only one step
                           (steps.length === 1 && action === ACTIONS.CLOSE);
    
    // Handling tour completion
    if (isFinishingTour) {
      // Force tour to close
      setRun(false);
      setStepIndex(0);
      
      // Store completion in localStorage
      if (user) {
        localStorage.setItem(`tour_completed_${user.id}`, 'true');
      }
      
      // Remove the first-time login flag
      sessionStorage.removeItem('new_user_login');
      
      // Show completion toast
      if (status === STATUS.FINISHED || (action === ACTIONS.NEXT && index === steps.length - 1)) {
        toast({
          title: "Tour completed!",
          description: "Head to My Collection to start adding your sets.",
          duration: 5000,
        });
      }
      
      // Call onComplete callback if provided
      if (onComplete) {
        onComplete();
      }
    }
  };

  // If no user or tour should not run, don't render the component
  if (!user || !run) {
    console.log("AppTour not rendering because:", !user ? "no user is logged in" : "run flag is false");
    return null;
  }
  
  console.log("AppTour is rendering with steps:", steps.length, "steps");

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
          primaryColor: '#e53e3e', // Red color that matches BrickTrax branding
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
          backgroundColor: '#e53e3e', // Matching red
          borderRadius: '4px',
          color: 'white',
          fontSize: '14px',
          fontWeight: '500',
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

/**
 * Start button for the main platform tour
 */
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

/**
 * Button to start a page-specific tour
 */
interface PageTourButtonProps {
  pagePath: string; // The path of the page to show the tour for
  buttonText?: string; // Optional custom button text
  className?: string; // Optional additional CSS classes
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive" | "link"; // Button variant
}

export function PageTourButton({ 
  pagePath, 
  buttonText = "Learn About This Page", 
  className = "",
  variant = "outline" 
}: PageTourButtonProps) {
  const [tourRunning, setTourRunning] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  
  console.log("PageTourButton rendered for:", pagePath, "User:", user?.username || "Not logged in");
  
  const handleStartTour = () => {
    // Ensure we have a valid path with proper formatting
    const normalizedPath = pagePath.startsWith('/') ? pagePath : `/${pagePath}`;
    
    console.log("Button clicked! Starting page-specific tour for path:", normalizedPath);
    console.log("User logged in:", !!user);
    
    if (!user) {
      toast({
        title: "Please log in",
        description: "You need to be logged in to start the tour.",
        variant: "destructive"
      });
      return;
    }
    
    // Get the steps for this path and make sure we have steps
    const steps = getTourStepsByPath(pagePath);
    console.log("Tour steps:", steps);
    
    if (!steps || steps.length === 0) {
      toast({
        title: "Tour unavailable",
        description: "This tour is currently being updated. Please try again later.",
        variant: "destructive"
      });
      return;
    }
    
    // First, make sure any existing tours are closed
    localStorage.removeItem(`tour_running`);
    
    // Mark as tour running in localStorage to ensure it persists across renders
    localStorage.setItem('tour_running_path', normalizedPath);
    
    // Set flag to start the tour
    setTourRunning(true);
    
    // Show success toast
    toast({
      title: "Tour started",
      description: "Follow the guides to learn about this page.",
    });
  };
  
  // Make sure we show debug info
  useEffect(() => {
    if (tourRunning) {
      console.log("Tour button activated for path:", pagePath);
      console.log("Available steps:", getTourStepsByPath(pagePath));
      console.log("User available in component:", !!user);
    }
  }, [tourRunning, pagePath, user]);
  
  // Check if tour was running but interrupted
  useEffect(() => {
    const runningTourPath = localStorage.getItem('tour_running_path');
    if (runningTourPath === pagePath && !tourRunning) {
      console.log("Resuming interrupted tour for path:", pagePath);
      setTourRunning(true);
    }
  }, [pagePath, tourRunning]);
  
  return (
    <>
      <Button 
        onClick={handleStartTour} 
        variant={variant}
        size="sm"
        className={`flex items-center gap-2 ${className}`}
      >
        <HelpCircle className="h-4 w-4" />
        <span>{buttonText}</span>
      </Button>
      
      {tourRunning && user && (
        <AppTour 
          forceStart={true} 
          specificPage={pagePath}
          onComplete={() => {
            console.log("Page tour completed");
            setTourRunning(false);
            localStorage.removeItem('tour_running_path');
            toast({
              title: "Tour completed",
              description: "You've completed the tour of this page.",
            });
          }}
        />
      )}
    </>
  );
}