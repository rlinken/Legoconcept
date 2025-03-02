import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { WelcomeModal } from "@/components/onboarding/welcome-modal";
import { AppTour } from "@/components/onboarding/app-tour";
import { useAuth } from "@/hooks/use-auth";

type OnboardingContextType = {
  showWelcomeModal: boolean;
  setShowWelcomeModal: (show: boolean) => void;
  startTour: () => void;
};

const OnboardingContext = createContext<OnboardingContextType | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [showTour, setShowTour] = useState(false);
  
  // Check if user is new and should see the welcome modal
  useEffect(() => {
    // Only proceed if authentication state is resolved
    if (isLoading) return;
    
    // If user is logged in
    if (user) {
      // Check if welcome modal was shown for this user
      const welcomeShown = localStorage.getItem(`welcome_shown_${user.id}`);
      
      // If the welcome modal hasn't been shown yet, show it
      if (!welcomeShown) {
        // Let the UI finish loading before showing the modal
        const timer = setTimeout(() => {
          setShowWelcomeModal(true);
          // Mark that welcome has been shown for this user
          localStorage.setItem(`welcome_shown_${user.id}`, 'true');
        }, 1500);
        
        return () => clearTimeout(timer);
      }
    }
  }, [user, isLoading]);
  
  const startTour = () => {
    setShowTour(true);
    setShowWelcomeModal(false);
    
    // Mark the user as new in session storage for the tour to pick up
    sessionStorage.setItem('new_user_login', 'true');
  };
  
  return (
    <OnboardingContext.Provider
      value={{
        showWelcomeModal,
        setShowWelcomeModal,
        startTour,
      }}
    >
      {children}
      
      {user && (
        <>
          <WelcomeModal
            open={showWelcomeModal}
            onOpenChange={setShowWelcomeModal}
            username={user.name || user.username}
          />
          
          {showTour && <AppTour forceStart={true} onComplete={() => setShowTour(false)} />}
        </>
      )}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboarding must be used within an OnboardingProvider");
  }
  return context;
}