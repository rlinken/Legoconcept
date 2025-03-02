import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { CollectionTable } from "@/components/collection/collection-table";
import { MinifiguresTable } from "@/components/collection/minifigures-table";
import { AddSetDialog } from "@/components/collection/add-set-dialog";
import { AddMinifigureDialog } from "@/components/collection/add-minifigure-dialog";
import { ImportCsvDialog } from "@/components/collection/import-csv-dialog";
import { RefreshCollectionButton } from "@/components/collection/refresh-collection-button";
import { MilestoneCelebration } from "@/components/collection/milestone-celebration";
import { useCollectionMilestones } from "@/hooks/use-collection-milestones";
import { TriggerMilestoneButton } from "@/components/collection/trigger-milestone-button";
import { Button } from "@/components/ui/button";
import { Plus, FileUp, CheckCheck, Trash2, Tag, Package, UserRound, Loader2 } from "lucide-react";
import { CollectionItemStatus, SortOption } from "@/lib/types";
import { CollectionItemWithDetails } from "@shared/schema";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function Collection() {
  const { collections, isLoadingCollections, refetchCollections, userId } = useApp();
  const { toast } = useToast();
  const [filter, setFilter] = useState<CollectionItemStatus>("All");
  const [sortBy, setSortBy] = useState<SortOption>("Best Performance");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [selectedItems, setSelectedItems] = useState<CollectionItemWithDetails[]>([]);
  
  // Initialize milestones tracking
  const { latestMilestone, clearLatestMilestone } = useCollectionMilestones(collections);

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
      // Use a POST request instead of DELETE since DELETE has issues with request bodies
      return await apiRequest("POST", `/api/collections/bulk-delete`, { ids });
    },
    onSuccess: () => {
      // Invalidate both the generic collection endpoint and the user-specific one
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      queryClient.invalidateQueries({ queryKey: [`/api/collections/${userId}`] });
      // Force a refetch to ensure the UI is updated
      refetchCollections();
      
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
      // Invalidate both the generic collection endpoint and the user-specific one
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      queryClient.invalidateQueries({ queryKey: [`/api/collections/${userId}`] });
      // Force a refetch to ensure the UI is updated
      refetchCollections();
      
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
    // Show the confirmation dialog
    setShowDeleteSetsDialog(true);
  };
  
  // Process bulk deletion after confirmation
  const confirmBulkDelete = () => {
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
      return;
    }
    
    bulkDeleteMutation.mutate(validIds);
    setShowDeleteSetsDialog(false);
  };
  
  const handleBulkForSale = (forSale: boolean) => {
    if (selectedItems.length === 0) return;
    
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
      return;
    }
    
    bulkUpdateForSaleMutation.mutate({ ids: validIds, forSale });
  };

  // State for the selected tab
  const [activeTab, setActiveTab] = useState("sets");
  
  // State for the minifigures dialog
  const [showAddMinifigDialog, setShowAddMinifigDialog] = useState(false);
  const [selectedMinifigs, setSelectedMinifigs] = useState<any[]>([]);
  
  // State for confirmation dialogs
  const [showDeleteSetsDialog, setShowDeleteSetsDialog] = useState(false);
  const [showDeleteMinifigsDialog, setShowDeleteMinifigsDialog] = useState(false);
  
  // Fetch minifigure collection data
  const { data: minifigures = [], isLoading: isLoadingMinifigs } = useQuery({
    queryKey: ['/api/minifigure-collections'],
    queryFn: async () => {
      // In production, this would fetch from the API
      // For demo purposes, we're returning mock data
      return [
        {
          id: 1,
          userId: 1,
          minifigureId: "fig-001",
          minifigure: {
            id: "fig-001",
            setNumber: "sw0001",
            name: "Darth Vader",
            numParts: 5,
            imageUrl: "https://img.bricklink.com/ItemImage/MN/0/sw0001.png",
            setUrl: ""
          },
          purchasePrice: 29.99,
          purchaseDate: "2023-05-15",
          condition: "New",
          notes: "Black Friday deal",
          forSale: true,
          quantity: 1
        },
        {
          id: 2,
          userId: 1,
          minifigureId: "fig-002",
          minifigure: {
            id: "fig-002",
            setNumber: "sw0188",
            name: "Stormtrooper",
            numParts: 4,
            imageUrl: "https://img.bricklink.com/ItemImage/MN/0/sw0188.png",
            setUrl: ""
          },
          purchasePrice: 14.99,
          purchaseDate: "2023-06-22",
          condition: "Used",
          notes: "",
          forSale: false,
          quantity: 3
        },
        {
          id: 3,
          userId: 1,
          minifigureId: "fig-003",
          minifigure: {
            id: "fig-003",
            setNumber: "hp116",
            name: "Harry Potter",
            numParts: 4,
            imageUrl: "https://img.bricklink.com/ItemImage/MN/0/hp116.png",
            setUrl: ""
          },
          purchasePrice: 19.99,
          purchaseDate: "2023-07-10",
          condition: "New",
          notes: "From Diagon Alley set",
          forSale: true,
          quantity: 1
        }
      ];
    }
  });
  
  // Mutation for bulk minifigure operations (would be implemented in production)
  const bulkMinifigDeleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      return await apiRequest("POST", `/api/minifigure-collections/bulk-delete`, { ids });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/minifigure-collections'] });
      toast({
        title: "Minifigures removed",
        description: `${selectedMinifigs.length} minifigures have been removed from your collection.`,
      });
      setSelectedMinifigs([]);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to remove minifigures: ${error.message}`,
        variant: "destructive",
      });
    }
  });
  
  const handleBulkMinifigDelete = () => {
    if (selectedMinifigs.length === 0) return;
    // Show the confirmation dialog
    setShowDeleteMinifigsDialog(true);
  };
  
  // Process bulk minifigure deletion after confirmation
  const confirmBulkMinifigDelete = () => {
    // Ensure we're sending numeric IDs
    const ids = selectedMinifigs.map(item => Number(item.id));
    // Filter out any NaN values that could cause issues
    const validIds = ids.filter(id => !isNaN(id));
    
    if (validIds.length === 0) {
      toast({
        title: "Error",
        description: "No valid IDs found in selection",
        variant: "destructive",
      });
      return;
    }
    
    bulkMinifigDeleteMutation.mutate(validIds);
    setShowDeleteMinifigsDialog(false);
  };

  return (
    <div className="container mx-auto pb-20 md:pb-0">
      <div className="mb-4 md:mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
          <h2 className="text-xl font-heading font-bold">My Collection</h2>
          <div className="flex items-center gap-1 sm:gap-2">
            {activeTab === "sets" && (
              <>
                <RefreshCollectionButton
                  collectionType="sets"
                  className="border-neutral-300 mr-1"
                />
                <TriggerMilestoneButton className="mr-1" />
                <Button 
                  onClick={() => setShowImportDialog(true)}
                  variant="outline"
                  className="border-neutral-300 hidden sm:flex"
                >
                  <FileUp className="mr-1 h-4 w-4 sm:mr-2" />
                  <span className="text-xs sm:text-sm">Import CSV</span>
                </Button>
                <Button 
                  onClick={() => setShowAddDialog(true)}
                  className="bg-primary text-white hover:bg-primary/90 font-medium text-xs sm:text-sm"
                >
                  <Plus className="mr-1 h-4 w-4 sm:mr-2" />
                  Add Set
                </Button>
              </>
            )}
            
            {activeTab === "minifigures" && (
              <>
                <RefreshCollectionButton
                  collectionType="minifigures"
                  className="border-neutral-300 mr-1"
                />
                <Button 
                  onClick={() => setShowAddMinifigDialog(true)}
                  className="bg-primary text-white hover:bg-primary/90 font-medium text-xs sm:text-sm"
                >
                  <Plus className="mr-1 h-4 w-4 sm:mr-2" />
                  Add Minifigure
                </Button>
              </>
            )}
          </div>
        </div>
        
        <Tabs defaultValue="sets" value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="sets" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Sets
            </TabsTrigger>
            <TabsTrigger value="minifigures" className="flex items-center gap-2">
              <UserRound className="h-4 w-4" />
              Minifigures
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="sets" className="mt-0">
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="px-2 py-2 sm:px-4 sm:py-3 border-b border-neutral-200 flex flex-wrap gap-2 justify-between">
                <div className="grid grid-cols-4 w-full sm:w-auto sm:flex sm:flex-wrap gap-1 sm:gap-2">
                  <Button
                    variant={filter === "All" ? "default" : "secondary"}
                    className={`${filter === "All" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"} text-xs sm:text-sm px-2 h-7 sm:h-8`}
                    onClick={() => setFilter("All")}
                    size="sm"
                  >
                    All
                  </Button>
                  <Button
                    variant={filter === "For Sale" ? "default" : "secondary"}
                    className={`${filter === "For Sale" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"} text-xs sm:text-sm px-2 h-7 sm:h-8`}
                    onClick={() => setFilter("For Sale")}
                    size="sm"
                  >
                    For Sale
                  </Button>
                  <Button
                    variant={filter === "Not For Sale" ? "default" : "secondary"}
                    className={`${filter === "Not For Sale" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"} text-xs sm:text-sm px-2 h-7 sm:h-8`}
                    onClick={() => setFilter("Not For Sale")}
                    size="sm"
                  >
                    Not For Sale
                  </Button>
                  <Button
                    variant={filter === "Retired" ? "default" : "secondary"}
                    className={`${filter === "Retired" ? "bg-red-600 text-white" : "bg-neutral-200 hover:bg-neutral-300"} text-xs sm:text-sm px-2 h-7 sm:h-8`}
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
          </TabsContent>
          
          <TabsContent value="minifigures" className="mt-0">
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="px-2 py-2 sm:px-4 sm:py-3 border-b border-neutral-200 flex flex-wrap gap-2 justify-between">
                <div className="grid grid-cols-3 w-full sm:w-auto sm:flex sm:flex-wrap gap-1 sm:gap-2">
                  <Button
                    variant="default"
                    className="bg-red-600 text-white text-xs sm:text-sm px-2 h-7 sm:h-8"
                    size="sm"
                  >
                    All
                  </Button>
                  <Button
                    variant="secondary"
                    className="bg-neutral-200 hover:bg-neutral-300 text-xs sm:text-sm px-2 h-7 sm:h-8"
                    size="sm"
                  >
                    For Sale
                  </Button>
                  <Button
                    variant="secondary"
                    className="bg-neutral-200 hover:bg-neutral-300 text-xs sm:text-sm px-2 h-7 sm:h-8"
                    size="sm"
                  >
                    Not For Sale
                  </Button>
                </div>
                
                <div className="flex items-center flex-wrap gap-3">
                  {selectedMinifigs.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-neutral-500">
                        {selectedMinifigs.length} selected
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 border-red-200 hover:bg-red-50"
                        onClick={handleBulkMinifigDelete}
                      >
                        <Trash2 className="mr-1 h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              
              <MinifiguresTable 
                data={minifigures} 
                loading={isLoadingMinifigs}
                pagination={true}
                enableSelection={true}
                selectedRows={selectedMinifigs}
                onSelectedRowsChange={setSelectedMinifigs}
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialogs */}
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
      
      <AddMinifigureDialog
        open={showAddMinifigDialog}
        onOpenChange={setShowAddMinifigDialog}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['/api/minifigure-collections'] })}
      />
      
      {/* Delete Confirmation Dialogs */}
      <AlertDialog open={showDeleteSetsDialog} onOpenChange={setShowDeleteSetsDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedItems.length} Sets</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedItems.length} sets from your collection? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmBulkDelete} className="bg-red-600 hover:bg-red-700">
              {bulkDeleteMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <AlertDialog open={showDeleteMinifigsDialog} onOpenChange={setShowDeleteMinifigsDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedMinifigs.length} Minifigures</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedMinifigs.length} minifigures from your collection? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmBulkMinifigDelete} className="bg-red-600 hover:bg-red-700">
              {bulkMinifigDeleteMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Milestone Celebration */}
      {latestMilestone && (
        <MilestoneCelebration
          milestone={latestMilestone}
          onClose={clearLatestMilestone}
        />
      )}
    </div>
  );
}
