import { DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { formatPrice, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CollectionItemWithDetails } from "@shared/schema";
import { PencilLine, Eye, Trash2, DollarSign, BarChart, Calendar, Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { useIsMobile } from "@/hooks/use-mobile";
import { useState } from "react";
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

interface CollectionTableProps {
  data: CollectionItemWithDetails[];
  loading?: boolean;
  pagination?: boolean;
  enableSelection?: boolean;
  selectedRows?: CollectionItemWithDetails[];
  onSelectedRowsChange?: (rows: CollectionItemWithDetails[]) => void;
}

export function CollectionTable({ 
  data, 
  loading = false,
  pagination = true,
  enableSelection = false,
  selectedRows = [],
  onSelectedRowsChange
}: CollectionTableProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const isMobile = useIsMobile();
  
  const deleteCollectionMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/collections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      toast({
        title: "Set removed",
        description: "The set has been removed from your collection.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to remove set: ${error.message}`,
        variant: "destructive",
      });
    }
  });
  
  // State for deletion confirmation dialog
  const [idToDelete, setIdToDelete] = useState<number | null>(null);
  
  const handleDelete = (id: number) => {
    setIdToDelete(id);
  };
  
  const confirmDelete = () => {
    if (idToDelete !== null) {
      deleteCollectionMutation.mutate(idToDelete);
      setIdToDelete(null);
    }
  };
  
  const calculateROI = (purchasePrice: number, currentValue: number) => {
    return ((currentValue - purchasePrice) / purchasePrice) * 100;
  };
  
  const calculateAge = (releaseYear: number) => {
    const currentYear = new Date().getFullYear();
    const ageInYears = currentYear - releaseYear;
    return ageInYears > 0 ? `${ageInYears} years` : "New Release";
  };

  // Helper function to render the set image
  const renderSetImage = (row: CollectionItemWithDetails, size: "sm" | "md" = "md") => {
    const sizeClass = size === "sm" ? "w-10 h-10" : "w-12 h-12";
    
    return (
      <div className={`${sizeClass} rounded overflow-hidden flex-shrink-0 bg-neutral-100`}>
        {row.legoSet.imageUrl ? (
          <img 
            src={row.legoSet.imageUrl} 
            alt={row.legoSet.name} 
            className="w-full h-full object-cover" 
            onError={(e) => {
              // If image fails to load, try to fetch from Rebrickable API
              const target = e.target as HTMLImageElement;
              target.onerror = null; // Prevent infinite callback loop
              
              // Try to load from a fallback URL based on set number
              const setNumber = row.legoSet.setNumber.split('-')[0]; // Remove suffix
              target.src = `https://img.bricklink.com/ItemImage/SN/0/${setNumber}.png`;
              
              // If that fails too, show our custom default lego image
              target.onerror = () => {
                target.src = "/static/default-lego-image.svg";
              };
            }}
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-neutral-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
      </div>
    );
  };

  // Create mobile-optimized columns
  const mobileColumns = [
    {
      accessorKey: (row: CollectionItemWithDetails) => row.legoSet.name,
      header: "Set Details",
      cell: (row: CollectionItemWithDetails) => (
        <div 
          className="w-full flex px-2 py-2 cursor-pointer"
          onClick={() => setLocation(`/set/${row.legoSet.id}`)}
        >
          {renderSetImage(row)}
          <div className="ml-3 flex-1 flex flex-col">
            <div className="font-medium text-primary-600">{row.legoSet.name}</div>
            <div className="flex items-center justify-between mt-1">
              <div className="text-xs text-neutral-500">{row.legoSet.setNumber}</div>
              {row.forSale && (
                <Badge variant="outline" className="text-xs bg-green-100 text-green-800 border-none">
                  For Sale
                </Badge>
              )}
            </div>
            <div className="flex justify-between mt-2">
              <div className="flex items-center">
                <DollarSign className="h-3.5 w-3.5 text-neutral-400 mr-1" />
                <span className="text-sm">{formatPrice(row.legoSet.currentValue)}</span>
              </div>
              <div className="flex items-center">
                <BarChart className="h-3.5 w-3.5 text-neutral-400 mr-1" />
                <span className={cn("text-sm", 
                  calculateROI(row.purchasePrice, row.legoSet.currentValue) >= 0 
                    ? "text-green-600" 
                    : "text-red-600"
                )}>
                  {calculateROI(row.purchasePrice, row.legoSet.currentValue) >= 0 ? "+" : ""}
                  {calculateROI(row.purchasePrice, row.legoSet.currentValue).toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => `actions-${row.id}`,
      header: "",
      className: "w-16",
      cell: (row: CollectionItemWithDetails) => (
        <div className="flex justify-end px-2">
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-neutral-400 hover:text-neutral-700" 
            title="Remove"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(row.id);
            }}
            disabled={deleteCollectionMutation.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  // Desktop columns
  const desktopColumns = [
    {
      accessorKey: (row: CollectionItemWithDetails) => row.legoSet.name,
      header: "Set",
      cell: (row: CollectionItemWithDetails) => (
        <div 
          className="flex items-center space-x-3 cursor-pointer hover:bg-neutral-50 py-1 px-1 rounded transition-colors"
          onClick={() => setLocation(`/set/${row.legoSet.id}`)}
        >
          {renderSetImage(row)}
          <div>
            <div className="font-medium text-primary-600 hover:underline">{row.legoSet.name}</div>
            <div className="text-xs text-neutral-500">{row.legoSet.theme}</div>
          </div>
        </div>
      ),
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => row.legoSet.setNumber,
      header: "Set #",
      className: "text-center",
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => formatPrice(row.purchasePrice),
      header: "Purchase Price",
      className: "text-center",
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => formatPrice(row.legoSet.currentValue),
      header: "Current Value",
      className: "text-center font-medium",
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => (
        calculateROI(row.purchasePrice, row.legoSet.currentValue).toFixed(1) + "%"
      ),
      header: "ROI",
      className: "text-center font-medium",
      cell: (row: CollectionItemWithDetails) => {
        const roi = calculateROI(row.purchasePrice, row.legoSet.currentValue);
        return (
          <span className={roi >= 0 ? "text-green-600" : "text-red-600"}>
            {roi >= 0 ? "+" : ""}{roi.toFixed(1)}%
          </span>
        );
      },
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => `${row.legoSet.releaseYear}`,
      header: "Age",
      className: "text-center",
      cell: (row: CollectionItemWithDetails) => (
        <div className="flex flex-col items-center">
          <div className="text-sm">{calculateAge(row.legoSet.releaseYear)}</div>
          {row.legoSet.isRetired && (
            <Badge variant="outline" className="mt-1 text-xs bg-amber-100 text-amber-800 border-none">
              Retired
            </Badge>
          )}
        </div>
      ),
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => row.forSale ? "For Sale" : "",
      header: "Status",
      className: "text-center",
      cell: (row: CollectionItemWithDetails) => {
        if (row.forSale) {
          return (
            <Badge variant="outline" className="bg-green-100 text-green-800 border-none">
              For Sale
            </Badge>
          );
        }
        // Only show for sale status and nothing else
        return null;
      },
    },
    {
      accessorKey: (row: CollectionItemWithDetails) => `actions-${row.id}`,
      header: "Actions",
      className: "text-center",
      cell: (row: CollectionItemWithDetails) => (
        <div className="flex items-center justify-center space-x-2">
          <Button variant="ghost" size="icon" className="h-8 w-8 text-neutral-400 hover:text-neutral-700" title="Edit">
            <PencilLine className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-neutral-400 hover:text-neutral-700" 
            title="View Details"
            onClick={(e) => {
              e.stopPropagation();
              setLocation(`/set/${row.legoSet.id}`);
            }}
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-neutral-400 hover:text-neutral-700" 
            title="Remove"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(row.id);
            }}
            disabled={deleteCollectionMutation.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];
  
  // Use different columns based on device
  const columns = isMobile ? mobileColumns : desktopColumns;

  return (
    <>
      <DataTable 
        columns={columns} 
        data={data} 
        loading={loading}
        noDataMessage="No sets in your collection yet. Add some to get started!"
        enableSelection={enableSelection}
        selectedRows={selectedRows}
        onSelectedRowsChange={onSelectedRowsChange}
        rowIdentifier={(row: CollectionItemWithDetails) => row.id}
      />
      
      {pagination && data.length > 0 && (
        <div className={cn(
          "px-4 py-3 border-t border-neutral-200 flex items-center text-sm",
          isMobile ? "flex-col space-y-2" : "justify-between"
        )}>
          <div className="text-neutral-500">Showing {data.length} of {data.length} sets</div>
          <div className="flex items-center space-x-2">
            <Button 
              variant="outline" 
              size={isMobile ? "xs" : "sm"} 
              className="bg-neutral-200 text-neutral-500 hover:bg-neutral-300 border-none"
              disabled
            >
              Previous
            </Button>
            <Button 
              variant="outline" 
              size={isMobile ? "xs" : "sm"} 
              className="w-8 h-8 p-0 flex items-center justify-center bg-red-600 text-white border-none"
            >
              1
            </Button>
            <Button 
              variant="outline" 
              size={isMobile ? "xs" : "sm"} 
              className="bg-neutral-200 text-neutral-500 hover:bg-neutral-300 border-none"
            >
              Next
            </Button>
          </div>
        </div>
      )}
      
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={idToDelete !== null} onOpenChange={(open) => !open && setIdToDelete(null)}>
        <AlertDialogContent className="max-w-[95vw] w-[400px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Set</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this set from your collection? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">
              {deleteCollectionMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
