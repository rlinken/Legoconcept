import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { MarketTransaction, User, LegoSet } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  Star,
  MessageSquare,
  Package,
  Clock,
  Check,
  AlertTriangle,
  Loader2,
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
import { Textarea } from "@/components/ui/textarea";
import { LegoImage } from "@/components/ui/lego-image";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

// Review schema for both buyer and seller
const reviewSchema = z.object({
  rating: z.coerce.number().min(1, "Please select a rating").max(5, "Please select a rating"),
  comment: z.string().min(10, "Comment must be at least 10 characters").max(500, "Comment cannot exceed 500 characters"),
  // Additional fields for buyer review
  itemCondition: z.enum(["as_described", "better", "worse"]).optional(),
  shippingSpeed: z.enum(["slow", "average", "fast"]).optional(),
  // Additional fields for seller review
  communicationRating: z.coerce.number().min(1).max(5).optional(),
  paymentPromptness: z.enum(["slow", "average", "prompt"]).optional(),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

interface TransactionReviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: MarketTransaction & {
    listing: {
      id: number;
      setId: number;
      legoSet: LegoSet;
    };
    buyer: User;
    seller: User;
  };
  reviewType: "buyer" | "seller";
  onSuccess?: () => void;
}

export function TransactionReview({ 
  open, 
  onOpenChange, 
  transaction, 
  reviewType, 
  onSuccess 
}: TransactionReviewProps) {
  const { toast } = useToast();
  const [isSuccess, setIsSuccess] = useState(false);
  
  // Form validation schema
  const validationSchema = reviewType === "buyer" 
    ? reviewSchema.extend({
        itemCondition: z.enum(["as_described", "better", "worse"]).refine(val => !!val, "Please select an option"),
        shippingSpeed: z.enum(["slow", "average", "fast"]).refine(val => !!val, "Please select an option"),
      })
    : reviewSchema.extend({
        communicationRating: z.coerce.number().min(1, "Please select a rating").max(5, "Please select a rating"),
        paymentPromptness: z.enum(["slow", "average", "prompt"]).refine(val => !!val, "Please select an option"),
      });
  
  // Form for review
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(validationSchema),
    defaultValues: {
      rating: 5,
      comment: "",
      itemCondition: undefined,
      shippingSpeed: undefined,
      communicationRating: 5,
      paymentPromptness: undefined,
    },
  });
  
  // Submit review mutation
  const submitReviewMutation = useMutation({
    mutationFn: async (data: ReviewFormValues) => {
      const reviewData = {
        transactionId: transaction.id,
        reviewType,
        ...data,
      };
      
      const res = await apiRequest("POST", "/api/marketplace/review", reviewData);
      return await res.json();
    },
    onSuccess: () => {
      // Show success state
      setIsSuccess(true);
      
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/transactions"] });
      
      // Show success toast
      toast({
        title: "Review submitted",
        description: "Your review has been submitted successfully.",
      });
      
      // Close dialog after 3 seconds
      setTimeout(() => {
        onOpenChange(false);
        setIsSuccess(false);
        form.reset();
        
        // Call onSuccess callback if provided
        if (onSuccess) {
          onSuccess();
        }
      }, 3000);
    },
    onError: (error) => {
      toast({
        title: "Review submission failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  const onSubmit = (data: ReviewFormValues) => {
    submitReviewMutation.mutate(data);
  };
  
  // Render rating stars
  const renderStars = (rating: number, onStarClick: (rating: number) => void) => {
    return (
      <div className="flex">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onStarClick(star)}
            className="focus:outline-none"
          >
            <Star
              className={`h-6 w-6 ${
                star <= rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
              }`}
            />
          </button>
        ))}
      </div>
    );
  };
  
  // Get review target (the person being reviewed)
  const reviewTarget = reviewType === "buyer" ? transaction.buyer : transaction.seller;
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isSuccess ? "Review Submitted" : `Review ${reviewType === "buyer" ? "Buyer" : "Seller"}`}
          </DialogTitle>
          <DialogDescription>
            {isSuccess 
              ? "Thank you for submitting your review. This helps build trust in our marketplace."
              : `Please share your experience with ${reviewTarget.name}.`
            }
          </DialogDescription>
        </DialogHeader>
      
        {isSuccess ? (
          <div className="flex flex-col items-center justify-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold text-center">Review Submitted!</h3>
            <p className="text-center text-neutral-600">
              Thank you for taking the time to review. This helps create a better marketplace for everyone.
            </p>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="flex items-center space-x-4 mb-4">
                <div className="w-16 h-16 rounded overflow-hidden">
                  <LegoImage 
                    src={transaction.listing.legoSet.imageUrl} 
                    alt={transaction.listing.legoSet.name} 
                    setNumber={transaction.listing.legoSet.setNumber}
                    size="sm"
                  />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium">{transaction.listing.legoSet.name}</h3>
                  <p className="text-sm text-neutral-500">{transaction.listing.legoSet.setNumber}</p>
                  <p className="text-sm text-neutral-500">Transaction ID: #{transaction.id}</p>
                </div>
              </div>
              
              <Separator />
              
              <FormField
                control={form.control}
                name="rating"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Overall Rating</FormLabel>
                    <FormControl>
                      <div className="space-y-2">
                        {renderStars(field.value, (rating) => form.setValue("rating", rating))}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              {reviewType === "buyer" && (
                <>
                  <FormField
                    control={form.control}
                    name="itemCondition"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormLabel>Item Condition</FormLabel>
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="flex flex-col space-y-1"
                          >
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="as_described" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                As described
                              </FormLabel>
                            </FormItem>
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="better" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Better than described
                              </FormLabel>
                            </FormItem>
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="worse" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Worse than described
                              </FormLabel>
                            </FormItem>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="shippingSpeed"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormLabel>Shipping Speed</FormLabel>
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="flex flex-col space-y-1"
                          >
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="fast" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Fast shipping
                              </FormLabel>
                            </FormItem>
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="average" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Average shipping time
                              </FormLabel>
                            </FormItem>
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="slow" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Slow shipping
                              </FormLabel>
                            </FormItem>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
              
              {reviewType === "seller" && (
                <>
                  <FormField
                    control={form.control}
                    name="communicationRating"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Communication Rating</FormLabel>
                        <FormControl>
                          <div className="space-y-2">
                            {renderStars(field.value || 5, (rating) => form.setValue("communicationRating", rating))}
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="paymentPromptness"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormLabel>Payment Promptness</FormLabel>
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="flex flex-col space-y-1"
                          >
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="prompt" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Prompt payment
                              </FormLabel>
                            </FormItem>
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="average" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Average payment time
                              </FormLabel>
                            </FormItem>
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="slow" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                Slow payment
                              </FormLabel>
                            </FormItem>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
              
              <FormField
                control={form.control}
                name="comment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Comments</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder={`Share your experience with ${reviewTarget.name}...`} 
                        className="resize-none" 
                        {...field} 
                      />
                    </FormControl>
                    <FormDescription>
                      Your review will be visible to other users.
                    </FormDescription>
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
                  disabled={submitReviewMutation.isPending}
                >
                  {submitReviewMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit Review"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}