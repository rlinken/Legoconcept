import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertPriceAlertSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { LegoSet } from "@shared/schema";
import { formatPrice } from "@/lib/utils";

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
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Check, ChevronsUpDown } from "lucide-react";

// Extend the price alert schema with more validation
const formSchema = insertPriceAlertSchema.extend({
  // Make sure target price and percentage are positive numbers
  targetPrice: z.coerce.number().min(0.01, "Price must be greater than 0"),
  percentage: z.coerce.number().min(1, "Percentage must be at least 1%").optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface PriceAlertFormProps {
  userId: number | null;
  setId?: number;
  setNumber?: string;
  setName?: string;
  currentValue?: number;
  onSuccess?: () => void;
}

export function PriceAlertForm({ userId, setId, setNumber, setName, currentValue, onSuccess }: PriceAlertFormProps) {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [showSetSelector, setShowSetSelector] = useState(!setId);
  
  // Setup form with default values
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      userId: userId || 0, // Default to 0 if userId is null
      setId: setId || 0,
      targetPrice: currentValue || 0,
      alertType: "below",
      isActive: true,
    },
  });

  // Search for sets when user types
  const { data: searchResults, isLoading: isSearching } = useQuery<{ results: LegoSet[] }>({
    queryKey: ["/api/search", searchTerm],
    queryFn: async ({ signal }) => {
      if (!searchTerm || searchTerm.length < 2) return { results: [] };
      
      const response = await fetch(`/api/search?q=${encodeURIComponent(searchTerm)}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to search sets");
      }
      return response.json();
    },
    enabled: searchTerm.length >= 2 && showSetSelector,
  });

  // Create price alert mutation
  const createAlertMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      return apiRequest("POST", "/api/price-alerts", data);
    },
    onSuccess: () => {
      toast({
        title: "Price alert created",
        description: "You'll be notified when the price condition is met",
      });
      
      // Reset form
      form.reset();
      
      // Refresh price alerts list
      queryClient.invalidateQueries({ queryKey: ["/api/price-alerts", userId] });
      
      // Call onSuccess callback if provided
      if (onSuccess) {
        onSuccess();
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create price alert",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (data: FormValues) => {
    createAlertMutation.mutate(data);
  };

  // Get alert type label
  const getAlertTypeLabel = (type: string) => {
    switch(type) {
      case "above": return "Price rises above";
      case "below": return "Price falls below";
      case "percentage_increase": return "Price increases by %";
      case "percentage_decrease": return "Price decreases by %";
      default: return type;
    }
  };

  // Handle set selection
  const handleSetSelection = (set: LegoSet) => {
    form.setValue("setId", set.id);
    setShowSetSelector(false);
    
    // Update target price based on current value
    if (set.currentValue) {
      form.setValue("targetPrice", set.currentValue);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Set Selector (only shown if setId not provided) */}
        {showSetSelector && (
          <FormField
            control={form.control}
            name="setId"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>LEGO Set</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        role="combobox"
                        className="justify-between"
                      >
                        {field.value && searchResults?.results
                          ? searchResults.results.find(set => set.id === field.value)?.name || "Select set"
                          : "Select set"}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-[300px]">
                    <Command>
                      <CommandInput 
                        placeholder="Search LEGO sets..." 
                        onValueChange={setSearchTerm}
                      />
                      {isSearching && (
                        <div className="py-6 text-center">
                          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                          <p className="text-sm text-muted-foreground mt-2">Searching sets...</p>
                        </div>
                      )}
                      <CommandEmpty>No sets found.</CommandEmpty>
                      <CommandGroup className="max-h-[300px] overflow-auto">
                        {searchResults?.results?.map((set) => (
                          <CommandItem
                            key={set.id}
                            value={set.id.toString()}
                            onSelect={() => handleSetSelection(set)}
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${field.value === set.id ? "opacity-100" : "opacity-0"}`}
                            />
                            <div className="flex flex-col">
                              <span>{set.name}</span>
                              <span className="text-xs text-muted-foreground">
                                #{set.setNumber} - {formatPrice(set.currentValue)}
                              </span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
                <FormDescription>
                  Search for the LEGO set you want to track.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        
        {/* If set is already selected, show info */}
        {!showSetSelector && setName && (
          <div className="rounded-lg bg-muted p-3 mb-4">
            <p className="font-medium">{setName}</p>
            <p className="text-sm text-muted-foreground">
              {setNumber && `#${setNumber}`}{" "}
              {currentValue && `- Current value: ${formatPrice(currentValue)}`}
            </p>
          </div>
        )}

        {/* Alert Type */}
        <FormField
          control={form.control}
          name="alertType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Alert Type</FormLabel>
              <Select 
                onValueChange={(value) => {
                  field.onChange(value);
                  
                  // Reset percentage when switching alert types
                  if (!value.includes("percentage")) {
                    form.setValue("percentage", undefined);
                  }
                }}
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select alert type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="above">Price rises above</SelectItem>
                  <SelectItem value="below">Price falls below</SelectItem>
                  <SelectItem value="percentage_increase">Price increases by %</SelectItem>
                  <SelectItem value="percentage_decrease">Price decreases by %</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                Choose how you want to be alerted about price changes.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Target Price */}
        <FormField
          control={form.control}
          name="targetPrice"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {getAlertTypeLabel(form.watch("alertType")).replace(" %", "")}
              </FormLabel>
              <FormControl>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground">
                    $
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    className="pl-8"
                    {...field}
                    onChange={(e) => field.onChange(parseFloat(e.target.value))}
                  />
                </div>
              </FormControl>
              <FormDescription>
                {form.watch("alertType").includes("above")
                  ? "You'll be notified when the price goes above this value."
                  : "You'll be notified when the price falls below this value."}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Percentage (only for percentage alerts) */}
        {form.watch("alertType").includes("percentage") && (
          <FormField
            control={form.control}
            name="percentage"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Percentage Change</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      type="number"
                      min="1"
                      max="100"
                      className="pr-8"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                    />
                    <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground">
                      %
                    </span>
                  </div>
                </FormControl>
                <FormDescription>
                  {form.watch("alertType").includes("increase")
                    ? "You'll be notified when the price increases by this percentage."
                    : "You'll be notified when the price decreases by this percentage."}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <Button 
          type="submit" 
          className="w-full"
          disabled={createAlertMutation.isPending}
        >
          {createAlertMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...
            </>
          ) : (
            "Create Alert"
          )}
        </Button>
      </form>
    </Form>
  );
}