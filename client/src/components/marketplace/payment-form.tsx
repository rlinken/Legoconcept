import { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { Button } from "@/components/ui/button";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { MarketListingWithDetails } from "@shared/schema";
import { formatPrice } from "@/lib/utils";
import { Check, Loader2 } from "lucide-react";
import { PaymentHelpCard } from "./payment-help-card";

interface PaymentFormProps {
  listing: MarketListingWithDetails;
  onSuccess: () => void;
  onCancel: () => void;
}

export function PaymentForm({ listing, onSuccess, onCancel }: PaymentFormProps) {
  const { toast } = useToast();
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // Calculate platform fee and tax
  const platformFee = listing.price * 0.05; // 5% platform fee
  const tax = listing.price * 0.08; // 8% tax (simplified for demo)
  const totalAmount = listing.price + platformFee + tax;

  const paymentMutation = useMutation({
    mutationFn: async (paymentMethodId: string) => {
      const response = await apiRequest("POST", "/api/payments/create-intent", {
        listingId: listing.id,
        paymentMethodId,
        amount: Math.round(totalAmount * 100), // Convert to cents for Stripe
      });
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Payment successful!",
        description: `You have successfully purchased ${listing.legoSet.name}`,
      });
      setPaymentSuccess(true);
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace'] });
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/transactions'] });
      
      // Delay closing the dialog to show success state
      setTimeout(() => {
        onSuccess();
      }, 1500);
    },
    onError: (error: Error) => {
      toast({
        title: "Payment failed",
        description: error.message,
        variant: "destructive"
      });
      setIsProcessing(false);
    }
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!stripe || !elements) {
      // Stripe.js has not loaded yet
      return;
    }

    setIsProcessing(true);

    const cardElement = elements.getElement(CardElement);
    
    if (!cardElement) {
      setIsProcessing(false);
      toast({
        title: "Payment error",
        description: "Card element not found",
        variant: "destructive"
      });
      return;
    }

    const { error, paymentMethod } = await stripe.createPaymentMethod({
      type: 'card',
      card: cardElement,
    });

    if (error) {
      toast({
        title: "Payment error",
        description: error.message,
        variant: "destructive"
      });
      setIsProcessing(false);
      return;
    }

    // Payment method created successfully, now create a payment intent
    paymentMutation.mutate(paymentMethod.id);
  };

  return (
    <div className="space-y-4">
      {paymentSuccess ? (
        <div className="py-8 flex flex-col items-center justify-center space-y-4">
          <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
            <Check className="h-6 w-6 text-green-600" />
          </div>
          <h3 className="text-lg font-medium">Payment Successful!</h3>
          <p className="text-neutral-600 text-sm text-center">
            Your payment for {listing.legoSet.name} has been processed successfully.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-neutral-100 p-4 rounded-lg">
            <div className="flex justify-between py-1">
              <span>Item price:</span>
              <span>{formatPrice(listing.price)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Platform fee:</span>
              <span>{formatPrice(platformFee)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Tax:</span>
              <span>{formatPrice(tax)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t mt-1 font-bold">
              <span>Total:</span>
              <span>{formatPrice(totalAmount)}</span>
            </div>
          </div>
          
          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div className="border rounded-md p-3">
                <label className="block text-sm font-medium mb-2">
                  Card Details
                </label>
                <CardElement 
                  options={{
                    style: {
                      base: {
                        fontSize: '16px',
                        color: '#424770',
                        '::placeholder': {
                          color: '#aab7c4',
                        },
                      },
                      invalid: {
                        color: '#9e2146',
                      },
                    }
                  }}
                />
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-0 mt-4 sm:justify-end">
                <Button 
                  type="button"
                  variant="outline" 
                  onClick={onCancel} 
                  className="w-full sm:w-auto"
                  disabled={isProcessing}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit"
                  className="bg-primary text-white hover:bg-primary/90 w-full sm:w-auto ml-0 sm:ml-2" 
                  disabled={!stripe || isProcessing}
                >
                  {isProcessing ? (
                    <span className="flex items-center">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </span>
                  ) : (
                    `Pay ${formatPrice(totalAmount)}`
                  )}
                </Button>
              </div>
            </div>
          </form>
          
          <PaymentHelpCard />
        </>
      )}
    </div>
  );
}