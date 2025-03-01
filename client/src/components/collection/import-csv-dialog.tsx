import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { FileUp, Loader2 } from "lucide-react";
import { InsertUserCollection } from "@shared/schema";
import { formatPrice } from "@/lib/utils";

interface ImportCsvDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  userId?: number;
}

interface CsvRow {
  setNumber: string;
  name?: string;
  purchasePrice: number;
  purchaseDate: string;
  condition?: string;
  forSale?: boolean;
  notes?: string;
}

export function ImportCsvDialog({
  open,
  onOpenChange,
  onSuccess,
  userId = 1, // Default to user ID 1 for now
}: ImportCsvDialogProps) {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<CsvRow[]>([]);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  
  const resetState = () => {
    setFile(null);
    setParseError(null);
    setParsedData([]);
    setIsPreviewMode(false);
  };

  const handleClose = () => {
    resetState();
    onOpenChange(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    setParsedData([]);
    setIsPreviewMode(false);
    
    const files = e.target.files;
    if (!files || files.length === 0) {
      setFile(null);
      return;
    }
    
    setFile(files[0]);
  };

  const parseCSV = () => {
    if (!file) {
      setParseError("Please select a file first");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        if (!content) throw new Error("Could not read file content");
        
        const lines = content.split('\n');
        if (lines.length < 2) throw new Error("File is empty or contains only headers");
        
        const headers = lines[0].split(',').map(h => h.trim());
        
        // Validate required headers
        const requiredHeaders = ['setNumber', 'purchasePrice', 'purchaseDate'];
        const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
        
        if (missingHeaders.length > 0) {
          throw new Error(`Missing required headers: ${missingHeaders.join(', ')}`);
        }
        
        const parsed: CsvRow[] = [];
        
        for (let i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue; // Skip empty lines
          
          const values = lines[i].split(',').map(v => v.trim());
          if (values.length !== headers.length) {
            throw new Error(`Line ${i+1} has ${values.length} values but should have ${headers.length}`);
          }
          
          const row: any = {};
          headers.forEach((header, index) => {
            if (header === 'purchasePrice') {
              row[header] = parseFloat(values[index].replace(/[$,]/g, ''));
            } else if (header === 'forSale') {
              row[header] = values[index].toLowerCase() === 'true' || values[index] === '1' || values[index].toLowerCase() === 'yes';
            } else {
              row[header] = values[index];
            }
          });
          
          parsed.push(row as CsvRow);
        }
        
        setParsedData(parsed);
        setIsPreviewMode(true);
        
      } catch (error) {
        setParseError((error as Error).message);
      }
    };
    
    reader.onerror = () => {
      setParseError("Error reading file");
    };
    
    reader.readAsText(file);
  };

  // First mutation to fetch set IDs by set numbers
  const fetchSetsMutation = useMutation({
    mutationFn: async (setNumbers: string[]) => {
      const response = await apiRequest("POST", "/api/sets/lookup-by-numbers", { setNumbers });
      return response.json();
    },
    onSuccess: (data: { [key: string]: number }) => {
      // We have set numbers mapped to set IDs, now we can create collections
      const importData = parsedData.map(row => {
        const setId = data[row.setNumber];
        if (!setId) {
          toast({
            title: "Warning",
            description: `Set ${row.setNumber} not found and will be skipped.`,
          });
          return null;
        }
        
        return {
          userId,
          setId,
          purchasePrice: row.purchasePrice,
          purchaseDate: new Date(row.purchaseDate),
          condition: row.condition || "New",
          forSale: !!row.forSale,
          notes: row.notes || ""
        };
      }).filter(Boolean) as InsertUserCollection[];
      
      if (importData.length === 0) {
        toast({
          title: "Import failed",
          description: "No valid sets found to import.",
          variant: "destructive",
        });
        return;
      }
      
      // Execute the second mutation to create collection items
      createCollectionsMutation.mutate(importData);
    },
    onError: (error: Error) => {
      toast({
        title: "Import failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });
  
  // Second mutation to actually create collection items
  const createCollectionsMutation = useMutation({
    mutationFn: async (data: InsertUserCollection[]) => {
      return await apiRequest("POST", "/api/collections/bulk-import", { items: data });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      toast({
        title: "Import successful",
        description: `${parsedData.length} sets have been added to your collection.`,
      });
      handleClose();
      if (onSuccess) onSuccess();
    },
    onError: (error: Error) => {
      toast({
        title: "Import failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleImport = () => {
    // First step is to extract set numbers and fetch the corresponding set IDs
    const setNumbers = parsedData.map(row => row.setNumber);
    
    // Start the import process
    fetchSetsMutation.mutate(setNumbers);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Import collection from CSV</DialogTitle>
          <DialogDescription>
            Import multiple sets to your collection from a CSV file.
          </DialogDescription>
        </DialogHeader>
        
        {!isPreviewMode ? (
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="csv-file">Upload CSV File</Label>
              <div className="mt-2 flex items-center gap-4">
                <Input 
                  id="csv-file" 
                  type="file" 
                  accept=".csv" 
                  onChange={handleFileChange}
                />
                <Button 
                  onClick={parseCSV} 
                  disabled={!file}
                  className="shrink-0"
                >
                  <FileUp className="mr-2 h-4 w-4" />
                  Parse
                </Button>
              </div>
              
              {parseError && (
                <div className="mt-2 text-sm text-red-500">
                  {parseError}
                </div>
              )}
            </div>
            
            <div className="border rounded-md p-4 bg-neutral-50">
              <h3 className="font-medium mb-2">CSV Format Guidelines</h3>
              <ul className="text-sm space-y-1 text-neutral-600 list-disc pl-4">
                <li>First row must contain headers</li>
                <li>Required columns: <span className="font-mono text-xs">setNumber, purchasePrice, purchaseDate</span></li>
                <li>Optional columns: <span className="font-mono text-xs">name, condition, forSale, notes</span></li>
                <li>Dates should be in YYYY-MM-DD format</li>
                <li>Price should be a number (with or without $ symbol)</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="py-4">
            <h3 className="font-medium mb-2">Preview ({parsedData.length} sets)</h3>
            <div className="border rounded-md overflow-auto max-h-[300px]">
              <table className="w-full text-sm">
                <thead className="bg-neutral-100 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left">Set #</th>
                    <th className="px-3 py-2 text-right">Price</th>
                    <th className="px-3 py-2 text-left">Purchase Date</th>
                    <th className="px-3 py-2 text-center">For Sale</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedData.slice(0, 20).map((row, index) => (
                    <tr key={index} className="border-t border-neutral-200">
                      <td className="px-3 py-2 text-left font-mono">{row.setNumber}</td>
                      <td className="px-3 py-2 text-right">${row.purchasePrice.toFixed(2)}</td>
                      <td className="px-3 py-2 text-left">{row.purchaseDate}</td>
                      <td className="px-3 py-2 text-center">{row.forSale ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                  {parsedData.length > 20 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-2 text-center text-neutral-500">
                        + {parsedData.length - 20} more items
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        
        <DialogFooter>
          {isPreviewMode ? (
            <>
              <Button variant="outline" onClick={() => setIsPreviewMode(false)}>
                Back
              </Button>
              <Button 
                onClick={handleImport} 
                disabled={fetchSetsMutation.isPending || createCollectionsMutation.isPending || parsedData.length === 0}
              >
                {(fetchSetsMutation.isPending || createCollectionsMutation.isPending) && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Import {parsedData.length} Sets
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}