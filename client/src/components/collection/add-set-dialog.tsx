import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertUserCollectionSchema } from "@shared/schema";
import { LegoSet } from "@shared/schema";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface AddSetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

// Custom schema for the form with proper typing
const formSchema = z.object({
  userId: z.number(),
  setId: z.number(),
  purchasePrice: z.number().min(0, "Price must be at least 0"),
  purchaseDate: z.date(),
  condition: z.string().min(1, "Please select a condition"),
  conditionDetails: z.object({
    isSealed: z.boolean().default(false),
    hasBox: z.boolean().default(true),
    boxCondition: z.string().default('Good'),
    hasInstructions: z.boolean().default(true),
    isComplete: z.boolean().default(true),
    hasMissingPieces: z.boolean().default(false),
    missingPieceCount: z.number().default(0),
    hasMissingMinifigs: z.boolean().default(false),
    hasStickers: z.boolean().default(false),
    stickersApplied: z.boolean().default(false),
    additionalIssues: z.array(z.string()).default([]),
  }).optional(),
  forSale: z.boolean(),
  askingPrice: z.number().optional().or(z.undefined()),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function AddSetDialog({ open, onOpenChange, onSuccess }: AddSetDialogProps) {
  const { userId } = useApp();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSet, setSelectedSet] = useState<LegoSet | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      userId: (userId ?? 1) as number,
      setId: 0,
      purchasePrice: 0,
      purchaseDate: new Date(),
      condition: "New",
      conditionDetails: {
        isSealed: false,
        hasBox: true,
        boxCondition: "Excellent",
        hasInstructions: true,
        isComplete: true,
        hasMissingPieces: false,
        missingPieceCount: 0,
        hasMissingMinifigs: false,
        hasStickers: true,
        stickersApplied: false,
        additionalIssues: [],
      },
      forSale: false,
      askingPrice: undefined,
      notes: "",
    },
  });

  const { data: searchResults = [], isLoading: isSearching } = useQuery<LegoSet[]>({
    queryKey: [`/api/pricing/search?q=${encodeURIComponent(searchTerm)}`],
    // Transform response to match our expected format
    select: (data) => {
      // The pricing search API returns an object with a results array
      return data.results || [];
    },
    enabled: searchTerm.length > 2,
  });

  const addCollectionMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      console.log("Submitting form data:", data);
      const response = await apiRequest("POST", "/api/collections", data);
      const responseData = await response.json();
      console.log("Response data:", responseData);
      return responseData;
    },
    onSuccess: () => {
      toast({
        title: "Set added",
        description: "The set has been added to your collection.",
      });
      form.reset();
      setSelectedSet(null);
      setSearchTerm("");
      onOpenChange(false);
      
      // Invalidate the collections query to refresh the data
      queryClient.invalidateQueries({ queryKey: ['/api/collections/1'] });
      
      if (onSuccess) onSuccess();
    },
    onError: (error: any) => {
      console.error("Form submission error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to add set",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormValues) => {
    if (!selectedSet) {
      toast({
        title: "Error",
        description: "Please select a Lego set.",
        variant: "destructive",
      });
      return;
    }

    // If for sale, ensure asking price is set
    if (data.forSale && !data.askingPrice) {
      data.askingPrice = selectedSet.currentValue;
    }

    // If not for sale, ensure asking price is undefined
    if (!data.forSale) {
      data.askingPrice = undefined;
    }

    addCollectionMutation.mutate(data);
  };

  // Add mutation to save a set from Rebrickable to our database
  const saveSetMutation = useMutation({
    mutationFn: async (set: LegoSet) => {
      const response = await apiRequest("POST", "/api/sets", set);
      return await response.json();
    },
    onSuccess: (newSet: LegoSet) => {
      // Update our selected set with the ID from the database
      setSelectedSet(newSet);
      form.setValue("setId", newSet.id);
      
      // Show success notification
      toast({
        title: "Set added to database",
        description: `${newSet.name} has been added to our database.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to add set to database: ${error.message}`,
        variant: "destructive",
      });
    }
  });

  const handleSetSelection = async (set: LegoSet) => {
    setSelectedSet(set);
    
    // If the set has an ID of 0, it came from Rebrickable and needs to be saved to our database
    if (set.id === 0) {
      // Show loading state
      toast({
        title: "Adding set to database",
        description: "Please wait while we add this set to our database...",
      });
      
      // Try to save to our database first
      saveSetMutation.mutate(set);
    } else {
      // Set is already in our database, just use it
      form.setValue("setId", set.id);
    }
    
    // Populate form with set data
    form.setValue("purchasePrice", set.retailPrice);
    if (form.getValues("forSale")) {
      form.setValue("askingPrice", set.currentValue);
    }
    
    // Clear search term
    setSearchTerm("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] flex flex-col p-0 w-[90vw] max-w-[95vw] h-auto max-h-[90vh] overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle>Add Set to Collection</DialogTitle>
          <DialogDescription>
            Add a Lego set to your collection to track its value over time.
          </DialogDescription>
        </DialogHeader>
        
        <div className="p-6 pt-2 overflow-y-auto flex-1">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-3">
                <div>
                  <FormLabel>Set Number or Name</FormLabel>
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="e.g. 21327 or LEGO Ideas Typewriter"
                      className="pl-10 text-black dark:text-white"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      disabled={!!selectedSet}
                      autoComplete="off"
                    />
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400 h-4 w-4" />
                    {selectedSet && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6"
                        onClick={() => {
                          setSelectedSet(null);
                          form.setValue("setId", 0);
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {/* Display search results with improved mobile accessibility */}
                  {searchTerm.length > 2 && !selectedSet && (
                    <div className="mt-2 max-h-[250px] overflow-y-auto border rounded-md absolute z-50 left-0 right-0 bg-white shadow-lg">
                      {isSearching ? (
                        <div className="p-4 text-sm text-neutral-500 text-center">Searching...</div>
                      ) : searchResults.length === 0 ? (
                        <div className="p-4 text-sm text-neutral-500 text-center">No results found</div>
                      ) : (
                        <ul className="divide-y">
                          {searchResults.map((set) => (
                            <li
                              key={set.id}
                              className="p-3 hover:bg-neutral-100 active:bg-neutral-200 cursor-pointer"
                              onClick={() => handleSetSelection(set)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center min-w-0 flex-1">
                                  <div className="w-10 h-10 mr-3 flex-shrink-0">
                                    <img
                                      src={set.imageUrl}
                                      alt={set.name}
                                      className="w-full h-full object-cover rounded"
                                      onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.onerror = null; // Prevent infinite callback loop
                                        target.src = "/static/default-lego-image.svg";
                                      }}
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="font-medium text-sm truncate">{set.name}</div>
                                    <div className="text-xs text-neutral-500">
                                      {set.setNumber} · {set.theme || "Various"}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-right ml-2">
                                  <div className="font-semibold text-sm">${set.currentValue}</div>
                                  <div className="text-xs text-amber-600 font-medium">
                                    {set.isRetired ? "Retired" : "Available"}
                                  </div>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Display selected set */}
                  {selectedSet && (
                    <div className="mt-2 border rounded-md p-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center min-w-0 flex-1">
                          <div className="w-10 h-10 mr-3 flex-shrink-0">
                            <img
                              src={selectedSet.imageUrl}
                              alt={selectedSet.name}
                              className="w-full h-full object-cover rounded"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-sm truncate">{selectedSet.name}</div>
                            <div className="text-xs text-neutral-500">
                              {selectedSet.setNumber} · {selectedSet.theme}
                            </div>
                          </div>
                        </div>
                        <div className="text-right ml-2">
                          <div className="font-semibold text-sm">${selectedSet.currentValue}</div>
                          <div className="text-xs text-amber-600 font-medium">
                            {selectedSet.isRetired ? "Retired" : "Available"}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <FormField
                  control={form.control}
                  name="purchasePrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Purchase Price</FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Enter the price you paid"
                            className="pl-10 text-black dark:text-white"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value))}
                          />
                        </FormControl>
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400">$</span>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="purchaseDate"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Purchase Date</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={cn(
                                "pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(field.value, "PPP")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0 z-50 max-w-[95vw]" align="start" sideOffset={4}>
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date > new Date() || date < new Date("1900-01-01")
                            }
                            initialFocus
                            className="rounded-md border shadow p-3"
                          />
                        </PopoverContent>
                      </Popover>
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
                      <Select 
                        onValueChange={(value) => {
                          field.onChange(value);
                          
                          // Set default condition details based on condition selection
                          if (value === "Sealed") {
                            form.setValue("conditionDetails", {
                              isSealed: true,
                              hasBox: true,
                              boxCondition: "Excellent",
                              hasInstructions: true,
                              isComplete: true,
                              hasMissingPieces: false,
                              missingPieceCount: 0,
                              hasMissingMinifigs: false,
                              hasStickers: false,
                              stickersApplied: false,
                              additionalIssues: [],
                            });
                          } else if (value === "New") {
                            form.setValue("conditionDetails", {
                              isSealed: false,
                              hasBox: true,
                              boxCondition: "Excellent",
                              hasInstructions: true,
                              isComplete: true,
                              hasMissingPieces: false,
                              missingPieceCount: 0,
                              hasMissingMinifigs: false,
                              hasStickers: true,
                              stickersApplied: false,
                              additionalIssues: [],
                            });
                          } else if (value === "Open Box") {
                            form.setValue("conditionDetails", {
                              isSealed: false,
                              hasBox: true,
                              boxCondition: "Good",
                              hasInstructions: true,
                              isComplete: true,
                              hasMissingPieces: false,
                              missingPieceCount: 0,
                              hasMissingMinifigs: false,
                              hasStickers: true,
                              stickersApplied: false,
                              additionalIssues: [],
                            });
                          } else if (value === "Used") {
                            form.setValue("conditionDetails", {
                              isSealed: false,
                              hasBox: false,
                              boxCondition: "None",
                              hasInstructions: false,
                              isComplete: true,
                              hasMissingPieces: false,
                              missingPieceCount: 0,
                              hasMissingMinifigs: false,
                              hasStickers: true,
                              stickersApplied: true,
                              additionalIssues: [],
                            });
                          }
                        }} 
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select condition" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent position="popper" sideOffset={4} className="z-[9999] w-full max-w-[90vw]" style={{maxHeight: '200px'}}>
                          <SelectItem value="New">New</SelectItem>
                          <SelectItem value="Used">Used</SelectItem>
                          <SelectItem value="Sealed">Sealed</SelectItem>
                          <SelectItem value="Open Box">Open Box</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Detailed condition fields that appear when not "Sealed" */}
                {form.watch("condition") && form.watch("condition") !== "Sealed" && (
                  <div className="space-y-4 pt-2 border-t">
                    <h3 className="font-medium text-sm">Detailed Condition Information</h3>
                    <p className="text-xs text-neutral-500">
                      Adding accurate condition details helps with more precise valuations.
                    </p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="conditionDetails.hasBox"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Has Original Box</FormLabel>
                              <FormDescription className="text-xs">
                                Original packaging included
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="conditionDetails.hasInstructions"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Has Instructions</FormLabel>
                              <FormDescription className="text-xs">
                                Original instruction manual included
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    {/* Box Condition (only if has box) */}
                    {form.watch("conditionDetails.hasBox") && (
                      <FormField
                        control={form.control}
                        name="conditionDetails.boxCondition"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Box Condition</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select box condition" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent position="popper" sideOffset={4} className="z-[9999] w-full max-w-[90vw]" style={{maxHeight: '200px'}}>
                                <SelectItem value="Excellent">Excellent</SelectItem>
                                <SelectItem value="Good">Good</SelectItem>
                                <SelectItem value="Fair">Fair</SelectItem>
                                <SelectItem value="Poor">Poor</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                    )}
                    
                    {/* Completeness fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="conditionDetails.isComplete"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={(checked) => {
                                  field.onChange(checked);
                                  // If marked as complete, reset missing pieces
                                  if (checked) {
                                    form.setValue("conditionDetails.hasMissingPieces", false);
                                    form.setValue("conditionDetails.missingPieceCount", 0);
                                  } else {
                                    form.setValue("conditionDetails.hasMissingPieces", true);
                                  }
                                }}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Set is Complete</FormLabel>
                              <FormDescription className="text-xs">
                                All pieces included
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="conditionDetails.hasMissingMinifigs"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Missing Minifigures</FormLabel>
                              <FormDescription className="text-xs">
                                One or more minifigures are missing
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    {/* Missing pieces section - only show if not complete */}
                    {!form.watch("conditionDetails.isComplete") && (
                      <FormField
                        control={form.control}
                        name="conditionDetails.missingPieceCount"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Missing Piece Count</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="0"
                                placeholder="Number of missing pieces"
                                className="text-black dark:text-white"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              />
                            </FormControl>
                            <FormDescription>
                              Approximately how many pieces are missing?
                            </FormDescription>
                          </FormItem>
                        )}
                      />
                    )}
                    
                    {/* Stickers section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="conditionDetails.hasStickers"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={(checked) => {
                                  field.onChange(checked);
                                  // If no stickers, can't have applied stickers
                                  if (!checked) {
                                    form.setValue("conditionDetails.stickersApplied", false);
                                  }
                                }}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Has Stickers</FormLabel>
                              <FormDescription className="text-xs">
                                Set includes stickers (applied or not)
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />

                      {form.watch("conditionDetails.hasStickers") && (
                        <FormField
                          control={form.control}
                          name="conditionDetails.stickersApplied"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                              <FormControl>
                                <Checkbox
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                />
                              </FormControl>
                              <div className="space-y-1 leading-none">
                                <FormLabel>Stickers Applied</FormLabel>
                                <FormDescription className="text-xs">
                                  Stickers are already applied to the model
                                </FormDescription>
                              </div>
                            </FormItem>
                          )}
                        />
                      )}
                    </div>
                    
                    {/* Additional issues */}
                    <div className="space-y-2">
                      <FormLabel>Additional Issues (select all that apply)</FormLabel>
                      <div className="grid grid-cols-2 gap-2">
                        {["Discolored", "Scratched", "Damaged", "Dusty", "Faded", "Repaired"].map((issue) => (
                          <FormItem key={issue} className="flex items-center space-x-2">
                            <FormControl>
                              <Checkbox
                                checked={form.watch("conditionDetails.additionalIssues")?.includes(issue) || false}
                                onCheckedChange={(checked) => {
                                  const currentIssues = form.watch("conditionDetails.additionalIssues") || [];
                                  if (checked) {
                                    form.setValue("conditionDetails.additionalIssues", [...currentIssues, issue]);
                                  } else {
                                    form.setValue(
                                      "conditionDetails.additionalIssues",
                                      currentIssues.filter((i) => i !== issue)
                                    );
                                  }
                                }}
                              />
                            </FormControl>
                            <FormLabel className="text-sm font-normal">{issue}</FormLabel>
                          </FormItem>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes (Optional)</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Add any notes about this set" 
                          className="text-black dark:text-white"
                          value={field.value || ""} 
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          name={field.name}
                          ref={field.ref}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="forSale"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(checked) => {
                            field.onChange(checked);
                            if (checked && selectedSet) {
                              form.setValue("askingPrice", selectedSet.currentValue);
                            } else {
                              form.setValue("askingPrice", undefined);
                            }
                          }}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>List this set for sale</FormLabel>
                        <FormDescription>
                          Your set will be listed in the marketplace.
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                {form.watch("forSale") && (
                  <FormField
                    control={form.control}
                    name="askingPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Asking Price</FormLabel>
                        <div className="relative">
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Enter your asking price"
                              className="pl-10 text-black dark:text-white"
                              value={field.value || ""}
                              onChange={(e) => field.onChange(parseFloat(e.target.value))}
                            />
                          </FormControl>
                          <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400">$</span>
                        </div>
                        {selectedSet && (
                          <FormDescription>
                            Recommended price: ${selectedSet.currentValue.toFixed(2)}
                          </FormDescription>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </form>
          </Form>
        </div>
        
        {/* Sticky footer */}
        <div className="p-4 border-t bg-white sticky bottom-0 mt-auto">
          <div className="flex justify-end gap-2">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button 
              type="submit"
              variant="default"
              onClick={() => document.querySelector('form')?.requestSubmit()}
              disabled={addCollectionMutation.isPending || !selectedSet || saveSetMutation.isPending}
            >
              {addCollectionMutation.isPending || saveSetMutation.isPending ? "Adding..." : "Add to Collection"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
