import React, { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

interface Column<T> {
  accessorKey: keyof T | ((row: T) => any);
  header: string;
  cell?: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  noDataMessage?: string;
  enableSelection?: boolean;
  selectedRows?: T[];
  onSelectedRowsChange?: (rows: T[]) => void;
  rowIdentifier?: keyof T | ((row: T) => any);
}

export function DataTable<T>({
  columns,
  data,
  loading = false,
  noDataMessage = "No data available",
  enableSelection = false,
  selectedRows = [],
  onSelectedRowsChange,
  rowIdentifier,
}: DataTableProps<T>) {
  const isMobile = useIsMobile();
  
  // Handle accessor functions
  const getCellValue = (row: T, accessorKey: keyof T | ((row: T) => any)) => {
    if (typeof accessorKey === "function") {
      return accessorKey(row);
    }
    return row[accessorKey];
  };

  // Get a unique ID for a row
  const getRowId = (row: T): string => {
    if (!rowIdentifier) {
      return JSON.stringify(row);
    }
    
    const id = typeof rowIdentifier === "function" 
      ? rowIdentifier(row) 
      : row[rowIdentifier];
      
    return String(id);
  };

  // Check if a row is selected
  const isRowSelected = (row: T): boolean => {
    const rowId = getRowId(row);
    return selectedRows.some(selectedRow => getRowId(selectedRow) === rowId);
  };

  // Toggle row selection
  const toggleRowSelection = (row: T) => {
    if (!onSelectedRowsChange) return;
    
    const isSelected = isRowSelected(row);
    
    if (isSelected) {
      onSelectedRowsChange(selectedRows.filter(r => getRowId(r) !== getRowId(row)));
    } else {
      onSelectedRowsChange([...selectedRows, row]);
    }
  };

  // Toggle all rows selection
  const toggleAllRows = () => {
    if (!onSelectedRowsChange) return;
    
    if (selectedRows.length === data.length) {
      onSelectedRowsChange([]);
    } else {
      onSelectedRowsChange([...data]);
    }
  };

  // If loading or no data, show a message
  if (loading) {
    return (
      <div className="rounded-md border p-8 text-center">
        Loading...
      </div>
    );
  }
  
  if (data.length === 0) {
    return (
      <div className="rounded-md border p-8 text-center">
        {noDataMessage}
      </div>
    );
  }

  // On mobile, show cards instead of table
  if (isMobile) {
    return (
      <div className="space-y-4">
        {data.map((row, rowIdx) => {
          const isSelected = isRowSelected(row);
          
          return (
            <Card 
              key={rowIdx} 
              className={cn(
                "overflow-hidden",
                isSelected && "border-primary"
              )}
            >
              <CardContent className="p-4">
                {enableSelection && (
                  <div className="flex justify-end mb-2">
                    <Checkbox 
                      checked={isSelected}
                      onCheckedChange={() => toggleRowSelection(row)}
                      aria-label={`Select row ${rowIdx + 1}`}
                    />
                  </div>
                )}
                <div className="grid gap-2">
                  {columns.map((column, colIdx) => (
                    <div key={colIdx} className="grid grid-cols-2 gap-2">
                      <div className="text-sm font-medium text-neutral-500">
                        {column.header}
                      </div>
                      <div className={cn("text-sm", column.className)}>
                        {column.cell
                          ? column.cell(row)
                          : getCellValue(row, column.accessorKey)}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  }

  // On desktop, show table
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {enableSelection && (
              <TableHead className="w-12">
                <Checkbox 
                  checked={data.length > 0 && selectedRows.length === data.length}
                  onCheckedChange={toggleAllRows}
                  aria-label="Select all"
                  className="ml-1"
                />
              </TableHead>
            )}
            {columns.map((column, idx) => (
              <TableHead key={idx} className={column.className}>
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((row, rowIdx) => {
            const isSelected = isRowSelected(row);
            
            return (
              <TableRow key={rowIdx} className={cn(
                "hover:bg-neutral-50",
                isSelected && "bg-primary/5"
              )}>
                {enableSelection && (
                  <TableCell className="w-12">
                    <Checkbox 
                      checked={isSelected}
                      onCheckedChange={() => toggleRowSelection(row)}
                      aria-label={`Select row ${rowIdx + 1}`}
                      className="ml-1"
                    />
                  </TableCell>
                )}
                {columns.map((column, colIdx) => (
                  <TableCell key={colIdx} className={column.className}>
                    {column.cell
                      ? column.cell(row)
                      : getCellValue(row, column.accessorKey)}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
