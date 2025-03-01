import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useDebounce } from "@/hooks/use-debounce";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface Minifigure {
  id: string;
  setNumber: string;
  name: string;
  numParts: number;
  imageUrl: string;
  setUrl: string;
}

const formSchema = z.object({
  minifigureId: z.string().min(1, "Minifigure is required"),
  purchasePrice: z.coerce.number().min(0, "Price must be a positive number"),
  purchaseDate: z.string().min(1, "Purchase date is required"),
  condition: z.string().min(1, "Condition is required"),
  notes: z.string().optional(),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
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
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const [searchResults, setSearchResults] = useState<Minifigure[]>([]);
  const [selectedMinifigure, setSelectedMinifigure] = useState<Minifigure | null>(null);
  const [searching, setSearching] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      minifigureId: "",
      purchasePrice: 0,
      purchaseDate: new Date().toISOString().split("T")[0],
      condition: "New",
      notes: "",
      quantity: 1,
      forSale: false,
    },
  });

  // Mutation to add a minifigure to collection
  const addMinifigureMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      return await apiRequest("POST", "/api/minifigure-collections", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/minifigure-collections'] });
      toast({
        title: "Minifigure added",
        description: "The minifigure has been added to your collection successfully.",
      });
      form.reset();
      setSelectedMinifigure(null);
      setSearchTerm("");
      setSearchResults([]);
      if (onSuccess) onSuccess();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to add minifigure: ${error.message}`,
        variant: "destructive",
      });
    }
  });

  // Search for minifigures
  const searchMinifigures = useMutation({
    mutationFn: async (query: string) => {
      // In a real implementation, this would hit an API endpoint
      setSearching(true);
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Mock data to simulate search results
      return [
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
          setNumber: "sw0188",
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
      ].filter(fig => 
        fig.name.toLowerCase().includes(query.toLowerCase()) || 
        fig.setNumber.toLowerCase().includes(query.toLowerCase())
      );
    },
    onSuccess: (data) => {
      setSearchResults(data);
      setSearching(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Search failed",
        description: error.message,
        variant: "destructive",
      });
      setSearching(false);
    }
  });

  // When search term changes, search for minifigures
  const handleSearch = () => {
    if (debouncedSearchTerm.length >= 3) {
      searchMinifigures.mutate(debouncedSearchTerm);
    } else {
      setSearchResults([]);
    }
  };

  // When debounced search term changes, perform search
  useEffect(() => {
    if (debouncedSearchTerm.length >= 3) {
      handleSearch();
    }
  }, [debouncedSearchTerm]);

  const handleMinifigureSelection = (minifigure: Minifigure) => {
    setSelectedMinifigure(minifigure);
    form.setValue("minifigureId", minifigure.id);
  };

  const onSubmit = (data: FormValues) => {
    if (!selectedMinifigure) {
      toast({
        title: "No minifigure selected",
        description: "Please select a minifigure from the search results",
        variant: "destructive",
      });
      return;
    }

    addMinifigureMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Minifigure to Collection</DialogTitle>
          <DialogDescription>
            Search for a minifigure and add it to your collection with purchase details.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search Section */}
          {!selectedMinifigure && (
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    type="text"
                    placeholder="Search by name or number (min 3 characters)"
                    className="pl-9"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={handleSearch}
                  disabled={debouncedSearchTerm.length < 3 || searching}
                >
                  {searching ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
                  Search
                </Button>
              </div>

              {searching && <div className="text-center py-4">Searching for minifigures...</div>}

              {!searching && searchResults.length === 0 && debouncedSearchTerm.length >= 3 && (
                <div className="text-center py-4 text-gray-500">
                  No minifigures found. Try a different search term.
                </div>
              )}

              {!searching && searchResults.length > 0 && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {searchResults.map((minifigure) => (
                    <div
                      key={minifigure.id}
                      className="border rounded-lg p-4 cursor-pointer hover:bg-gray-50"
                      onClick={() => handleMinifigureSelection(minifigure)}
                    >
                      <div className="flex items-center space-x-4">
                        <div className="h-16 w-16 relative flex-shrink-0">
                          <img
                            src={minifigure.imageUrl || "https://via.placeholder.com/150?text=No+Image"}
                            alt={minifigure.name}
                            className="h-full w-full object-contain"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "https://via.placeholder.com/150?text=No+Image";
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{minifigure.name}</p>
                          <p className="text-sm text-gray-500">{minifigure.setNumber}</p>
                          <p className="text-xs text-gray-400">{minifigure.numParts} parts</p>
                        </div>
                        <Button size="sm" variant="ghost">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Selected Minifigure */}
          {selectedMinifigure && (
            <div className="flex items-center space-x-4 border rounded-lg p-4 bg-gray-50">
              <div className="h-20 w-20 relative flex-shrink-0">
                <img
                  src={selectedMinifigure.imageUrl || "https://via.placeholder.com/150?text=No+Image"}
                  alt={selectedMinifigure.name}
                  className="h-full w-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "https://via.placeholder.com/150?text=No+Image";
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium">{selectedMinifigure.name}</p>
                <p className="text-sm text-gray-500">{selectedMinifigure.setNumber}</p>
                <p className="text-xs text-gray-400">{selectedMinifigure.numParts} parts</p>
              </div>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => {
                  setSelectedMinifigure(null);
                  form.setValue("minifigureId", "");
                }}
              >
                Change
              </Button>
            </div>
          )}

          {/* Collection Form */}
          {selectedMinifigure && (
            <>
              <Separator className="my-4" />

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <input type="hidden" {...form.register("minifigureId")} />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                      name="purchaseDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Purchase Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                            </SelectContent>
                          </Select>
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
                  </div>

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes (Optional)</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Add any additional notes about this minifigure"
                            className="resize-none"
                            {...field}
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
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                            checked={field.value}
                            onChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>List for sale</FormLabel>
                          <p className="text-sm text-gray-500">
                            This minifigure will be visible in the marketplace
                          </p>
                        </div>
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={addMinifigureMutation.isPending}
                    >
                      {addMinifigureMutation.isPending && (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      )}
                      Add to Collection
                    </Button>
                  </div>
                </form>
              </Form>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}