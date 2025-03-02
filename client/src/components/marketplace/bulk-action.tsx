import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { CollectionItemWithDetails } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Tag, CheckCheck, Loader2 } from "lucide-react";

interface BulkActionButtonsProps {
  selectedItems: CollectionItemWithDetails[];
  onComplete: () => void;
}

export function BulkActionButtons({ selectedItems, onComplete }: BulkActionButtonsProps) {
  const { toast } = useToast();
  const [processingItems, setProcessingItems] = useState<boolean>(false);

  // Mutation to update multiple items to for sale status
  // The server will automatically create marketplace listings when items are marked for sale
  const bulkUpdateForSaleMutation = useMutation({
    mutationFn: async ({ ids, forSale }: { ids: number[], forSale: boolean }) => {
      // Update the collection items - marketplace listings will be created on the server
      const updateResult = await apiRequest("PATCH", `/api/collections/bulk-update`, { 
        ids, 
        updates: { forSale } 
      });
      
      return updateResult;
    },
    onSuccess: () => {
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace'] });
      
      toast({
        title: "Sets updated",
        description: `${selectedItems.length} sets have been updated.`,
      });
      
      setProcessingItems(false);
      onComplete();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to update sets: ${error.message}`,
        variant: "destructive",
      });
      setProcessingItems(false);
    }
  });

  const handleBulkForSale = (forSale: boolean) => {
    if (selectedItems.length === 0) return;
    
    setProcessingItems(true);
    
    // Ensure we're sending numeric IDs
    const ids = selectedItems.map(item => Number(item.id));
    // Filter out any NaN values that could cause issues
    const validIds = ids.filter(id => !isNaN(id));
    
    if (validIds.length === 0) {
      toast({
        title: "Error",
        description: "No valid IDs found in selection",
        variant: "destructive",
      });
      setProcessingItems(false);
      return;
    }
    
    bulkUpdateForSaleMutation.mutate({ ids: validIds, forSale });
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-neutral-500">
        {selectedItems.length} selected
      </span>
      
      <Button
        variant="outline"
        size="sm"
        className="text-green-600 border-green-200 hover:bg-green-50 h-9 px-3"
        onClick={() => handleBulkForSale(true)}
        disabled={processingItems}
      >
        {processingItems ? (
          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
        ) : (
          <Tag className="mr-1 h-3 w-3" />
        )}
        Mark For Sale
      </Button>
      
      <Button
        variant="outline"
        size="sm"
        className="text-blue-600 border-blue-200 hover:bg-blue-50 h-9 px-3"
        onClick={() => handleBulkForSale(false)}
        disabled={processingItems}
      >
        {processingItems ? (
          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
        ) : (
          <CheckCheck className="mr-1 h-3 w-3" />
        )}
        Mark Not For Sale
      </Button>
    </div>
  );
}