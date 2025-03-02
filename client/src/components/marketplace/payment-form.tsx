import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { MarketListingWithDetails } from "@shared/schema";
import { formatPrice } from "@/lib/utils";
import { Loader2, CreditCard } from "lucide-react";

interface PaymentFormProps {
  listing: MarketListingWithDetails;
  onSuccess: () => void;
  onCancel: () => void;
}

export function PaymentForm({ listing, onSuccess, onCancel }: PaymentFormProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();

  // Calculate the total amount including fees and tax
  const platformFee = listing.price * 0.05; // 5% platform fee
  const salesTax = listing.price * 0.08; // 8% sales tax
  const totalAmount = listing.price + platformFee + salesTax;

  // Create a payment intent on the server
  const createPaymentIntentMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/payments/create-intent", {
        listingId: listing.id
      });
      return response.json();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to create payment: ${error.message}`,
        variant: "destructive"
      });
      setIsProcessing(false);
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setPaymentError(null);

    if (!stripe || !elements) {
      // Stripe.js has not loaded yet
      setPaymentError("Payment processor not loaded. Please try again.");
      setIsProcessing(false);
      return;
    }

    try {
      // Create payment intent on the server
      const paymentIntentResult = await createPaymentIntentMutation.mutateAsync();
      const clientSecret = paymentIntentResult.clientSecret;

      // Confirm card payment with Stripe
      const cardElement = elements.getElement(CardElement);
      if (!cardElement) {
        setPaymentError("Card information is missing. Please try again.");
        setIsProcessing(false);
        return;
      }

      const paymentResult = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: 'LEGO Collector' // Ideally, we'd pass the user's name here
          }
        }
      });

      if (paymentResult.error) {
        // Show error to customer
        setPaymentError(paymentResult.error.message || "Payment failed. Please try again.");
      } else if (paymentResult.paymentIntent.status === 'succeeded') {
        // Payment succeeded
        toast({
          title: "Purchase successful!",
          description: `You have successfully purchased ${listing.legoSet.name}`
        });
        // Update relevant data queries
        queryClient.invalidateQueries({ queryKey: ['/api/marketplace'] });
        queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
        queryClient.invalidateQueries({ queryKey: ['/api/transactions'] });
        onSuccess();
      }
    } catch (error) {
      setPaymentError("An unexpected error occurred. Please try again.");
      console.error("Payment error:", error);
    }

    setIsProcessing(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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
          <span>{formatPrice(salesTax)}</span>
        </div>
        <div className="flex justify-between pt-2 border-t mt-1 font-bold">
          <span>Total:</span>
          <span>{formatPrice(totalAmount)}</span>
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium">Card Information</label>
        <div className="p-3 border rounded-md">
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
              },
            }}
          />
        </div>
        {paymentError && (
          <div className="text-red-500 text-sm mt-1">{paymentError}</div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 mt-6">
        <Button 
          type="button"
          variant="outline" 
          onClick={onCancel}
          disabled={isProcessing}
          className="w-full sm:w-1/2"
        >
          Cancel
        </Button>
        <Button 
          type="submit"
          className="w-full sm:w-1/2 bg-primary text-white flex items-center justify-center"
          disabled={!stripe || isProcessing}
        >
          {isProcessing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <CreditCard className="mr-2 h-4 w-4" />
              Pay {formatPrice(totalAmount)}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}