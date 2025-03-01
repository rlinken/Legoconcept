import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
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
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";

// Minifigure type
interface Minifigure {
  id: string;
  setNumber: string;
  name: string;
  numParts: number;
  imageUrl: string;
  setUrl: string;
}

// Define form schema
const formSchema = z.object({
  minifigureId: z.string().min(1, "Minifigure is required"),
  purchasePrice: z.coerce.number().min(0, "Purchase price must be a positive number"),
  purchaseDate: z.date(),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  condition: z.string().min(1, "Condition is required"),
  notes: z.string().optional(),
  forSale: z.boolean().default(false),
});

type FormValues = z.infer<typeof formSchema>;

interface AddMinifigureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function AddMinifigureDialog({ open, onOpenChange, onSuccess }: AddMinifigureDialogProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Minifigure[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedMinifigure, setSelectedMinifigure] = useState<Minifigure | null>(null);

  // Initialize form
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      minifigureId: "",
      purchasePrice: 0,
      purchaseDate: new Date(),
      quantity: 1,
      condition: "New",
      notes: "",
      forSale: false,
    },
  });

  // Add minifigure to collection mutation
  const addMinifigureMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      return await apiRequest("POST", "/api/minifigure-collections", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/minifigure-collections"] });
      toast({
        title: "Minifigure added",
        description: "The minifigure has been added to your collection.",
      });
      form.reset();
      setSelectedMinifigure(null);
      setSearchResults([]);
      onSuccess?.();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to add minifigure: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Search for minifigures mutation
  const searchMinifiguresMutation = useMutation({
    mutationFn: async (query: string) => {
      const response = await apiRequest("GET", `/api/minifigures/search?query=${encodeURIComponent(query)}`);
      return await response.json();
    },
    onSuccess: (data: Minifigure[]) => {
      setSearchResults(data);
      setIsSearching(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to search minifigures: ${error.message}`,
        variant: "destructive",
      });
      setIsSearching(false);
    },
  });

  // Handle search
  const handleSearch = () => {
    if (!searchQuery || searchQuery.length < 3) return;
    
    setIsSearching(true);
    searchMinifiguresMutation.mutate(searchQuery);
  };

  // Handle minifigure selection
  const handleMinifigureSelection = (minifigure: Minifigure) => {
    setSelectedMinifigure(minifigure);
    form.setValue("minifigureId", minifigure.id);
  };

  // Handle form submission
  const onSubmit = (data: FormValues) => {
    if (!selectedMinifigure) {
      toast({
        title: "Select a minifigure",
        description: "Please select a minifigure from the search results.",
        variant: "destructive",
      });
      return;
    }
    
    addMinifigureMutation.mutate(data);
  };

  // Mock data for demo minifigures (in a real app, these would come from the API)
  const demoMinifigures: Minifigure[] = [
    {
      id: "fig-001",
      setNumber: "sw0001",
      name: "Darth Vader",
      numParts: 5,
      imageUrl: "https://img.bricklink.com/ItemImage/MN/0/sw0001.png",
      setUrl: ""
    },
    {
      id: "fig-002",
      setNumber: "sw0002",
      name: "Stormtrooper",
      numParts: 4,
      imageUrl: "https://img.bricklink.com/ItemImage/MN/0/sw0188.png",
      setUrl: ""
    },
    {
      id: "fig-003",
      setNumber: "hp116",
      name: "Harry Potter",
      numParts: 4,
      imageUrl: "https://img.bricklink.com/ItemImage/MN/0/hp116.png",
      setUrl: ""
    }
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add Minifigure to Collection</DialogTitle>
          <DialogDescription>
            Search for a minifigure and add it to your collection.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="Search for minifigures..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <Button 
                type="button"
                onClick={handleSearch}
                disabled={searchQuery.length < 3 || isSearching}
              >
                {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
              </Button>
            </div>

            {searchResults.length > 0 || demoMinifigures.length > 0 ? (
              <div className="border rounded-md max-h-48 overflow-auto">
                <div className="p-2 space-y-2">
                  {(searchResults.length > 0 ? searchResults : demoMinifigures).map((minifigure) => (
                    <div
                      key={minifigure.id}
                      className={`
                        flex items-center space-x-3 p-2 rounded-md cursor-pointer
                        ${selectedMinifigure?.id === minifigure.id ? "bg-red-100" : "hover:bg-neutral-100"}
                      `}
                      onClick={() => handleMinifigureSelection(minifigure)}
                    >
                      <div className="w-12 h-12 rounded bg-neutral-100 flex-shrink-0 overflow-hidden">
                        {minifigure.imageUrl ? (
                          <img
                            src={minifigure.imageUrl}
                            alt={minifigure.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-neutral-400">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="font-medium">{minifigure.name}</div>
                        <div className="text-xs text-neutral-500">{minifigure.setNumber}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : isSearching ? (
              <div className="flex justify-center p-4">
                <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
              </div>
            ) : searchQuery.length >= 3 ? (
              <div className="text-sm text-neutral-500 p-2">No results found. Try a different search term.</div>
            ) : null}
          </div>

          {selectedMinifigure && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="flex items-center space-x-3 p-2 border rounded-md bg-neutral-50">
                  <div className="w-16 h-16 rounded bg-neutral-100 flex-shrink-0 overflow-hidden">
                    {selectedMinifigure.imageUrl ? (
                      <img
                        src={selectedMinifigure.imageUrl}
                        alt={selectedMinifigure.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-neutral-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="font-medium">{selectedMinifigure.name}</div>
                    <div className="text-sm text-neutral-500">{selectedMinifigure.setNumber} • {selectedMinifigure.numParts} parts</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="purchasePrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Purchase Price ($)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" min="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity</FormLabel>
                        <FormControl>
                          <Input type="number" min="1" {...field} />
                        </FormControl>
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
                                className={
                                  "w-full pl-3 text-left font-normal"
                                }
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
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              disabled={(date) =>
                                date > new Date() || date < new Date("1900-01-01")
                              }
                              initialFocus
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
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select condition" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="New">New</SelectItem>
                            <SelectItem value="Used">Used</SelectItem>
                            <SelectItem value="Incomplete">Incomplete</SelectItem>
                            <SelectItem value="Sealed">Sealed</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="forSale"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                      <FormControl>
                        <input
                          type="checkbox"
                          checked={field.value}
                          onChange={field.onChange}
                          className="h-4 w-4 accent-red-600"
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>List for sale</FormLabel>
                        <p className="text-sm text-neutral-500">
                          Make this minifigure available for sale in the marketplace
                        </p>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Add any additional notes about this minifigure..."
                          className="resize-none"
                          {...field}
                        />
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
                    disabled={addMinifigureMutation.isPending}
                  >
                    {addMinifigureMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      "Add to Collection"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}