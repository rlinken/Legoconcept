import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { CollectionTable } from "@/components/collection/collection-table";
import { AddSetDialog } from "@/components/collection/add-set-dialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { CollectionItemStatus, SortOption } from "@/lib/types";

export default function Collection() {
  const { collections, isLoadingCollections, refetchCollections } = useApp();
  const [filter, setFilter] = useState<CollectionItemStatus>("All");
  const [sortBy, setSortBy] = useState<SortOption>("Best Performance");
  const [showAddDialog, setShowAddDialog] = useState(false);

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

  return (
    <div className="container mx-auto">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold">My Collection</h2>
          <Button 
            onClick={() => setShowAddDialog(true)}
            className="bg-primary text-white hover:bg-primary/90 font-medium"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Set
          </Button>
        </div>
        
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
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
            
            <div className="flex items-center gap-2 text-sm">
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
          
          <CollectionTable 
            data={sortedCollections} 
            loading={isLoadingCollections}
            pagination={true}
          />
        </div>
      </div>

      <AddSetDialog 
        open={showAddDialog} 
        onOpenChange={setShowAddDialog}
        onSuccess={() => refetchCollections()} 
      />
    </div>
  );
}
