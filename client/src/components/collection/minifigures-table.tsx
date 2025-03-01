import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DataTable } from "@/components/ui/data-table";
import { MoreHorizontal, Trash2, Tag } from "lucide-react";
import { formatPrice, formatDate } from "@/lib/utils";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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
  onSelectedRowsChange = () => {},
}: MinifiguresTableProps) {
  const { toast } = useToast();
  
  // Delete minifigure mutation
  const deleteMutation = useMutation({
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

  // Toggle for sale status mutation
  const toggleForSaleMutation = useMutation({
    mutationFn: async ({ id, forSale }: { id: number; forSale: boolean }) => {
      return await apiRequest("PATCH", `/api/minifigure-collections/${id}`, { forSale });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/minifigure-collections'] });
      toast({
        title: "Minifigure updated",
        description: "The minifigure's for sale status has been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to update minifigure: ${error.message}`,
        variant: "destructive",
      });
    }
  });

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to remove this minifigure from your collection?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleToggleForSale = (id: number, currentStatus: boolean) => {
    toggleForSaleMutation.mutate({ id, forSale: !currentStatus });
  };

  const columns = [
    {
      accessorKey: (row: MinifigureCollection) => row.minifigure.name,
      header: "Minifigure",
      cell: (row: MinifigureCollection) => (
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-12 flex-shrink-0">
            <img 
              src={row.minifigure.imageUrl || 'https://via.placeholder.com/150?text=No+Image'} 
              alt={row.minifigure.name} 
              className="h-full w-full object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150?text=No+Image';
              }}
            />
          </div>
          <div>
            <div className="font-medium">{row.minifigure.name}</div>
            <div className="text-xs text-gray-500">{row.minifigure.setNumber}</div>
          </div>
        </div>
      )
    },
    {
      accessorKey: (row: MinifigureCollection) => row.minifigure.setNumber,
      header: "Set Number",
      className: "hidden md:table-cell"
    },
    {
      accessorKey: (row: MinifigureCollection) => row.quantity,
      header: "Quantity",
    },
    {
      accessorKey: (row: MinifigureCollection) => formatPrice(row.purchasePrice),
      header: "Purchase Price",
    },
    {
      accessorKey: (row: MinifigureCollection) => row.condition,
      header: "Condition",
      className: "hidden md:table-cell"
    },
    {
      accessorKey: (row: MinifigureCollection) => formatDate(row.purchaseDate),
      header: "Date Added",
      className: "hidden md:table-cell"
    },
    {
      accessorKey: (row: MinifigureCollection) => row.forSale ? "For Sale" : "",
      header: "Status",
      cell: (row: MinifigureCollection) => {
        return row.forSale ? (
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            For Sale
          </Badge>
        ) : null;
      }
    },
    {
      accessorKey: (row: MinifigureCollection) => `actions-${row.id}`,
      header: "",
      cell: (row: MinifigureCollection) => (
        <div className="text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleToggleForSale(row.id, row.forSale)}>
                <Tag className="mr-2 h-4 w-4" />
                <span>{row.forSale ? "Remove For Sale Status" : "Mark For Sale"}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDelete(row.id)}>
                <Trash2 className="mr-2 h-4 w-4" />
                <span>Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )
    }
  ];

  return (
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
  );
}