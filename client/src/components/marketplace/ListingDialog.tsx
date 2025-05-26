import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { LegoSet, MarketListingWithDetails, insertMarketListingSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { formatPrice } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";

import { PenSquare } from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle,
} from "@/components/ui/dialog";
import { 
  Form, 
  FormControl, 
  FormDescription, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage 
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";

interface ListingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  set: LegoSet;
  setId: number;
  userId: number;
  userHasListing: boolean;
  userCollectionForSale: boolean;
  marketListings: MarketListingWithDetails[];
  onSuccess?: () => void;
}

// Create a more strict version of the insertMarketListingSchema
const listingFormSchema = insertMarketListingSchema.extend({
  price: z.coerce.number().min(1, "Price must be greater than $0"),
  condition: z.string().min(1, "Please select a condition"),
  description: z.string().min(10, "Description must be at least 10 characters").max(1000, "Description cannot exceed 1000 characters"),
});

// Form type
type ListingFormValues = z.infer<typeof listingFormSchema>;

export function ListingDialog({
  open,
  onOpenChange,
  set,
  setId,
  userId,
  userHasListing,
  userCollectionForSale,
  marketListings,
  onSuccess
}: ListingDialogProps) {
  const { toast } = useToast();
  
  // Form for the listing dialog
  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: {
      setId,
      userId,
      price: 0,
      condition: 'new', // Set a default condition
      description: '',
      status: 'active'
    },
    mode: 'onChange' // Validate on change to catch issues early
  });
  
  // Update form values when set data is loaded
  useEffect(() => {
    if (set) {
      form.setValue('price', set.currentValue || 0);
    }
    
    // If user has a listing, pre-fill with existing data
    if (userHasListing) {
      const userListing = marketListings.find(
        listing => listing.userId === userId && listing.setId === setId
      );
      
      if (userListing) {
        form.setValue('price', userListing.price);
        form.setValue('condition', userListing.condition);
        form.setValue('description', userListing.description || '');
      }
    }
  }, [set, userHasListing, marketListings, form, userId, setId]);
  
  // Create or update listing mutation
  const createListingMutation = useMutation({
    mutationFn: async (data: ListingFormValues) => {
      console.log("Creating listing with data:", data);
      
      // Check if this is an update or a new listing
      const existingListing = marketListings.find(
        listing => listing.userId === userId && listing.setId === setId
      );
      
      try {
        if (existingListing && existingListing.id) {
          // This is an update to an existing listing
          console.log("Updating existing listing:", existingListing.id);
          const res = await apiRequest(
            "PATCH",
            `/api/marketplace/${existingListing.id}`,
            data
          );
          const responseData = await res.json();
          return { updated: true, data: responseData };
        } else {
          // This is a new listing
          console.log("Creating new listing");
          const res = await apiRequest(
            "POST",
            "/api/marketplace",
            data
          );
          const responseData = await res.json();
          return { updated: false, data: responseData };
        }
      } catch (error) {
        console.error("Error in listing mutation:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      onOpenChange(false);
      form.reset();
      
      // Call onSuccess callback if provided
      if (onSuccess) {
        onSuccess();
      }
      
      // Show different toast messages for create vs update
      if (result.updated) {
        toast({
          title: "Listing updated",
          description: "Your listing has been updated on the marketplace",
        });
      } else {
        toast({
          title: "Listing created",
          description: "Your listing has been published to the marketplace",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Failed to save listing",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Handle form submission
  const onSubmit = (data: ListingFormValues) => {
    // Check for errors before submitting
    if (Object.keys(form.formState.errors).length > 0) {
      console.error('Form validation errors:', form.formState.errors);
      
      toast({
        title: "Validation Errors",
        description: "Please fix the highlighted errors before submitting.",
        variant: "destructive"
      });
      return;
    }
    
    // Make sure required fields are present
    if (!data.setId || !data.userId || !data.price) {
      console.error('Missing required fields:', { setId: data.setId, userId: data.userId, price: data.price });
      toast({
        title: "Missing Information",
        description: "Some required information is missing. Please try again.",
        variant: "destructive"
      });
      return;
    }
    
    // Make sure price is a valid number
    if (isNaN(data.price) || data.price <= 0) {
      console.error('Invalid price:', data.price);
      toast({
        title: "Invalid Price",
        description: "Please enter a valid price greater than $0.",
        variant: "destructive"
      });
      return;
    }
    
    // Submit the form data to the mutation
    try {
      createListingMutation.mutate(data);
    } catch (error) {
      console.error('Error submitting listing:', error);
      toast({
        title: "Submission Error",
        description: "There was an error creating your listing. Please try again.",
        variant: "destructive"
      });
    }
  };
  
  // Delete listing mutation
  const deleteListingMutation = useMutation({
    mutationFn: async () => {
      // Find user's listing to get its ID
      const userListing = marketListings.find(listing => 
        listing.userId === userId && listing.setId === setId
      );
      
      if (!userListing || !userListing.id) {
        throw new Error('Listing not found');
      }
      
      // Call API to delete the listing
      await apiRequest(
        "DELETE", 
        `/api/marketplace/${userListing.id}`
      );
    },
    onSuccess: () => {
      onOpenChange(false);
      form.reset();
      
      // Call onSuccess callback if provided
      if (onSuccess) {
        onSuccess();
      }
      
      toast({
        title: "Listing removed",
        description: "Your listing has been removed from the marketplace",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to remove listing",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{(userHasListing || userCollectionForSale) ? `Manage Listing: ${set.name}` : `List ${set.name} for Sale`}</DialogTitle>
          <DialogDescription>
            {(userHasListing || userCollectionForSale) 
              ? "Update or remove your listing from the marketplace."
              : "Create a listing for this LEGO set on the marketplace."}
          </DialogDescription>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Price ($)</FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      min="0.01" 
                      step="0.01" 
                      placeholder="0.00" 
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    Suggested price: {formatPrice(set.currentValue)}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="condition"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Condition</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select condition" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="new">New (Sealed)</SelectItem>
                      <SelectItem value="new_opened">New (Opened Box)</SelectItem>
                      <SelectItem value="used_complete">Used (Complete)</SelectItem>
                      <SelectItem value="used_incomplete">Used (Incomplete)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe your LEGO set, including any special features or damage" 
                      className="resize-none" 
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    <div className="mt-2">
                      <p className="text-xs font-medium mb-2 flex items-center gap-1.5">
                        <span className="text-primary">
                          <PenSquare className="h-3.5 w-3.5" />
                        </span>
                        Quick description templates:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm" 
                          className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                          onClick={() => field.onChange((field.value ? field.value + " " : "") + "Brand new, sealed box. Never opened.")}
                        >
                          Sealed
                        </Button>
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm" 
                          className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                          onClick={() => field.onChange((field.value ? field.value + " " : "") + "Complete set with original box and instructions. All pieces included.")}
                        >
                          Complete
                        </Button>
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm" 
                          className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                          onClick={() => field.onChange((field.value ? field.value + " " : "") + "Box has some shelf wear. All pieces included.")}
                        >
                          Box Wear
                        </Button>
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm" 
                          className="h-auto py-1.5 px-2.5 text-xs hover:bg-primary/10"
                          onClick={() => field.onChange((field.value ? field.value + " " : "") + "Built once and displayed. Disassembled for sale.")}
                        >
                          Displayed
                        </Button>
                      </div>
                    </div>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <DialogFooter className={(userHasListing || userCollectionForSale) ? "flex flex-col space-y-2 sm:flex-row sm:justify-between sm:space-y-0" : "sm:justify-between"}>
              {(userHasListing || userCollectionForSale) && (
                <Button 
                  type="button" 
                  variant="destructive"
                  className="w-full sm:w-auto order-1 sm:order-none"
                  onClick={() => deleteListingMutation.mutate()}
                  disabled={deleteListingMutation.isPending}
                >
                  {deleteListingMutation.isPending ? 'Removing...' : 'Remove Listing'}
                </Button>
              )}
              <div className={`flex space-x-2 ${(userHasListing || userCollectionForSale) ? "w-full sm:w-auto justify-between" : ""}`}>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => onOpenChange(false)}
                  disabled={createListingMutation.isPending || deleteListingMutation.isPending}
                  className={(userHasListing || userCollectionForSale) ? "flex-1 sm:flex-none" : ""}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit"
                  disabled={createListingMutation.isPending || deleteListingMutation.isPending}
                  className={(userHasListing || userCollectionForSale) ? "flex-1 sm:flex-none" : ""}
                >
                  {createListingMutation.isPending ? (
                    <>
                      <span className="animate-spin mr-2">⏳</span>
                      {(userHasListing || userCollectionForSale) ? "Updating..." : "Creating..."}
                    </>
                  ) : ((userHasListing || userCollectionForSale) ? "Update Listing" : "Create Listing")}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}