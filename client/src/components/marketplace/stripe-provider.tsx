import { ReactNode, useMemo } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";

interface StripeProviderProps {
  children: ReactNode;
}

export function StripeProvider({ children }: StripeProviderProps) {
  // Initialize Stripe just once to avoid multiple instances
  const stripePromise = useMemo(() => {
    const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    
    if (!stripeKey) {
      console.warn("Stripe publishable key not found in environment variables");
      return null;
    }
    
    return loadStripe(stripeKey);
  }, []);

  // If we don't have a Stripe key, just render children without the Stripe context
  if (!stripePromise) {
    return <>{children}</>;
  }

  return (
    <Elements stripe={stripePromise}>
      {children}
    </Elements>
  );
}