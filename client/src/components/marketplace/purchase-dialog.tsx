import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { MarketListingWithDetails } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { formatPrice } from "@/lib/utils";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  ShoppingCart,
  CreditCard,
  Check,
  Loader2,
  Tag,
  ChevronLeft
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { LegoImage } from "@/components/ui/lego-image";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

// Schema for payment form
const paymentFormSchema = z.object({
  cardNumber: z.string().min(16, "Card number must be at least 16 digits").max(19, "Card number must be at most 19 digits"),
  cardName: z.string().min(3, "Name must be at least 3 characters"),
  expiryDate: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Expiry date must be in MM/YY format"),
  cvc: z.string().min(3, "CVC must be at least 3 digits").max(4, "CVC must be at most 4 digits"),
  address: z.string().min(5, "Address must be at least 5 characters"),
  city: z.string().min(2, "City must be at least 2 characters"),
  zipCode: z.string().min(3, "Zip code must be at least 3 characters"),
  country: z.string().min(2, "Country must be at least 2 characters"),
});

type PaymentFormValues = z.infer<typeof paymentFormSchema>;

interface PurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listing: MarketListingWithDetails;
  onSuccess?: () => void;
}

export function PurchaseDialog({ open, onOpenChange, listing, onSuccess }: PurchaseDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [step, setStep] = useState<"payment" | "confirmation" | "success">("payment");
  
  // Form for payment information
  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      cardNumber: "",
      cardName: "",
      expiryDate: "",
      cvc: "",
      address: "",
      city: "",
      zipCode: "",
      country: "",
    },
  });
  
  // Process purchase mutation
  const processPurchaseMutation = useMutation({
    mutationFn: async (data: PaymentFormValues) => {
      // Include the listing ID and buyer ID in the purchase data
      const purchaseData = {
        listingId: listing.id,
        buyerId: user?.id,
        paymentDetails: data,
      };
      
      const res = await apiRequest("POST", "/api/marketplace/purchase", purchaseData);
      return await res.json();
    },
    onSuccess: () => {
      // Set step to success
      setStep("success");
      
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace"] });
      queryClient.invalidateQueries({ queryKey: [`/api/marketplace/set/${listing.setId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      
      // Show success toast
      toast({
        title: "Purchase successful",
        description: "Your purchase has been processed successfully. The set has been added to your collection.",
      });
      
      // Call onSuccess callback if provided
      if (onSuccess) {
        onSuccess();
      }
      
      // Close dialog after 3 seconds
      setTimeout(() => {
        onOpenChange(false);
        // Reset form and step
        form.reset();
        setStep("payment");
      }, 3000);
    },
    onError: (error) => {
      toast({
        title: "Purchase failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  const onSubmit = (data: PaymentFormValues) => {
    if (step === "payment") {
      // Move to confirmation step
      setStep("confirmation");
    } else if (step === "confirmation") {
      // Process purchase
      processPurchaseMutation.mutate(data);
    }
  };
  
  const platformFee = (listing.price * 0.05); // 5% platform fee
  const total = listing.price + platformFee;
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {step === "payment" && "Complete Your Purchase"}
            {step === "confirmation" && "Confirm Your Purchase"}
            {step === "success" && "Purchase Successful"}
          </DialogTitle>
          <DialogDescription>
            {step === "payment" && "Enter your payment and shipping information to complete your purchase."}
            {step === "confirmation" && "Please review your order details before confirming."}
            {step === "success" && "Your purchase has been processed successfully."}
          </DialogDescription>
        </DialogHeader>
      
        {step === "payment" && (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="flex items-center space-x-4 mb-4">
                <div className="w-16 h-16 rounded overflow-hidden">
                  <LegoImage 
                    src={listing.legoSet.imageUrl} 
                    alt={listing.legoSet.name} 
                    setNumber={listing.legoSet.setNumber}
                    size="sm"
                  />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium">{listing.legoSet.name}</h3>
                  <p className="text-sm text-neutral-500">{listing.legoSet.setNumber}</p>
                  <p className="text-sm text-primary font-semibold">{formatPrice(listing.price)}</p>
                </div>
              </div>
              
              <Separator />
              
              <h3 className="font-medium">Payment Information</h3>
              
              <FormField
                control={form.control}
                name="cardNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Card Number</FormLabel>
                    <FormControl>
                      <Input placeholder="1234 5678 9012 3456" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="cardName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name on Card</FormLabel>
                    <FormControl>
                      <Input placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="expiryDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expiry Date</FormLabel>
                      <FormControl>
                        <Input placeholder="MM/YY" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="cvc"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CVC</FormLabel>
                      <FormControl>
                        <Input placeholder="123" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <Separator />
              
              <h3 className="font-medium">Shipping Information</h3>
              
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input placeholder="123 Main St" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input placeholder="New York" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="zipCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Zip Code</FormLabel>
                      <FormControl>
                        <Input placeholder="10001" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <FormControl>
                      <Input placeholder="United States" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit"
                  disabled={processPurchaseMutation.isPending}
                >
                  Continue to Review
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
        
        {step === "confirmation" && (
          <div className="space-y-4">
            <div className="flex items-center space-x-4 mb-4">
              <div className="w-16 h-16 rounded overflow-hidden">
                <LegoImage 
                  src={listing.legoSet.imageUrl} 
                  alt={listing.legoSet.name} 
                  setNumber={listing.legoSet.setNumber}
                  size="sm"
                />
              </div>
              <div className="flex-1">
                <h3 className="font-medium">{listing.legoSet.name}</h3>
                <p className="text-sm text-neutral-500">{listing.legoSet.setNumber}</p>
                <p className="text-sm text-primary font-semibold">{formatPrice(listing.price)}</p>
              </div>
            </div>
            
            {/* Display condition and seller's description */}
            {listing.description && (
              <div className="mt-2 p-3 bg-neutral-50 rounded-lg border border-neutral-100 text-xs text-neutral-600 text-left max-h-32 overflow-y-auto">
                <div className="flex items-center justify-between mb-2">
                  <div className="font-medium text-neutral-800 flex items-center">
                    <Tag className="h-3 w-3 mr-1.5 text-primary" />
                    <span>Condition:</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal capitalize bg-white">
                    {listing.condition.replace(/_/g, ' ')}
                  </Badge>
                </div>
                <div className="font-medium mb-1 text-neutral-800 text-[11px]">Description:</div>
                <p className="text-neutral-700">{listing.description}</p>
              </div>
            )}
            
            <Separator />
            
            <div className="space-y-2">
              <h3 className="font-medium">Order Summary</h3>
              
              <div className="flex justify-between">
                <span className="text-sm text-neutral-600">Item Price</span>
                <span className="text-sm font-medium">{formatPrice(listing.price)}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-sm text-neutral-600">Platform Fee (5%)</span>
                <span className="text-sm font-medium">{formatPrice(platformFee)}</span>
              </div>
              
              <Separator />
              
              <div className="flex justify-between">
                <span className="font-medium">Total</span>
                <span className="font-bold text-primary">{formatPrice(total)}</span>
              </div>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <h3 className="font-medium">Shipping Information</h3>
              <p className="text-sm text-neutral-600">
                {form.getValues().address}, {form.getValues().city}, {form.getValues().zipCode}, {form.getValues().country}
              </p>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <h3 className="font-medium">Payment Method</h3>
              <div className="flex items-center">
                <CreditCard className="h-4 w-4 mr-2 text-neutral-500" />
                <span className="text-sm text-neutral-600">
                  Card ending in {form.getValues().cardNumber.slice(-4)}
                </span>
              </div>
            </div>
            
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setStep("payment")}
              >
                Back
              </Button>
              <Button 
                onClick={form.handleSubmit(onSubmit)}
                disabled={processPurchaseMutation.isPending}
              >
                {processPurchaseMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    Complete Purchase
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
        
        {step === "success" && (
          <div className="flex flex-col items-center justify-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold text-center">Purchase Complete!</h3>
            <p className="text-center text-neutral-600">
              {listing.legoSet.name} has been added to your collection. The seller will be notified to ship your item.
            </p>
            <p className="text-sm text-neutral-500 text-center">
              You'll be able to review the seller after receiving your item.
            </p>
            <Button 
              className="mt-4" 
              onClick={() => {
                onOpenChange(false);
                form.reset();
                setStep("payment");
                if (onSuccess) onSuccess();
              }}
            >
              View My Collection
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}