import React, { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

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
          {loading ? (
            <TableRow>
              <TableCell
                colSpan={enableSelection ? columns.length + 1 : columns.length}
                className="h-24 text-center"
              >
                Loading...
              </TableCell>
            </TableRow>
          ) : data.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={enableSelection ? columns.length + 1 : columns.length}
                className="h-24 text-center"
              >
                {noDataMessage}
              </TableCell>
            </TableRow>
          ) : (
            data.map((row, rowIdx) => {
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
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
