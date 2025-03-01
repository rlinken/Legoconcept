import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatPrice, formatDate } from "@/lib/utils";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, PencilLine, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// Define the minifigure type - in a real implementation this would be in schema.ts
interface Minifigure {
  id: string;
  setNumber: string;
  name: string;
  numParts: number;
  imageUrl: string;
  setUrl: string;
}

interface MinifigureCollection {
  id: number;
  userId: number;
  minifigureId: string;
  minifigure: Minifigure;
  purchasePrice: number;
  purchaseDate: string;
  condition: string;
  notes?: string;
  forSale: boolean;
  quantity: number;
}

interface MinifiguresTableProps {
  data: MinifigureCollection[];
  loading?: boolean;
  pagination?: boolean;
  enableSelection?: boolean;
  selectedRows?: MinifigureCollection[];
  onSelectedRowsChange?: (rows: MinifigureCollection[]) => void;
}

export function MinifiguresTable({ 
  data, 
  loading = false, 
  pagination = false,
  enableSelection = false,
  selectedRows = [],
  onSelectedRowsChange
}: MinifiguresTableProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const deleteMinifigureMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/minifigure-collections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/minifigure-collections'] });
      toast({
        title: "Minifigure removed",
        description: "The minifigure has been removed from your collection.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to remove minifigure: ${error.message}`,
        variant: "destructive",
      });
    }
  });
  
  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to remove this minifigure from your collection?')) {
      deleteMinifigureMutation.mutate(id);
    }
  };
  
  const columns = [
    {
      accessorKey: (row: MinifigureCollection) => row.minifigure.name,
      header: "Minifigure",
      cell: (row: MinifigureCollection) => (
        <div 
          className="flex items-center space-x-3 cursor-pointer hover:bg-neutral-50 py-1 px-1 rounded transition-colors"
          onClick={() => setLocation(`/minifigure/${row.minifigure.id}`)}
        >
          <div className="w-12 h-12 rounded overflow-hidden flex-shrink-0 bg-neutral-100">
            {row.minifigure.imageUrl ? (
              <img 
                src={row.minifigure.imageUrl} 
                alt={row.minifigure.name} 
                className="w-full h-full object-cover" 
                onError={(e) => {
                  // If image fails to load, try to fetch from alternative source
                  const target = e.target as HTMLImageElement;
                  target.onerror = null; // Prevent infinite callback loop
                  
                  // Try to load from a fallback URL based on set number
                  const figNumber = row.minifigure.setNumber.replace('fig-', '');
                  target.src = `https://img.bricklink.com/ItemImage/MN/0/${figNumber}.png`;
                  
                  // If that fails too, show a generic placeholder
                  target.onerror = () => {
                    target.src = "https://cdn-icons-png.flaticon.com/512/1303/1303904.png";
                  };
                }}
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
            <div className="font-medium text-primary-600 hover:underline">{row.minifigure.name}</div>
            <div className="text-xs text-neutral-500">From set: {row.minifigure.setNumber}</div>
          </div>
        </div>
      ),
    },
    {
      accessorKey: (row: MinifigureCollection) => row.minifigure.setNumber,
      header: "Minifig #",
      className: "text-center",
    },
    {
      accessorKey: (row: MinifigureCollection) => row.quantity,
      header: "Quantity",
      className: "text-center",
    },
    {
      accessorKey: (row: MinifigureCollection) => formatPrice(row.purchasePrice),
      header: "Purchase Price",
      className: "text-center",
    },
    {
      accessorKey: (row: MinifigureCollection) => row.condition,
      header: "Condition",
      className: "text-center",
    },
    {
      accessorKey: (row: MinifigureCollection) => formatDate(row.purchaseDate),
      header: "Purchase Date",
      className: "text-center",
    },
    {
      accessorKey: (row: MinifigureCollection) => row.forSale ? "For Sale" : "",
      header: "Status",
      className: "text-center",
      cell: (row: MinifigureCollection) => {
        if (row.forSale) {
          return (
            <Badge variant="outline" className="bg-green-100 text-green-800 border-none">
              For Sale
            </Badge>
          );
        }
        return null;
      },
    },
    {
      accessorKey: (row: MinifigureCollection) => `actions-${row.id}`,
      header: "Actions",
      className: "text-center",
      cell: (row: MinifigureCollection) => (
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
              setLocation(`/minifigure/${row.minifigure.id}`);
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
            disabled={deleteMinifigureMutation.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable 
        columns={columns} 
        data={data} 
        loading={loading}
        noDataMessage="No minifigures in your collection yet. Add some to get started!"
        enableSelection={enableSelection}
        selectedRows={selectedRows}
        onSelectedRowsChange={onSelectedRowsChange}
        rowIdentifier={(row: MinifigureCollection) => row.id}
      />
      
      {pagination && data.length > 0 && (
        <div className="px-4 py-3 border-t border-neutral-200 flex items-center justify-between text-sm">
          <div className="text-neutral-500">Showing {data.length} of {data.length} minifigures</div>
          <div className="flex items-center space-x-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="bg-neutral-200 text-neutral-500 hover:bg-neutral-300 border-none"
              disabled
            >
              Previous
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-8 h-8 p-0 flex items-center justify-center bg-red-600 text-white border-none"
            >
              1
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              className="bg-neutral-200 text-neutral-500 hover:bg-neutral-300 border-none"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}