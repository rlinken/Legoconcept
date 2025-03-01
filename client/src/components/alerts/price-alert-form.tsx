import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { insertPriceAlertSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

// Extend the price alert schema with form validation
const formSchema = insertPriceAlertSchema.extend({
  setId: z.number({
    required_error: "Please select a LEGO set",
  }),
  targetPrice: z.number({
    required_error: "Please enter a target price",
  }).positive("Price must be positive"),
  alertType: z.enum(["above", "below", "percentage_increase"], {
    required_error: "Please select an alert type",
  }),
  percentage: z.number().nullable().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface PriceAlertFormProps {
  userId: number;
  setId?: number;
  setNumber?: string;
  setName?: string;
  currentValue?: number;
  onSuccess?: () => void;
}

export function PriceAlertForm({ userId, setId, setNumber, setName, currentValue, onSuccess }: PriceAlertFormProps) {
  const { toast } = useToast();
  const [isPercentageAlert, setIsPercentageAlert] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      userId,
      setId: setId || 0,
      targetPrice: currentValue || 0,
      alertType: "above",
      percentage: null,
      isActive: true
    }
  });

  // Handle form submission
  const onSubmit = async (data: FormValues) => {
    try {
      // If it's not a percentage alert, ensure percentage is null
      if (data.alertType !== "percentage_increase") {
        data.percentage = null;
      }

      const res = await apiRequest("POST", "/api/price-alerts", data);
      const alert = await res.json();
      
      toast({
        title: "Price alert created",
        description: `You will be notified when price conditions are met for ${setName || 'this set'}.`,
      });
      
      // Invalidate any price alert queries
      queryClient.invalidateQueries({ queryKey: ["/api/price-alerts"] });
      
      if (onSuccess) {
        onSuccess();
      }
      
      form.reset();
    } catch (error) {
      toast({
        title: "Error creating price alert",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
    }
  };

  // Update the form when alertType changes
  const handleAlertTypeChange = (value: string) => {
    const isPercentage = value === "percentage_increase";
    setIsPercentageAlert(isPercentage);
    
    // Adjust form data based on alert type
    if (isPercentage) {
      form.setValue("percentage", 10); // Default 10% increase
    } else {
      form.setValue("percentage", null);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {!setId && (
          <FormField
            control={form.control}
            name="setId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>LEGO Set</FormLabel>
                <FormControl>
                  <Input type="number" placeholder="Enter set ID" {...field} onChange={e => field.onChange(parseInt(e.target.value))} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="alertType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Alert Type</FormLabel>
              <Select
                onValueChange={(value) => {
                  field.onChange(value);
                  handleAlertTypeChange(value);
                }}
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select alert type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="above">Price Above</SelectItem>
                  <SelectItem value="below">Price Below</SelectItem>
                  <SelectItem value="percentage_increase">Percentage Increase</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="targetPrice"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {isPercentageAlert ? "Base Price" : "Target Price"}
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="0.01"
                  placeholder={isPercentageAlert ? "Enter base price" : "Enter target price"}
                  {...field}
                  onChange={(e) => field.onChange(parseFloat(e.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {isPercentageAlert && (
          <FormField
            control={form.control}
            name="percentage"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Percentage Increase</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="Enter percentage increase"
                    {...field}
                    value={field.value === null ? "" : field.value}
                    onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <Button type="submit" className="w-full">
          Create Price Alert
        </Button>
      </form>
    </Form>
  );
}