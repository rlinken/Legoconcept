import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { CollectionTable } from "@/components/collection/collection-table";
import { AddSetDialog } from "@/components/collection/add-set-dialog";
import { ImportCsvDialog } from "@/components/collection/import-csv-dialog";
import { Button } from "@/components/ui/button";
import { Plus, FileUp, MoreHorizontal, CheckCheck, Trash2, Tag } from "lucide-react";
import { CollectionItemStatus, SortOption } from "@/lib/types";
import { CollectionItemWithDetails } from "@shared/schema";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Collection() {
  const { collections, isLoadingCollections, refetchCollections } = useApp();
  const { toast } = useToast();
  const [filter, setFilter] = useState<CollectionItemStatus>("All");
  const [sortBy, setSortBy] = useState<SortOption>("Best Performance");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [selectedItems, setSelectedItems] = useState<CollectionItemWithDetails[]>([]);

  const filteredCollections = collections.filter(item => {
    if (filter === "All") return true;
    if (filter === "For Sale") return item.forSale === true;
    if (filter === "Not For Sale") return item.forSale === false;
    if (filter === "Retired") return item.legoSet.isRetired === true;
    return true;
  });

  const sortedCollections = [...filteredCollections].sort((a, b) => {
    if (sortBy === "Best Performance") {
      const roiA = (a.legoSet.currentValue - a.purchasePrice) / a.purchasePrice;
      const roiB = (b.legoSet.currentValue - b.purchasePrice) / b.purchasePrice;
      return roiB - roiA;
    }
    if (sortBy === "Current Value") {
      return b.legoSet.currentValue - a.legoSet.currentValue;
    }
    if (sortBy === "Recent Additions") {
      return new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime();
    }
    if (sortBy === "ROI") {
      const roiA = (a.legoSet.currentValue - a.purchasePrice) / a.purchasePrice;
      const roiB = (b.legoSet.currentValue - b.purchasePrice) / b.purchasePrice;
      return roiB - roiA;
    }
    return 0;
  });
  
  // Mutation to handle bulk deletion
  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      return await apiRequest("DELETE", `/api/collections/bulk-delete`, { ids });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      toast({
        title: "Sets removed",
        description: `${selectedItems.length} sets have been removed from your collection.`,
      });
      setSelectedItems([]);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to remove sets: ${error.message}`,
        variant: "destructive",
      });
    }
  });
  
  // Mutation to update multiple items to for sale status
  const bulkUpdateForSaleMutation = useMutation({
    mutationFn: async ({ ids, forSale }: { ids: number[], forSale: boolean }) => {
      return await apiRequest("PATCH", `/api/collections/bulk-update`, { 
        ids, 
        updates: { forSale } 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      toast({
        title: "Sets updated",
        description: `${selectedItems.length} sets have been updated.`,
      });
      setSelectedItems([]);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to update sets: ${error.message}`,
        variant: "destructive",
      });
    }
  });
  
  const handleBulkDelete = () => {
    if (selectedItems.length === 0) return;
    
    if (confirm(`Are you sure you want to remove ${selectedItems.length} sets from your collection?`)) {
      const ids = selectedItems.map(item => item.id);
      bulkDeleteMutation.mutate(ids);
    }
  };
  
  const handleBulkForSale = (forSale: boolean) => {
    if (selectedItems.length === 0) return;
    
    const ids = selectedItems.map(item => item.id);
    bulkUpdateForSaleMutation.mutate({ ids, forSale });
  };

  return (
    <div className="container mx-auto">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold">My Collection</h2>
          <div className="flex items-center gap-2">
            <Button 
              onClick={() => setShowImportDialog(true)}
              variant="outline"
              className="border-neutral-300"
            >
              <FileUp className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
            <Button 
              onClick={() => setShowAddDialog(true)}
              className="bg-primary text-white hover:bg-primary/90 font-medium"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Set
            </Button>
          </div>
        </div>
        
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 flex flex-wrap gap-3 justify-between">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={filter === "All" ? "default" : "secondary"}
                className={filter === "All" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"}
                onClick={() => setFilter("All")}
                size="sm"
              >
                All
              </Button>
              <Button
                variant={filter === "For Sale" ? "default" : "secondary"}
                className={filter === "For Sale" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"}
                onClick={() => setFilter("For Sale")}
                size="sm"
              >
                For Sale
              </Button>
              <Button
                variant={filter === "Not For Sale" ? "default" : "secondary"}
                className={filter === "Not For Sale" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"}
                onClick={() => setFilter("Not For Sale")}
                size="sm"
              >
                Not For Sale
              </Button>
              <Button
                variant={filter === "Retired" ? "default" : "secondary"}
                className={filter === "Retired" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"}
                onClick={() => setFilter("Retired")}
                size="sm"
              >
                Retired
              </Button>
            </div>
            
            <div className="flex items-center flex-wrap gap-3">
              {selectedItems.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-neutral-500">
                    {selectedItems.length} selected
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-green-600 border-green-200 hover:bg-green-50"
                    onClick={() => handleBulkForSale(true)}
                  >
                    <Tag className="mr-1 h-3 w-3" />
                    Mark For Sale
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-blue-600 border-blue-200 hover:bg-blue-50"
                    onClick={() => handleBulkForSale(false)}
                  >
                    <CheckCheck className="mr-1 h-3 w-3" />
                    Mark Not For Sale
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-red-600 border-red-200 hover:bg-red-50"
                    onClick={handleBulkDelete}
                  >
                    <Trash2 className="mr-1 h-3 w-3" />
                    Delete
                  </Button>
                </div>
              )}
              
              <div className="flex items-center gap-2 text-sm ml-auto">
                <span className="text-neutral-500">Sort by:</span>
                <select 
                  className="bg-neutral-200 rounded-lg px-2 py-1 text-neutral-500 outline-none focus:ring-1 focus:ring-accent"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                >
                  <option>Best Performance</option>
                  <option>Recent Additions</option>
                  <option>Current Value</option>
                  <option>ROI</option>
                </select>
              </div>
            </div>
          </div>
          
          <CollectionTable 
            data={sortedCollections} 
            loading={isLoadingCollections}
            pagination={true}
            enableSelection={true}
            selectedRows={selectedItems}
            onSelectedRowsChange={setSelectedItems}
          />
        </div>
      </div>

      <AddSetDialog 
        open={showAddDialog} 
        onOpenChange={setShowAddDialog}
        onSuccess={() => refetchCollections()} 
      />
      
      <ImportCsvDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        onSuccess={() => refetchCollections()}
      />
    </div>
  );
}
