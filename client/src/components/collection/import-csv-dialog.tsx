import { useState, useEffect } from "react";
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
import { FileUp, Loader2, ArrowRight, HelpCircle, Check, Search } from "lucide-react";
import { InsertUserCollection } from "@shared/schema";
import { formatPrice } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ImportCsvDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  userId?: number;
}

interface CsvRow {
  [key: string]: string | number | boolean | null;
}

interface EnrichedCsvRow {
  setNumber: string;
  name?: string;
  purchasePrice: number;
  purchaseDate: string;
  condition?: string;
  forSale?: boolean;
  notes?: string;
  imageUrl?: string;
  theme?: string;
  numParts?: number;
  isRetired?: boolean;
  releaseYear?: number;
}

interface ColumnMapping {
  setNumber: string;
  purchasePrice: string;
  purchaseDate: string;
  name: string;
  condition: string;
  forSale: string;
  notes: string;
}

const DEFAULT_COLUMN_MAPPING: ColumnMapping = {
  setNumber: "setNumber",
  purchasePrice: "purchasePrice",
  purchaseDate: "purchaseDate",
  name: "name",
  condition: "condition",
  forSale: "forSale",
  notes: "notes"
};

const FIELD_DESCRIPTIONS = {
  setNumber: "The LEGO set number (e.g. 75192-1, 10218)",
  purchasePrice: "How much you paid for this set",
  purchaseDate: "When you purchased this set (YYYY-MM-DD)",
  name: "The name of the LEGO set",
  condition: "Condition of the set (New, Used, Sealed, etc.)",
  forSale: "Whether the set is for sale (true/false, yes/no, 1/0)",
  notes: "Any notes or comments about this set"
};

export function ImportCsvDialog({
  open,
  onOpenChange,
  onSuccess,
  userId = 1, // Default to user ID 1 for now
}: ImportCsvDialogProps) {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [rawCsvData, setRawCsvData] = useState<CsvRow[]>([]);
  const [parsedData, setParsedData] = useState<EnrichedCsvRow[]>([]);
  const [currentStep, setCurrentStep] = useState<"upload" | "map" | "preview" | "enrich">("upload");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>(DEFAULT_COLUMN_MAPPING);
  const [autoCompleteEnabled, setAutoCompleteEnabled] = useState(true);
  const [enrichProgress, setEnrichProgress] = useState(0);
  const [enrichingData, setEnrichingData] = useState(false);
  
  const resetState = () => {
    setFile(null);
    setParseError(null);
    setRawCsvData([]);
    setParsedData([]);
    setCsvHeaders([]);
    setColumnMapping(DEFAULT_COLUMN_MAPPING);
    setCurrentStep("upload");
    setEnrichProgress(0);
    setEnrichingData(false);
  };

  const handleClose = () => {
    resetState();
    onOpenChange(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    setRawCsvData([]);
    setParsedData([]);
    setCsvHeaders([]);
    setCurrentStep("upload");
    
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
        setCsvHeaders(headers);
        
        // Attempt to auto-detect column mappings
        const mapping = { ...DEFAULT_COLUMN_MAPPING };
        
        // Match common variations of column names
        headers.forEach(header => {
          const lowerHeader = header.toLowerCase();
          
          if (/set[_\s-]?(num|number|#)/i.test(lowerHeader) || lowerHeader === "number") {
            mapping.setNumber = header;
          }
          else if (/price|cost|paid/i.test(lowerHeader) && !/current|market|value/i.test(lowerHeader)) {
            mapping.purchasePrice = header;
          }
          else if (/date|purchased|acquired|bought/i.test(lowerHeader)) {
            mapping.purchaseDate = header;
          }
          else if (lowerHeader === "name" || /set[_\s-]?name|title|description/i.test(lowerHeader)) {
            mapping.name = header;
          }
          else if (/condition|state|quality/i.test(lowerHeader)) {
            mapping.condition = header;
          }
          else if (/for[_\s-]?sale|selling|sell|market/i.test(lowerHeader)) {
            mapping.forSale = header;
          }
          else if (/notes|comments|description/i.test(lowerHeader)) {
            mapping.notes = header;
          }
        });
        
        setColumnMapping(mapping);
        
        const parsed: CsvRow[] = [];
        
        for (let i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue; // Skip empty lines
          
          const values = lines[i].split(',').map(v => v.trim());
          // Allow for different number of values - just pad with empty strings
          while (values.length < headers.length) {
            values.push('');
          }
          
          const row: CsvRow = {};
          headers.forEach((header, index) => {
            if (index < values.length) {
              row[header] = values[index];
            } else {
              row[header] = '';
            }
          });
          
          parsed.push(row);
        }
        
        setRawCsvData(parsed);
        setCurrentStep("map");
        
      } catch (error) {
        setParseError((error as Error).message);
      }
    };
    
    reader.onerror = () => {
      setParseError("Error reading file");
    };
    
    reader.readAsText(file);
  };
  
  const transformData = (autoEnrich = false) => {
    if (rawCsvData.length === 0) return;
    
    // Apply the column mapping to transform raw data
    const mappedData: EnrichedCsvRow[] = rawCsvData.map(row => {
      const mappedRow: EnrichedCsvRow = {
        setNumber: String(row[columnMapping.setNumber] || ''),
        purchasePrice: parseFloat(String(row[columnMapping.purchasePrice] || '0').replace(/[$,]/g, '')),
        purchaseDate: String(row[columnMapping.purchaseDate] || new Date().toISOString().split('T')[0])
      };
      
      // Optional fields
      if (columnMapping.name && row[columnMapping.name]) {
        mappedRow.name = String(row[columnMapping.name]);
      }
      
      if (columnMapping.condition && row[columnMapping.condition]) {
        mappedRow.condition = String(row[columnMapping.condition]);
      } else {
        mappedRow.condition = "New";
      }
      
      if (columnMapping.forSale && row[columnMapping.forSale]) {
        const forSaleValue = String(row[columnMapping.forSale]).toLowerCase();
        mappedRow.forSale = forSaleValue === 'true' || forSaleValue === '1' || forSaleValue === 'yes';
      } else {
        mappedRow.forSale = false;
      }
      
      if (columnMapping.notes && row[columnMapping.notes]) {
        mappedRow.notes = String(row[columnMapping.notes]);
      }
      
      return mappedRow;
    });
    
    setParsedData(mappedData);
    
    if (autoEnrich && autoCompleteEnabled) {
      setCurrentStep("enrich");
      enrichData(mappedData);
    } else {
      setCurrentStep("preview");
    }
  };
  
  // Function to fetch set details from Rebrickable API
  const fetchSetMutation = useMutation({
    mutationFn: async (setNumber: string) => {
      const response = await apiRequest("GET", `/api/sets/by-number/${setNumber}`);
      return response.json();
    }
  });
  
  // Function to enrich data with additional set details
  const enrichData = async (data: EnrichedCsvRow[]) => {
    setEnrichingData(true);
    setEnrichProgress(0);
    
    const enriched: EnrichedCsvRow[] = [...data];
    
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      try {
        const setDetails = await fetchSetMutation.mutateAsync(row.setNumber);
        
        // Enrich with fetched data
        enriched[i] = {
          ...row,
          name: row.name || setDetails.name,
          imageUrl: setDetails.imageUrl,
          theme: setDetails.theme,
          numParts: setDetails.numParts,
          isRetired: setDetails.isRetired,
          releaseYear: setDetails.releaseYear
        };
        
        // Update progress
        setEnrichProgress(Math.round(((i + 1) / data.length) * 100));
      } catch (error) {
        // If we can't find the set, just keep original data
        console.log(`Could not enrich data for set ${row.setNumber}:`, error);
      }
      
      // Small delay to avoid overwhelming the API
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    setParsedData(enriched);
    setEnrichingData(false);
    setCurrentStep("preview");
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
  
  // Helper function to render the current step content
  const renderStepContent = () => {
    switch (currentStep) {
      case "upload":
        return (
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
              <p className="text-sm text-neutral-600 mb-2">
                Your CSV file should contain a header row with column names. Don't worry if your column names don't match exactly - you'll be able to map them in the next step.
              </p>
              <ul className="text-sm space-y-1 text-neutral-600 list-disc pl-4">
                <li>Required information: Set number (e.g. "75192-1"), purchase price, and purchase date</li>
                <li>Optional information: Set name, condition, for sale status, and notes</li>
                <li>Missing information can be auto-filled using our database</li>
              </ul>
            </div>
          </div>
        );
        
      case "map":
        return (
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">Map CSV Columns</h3>
              <div className="flex items-center gap-2">
                <span className="text-sm text-neutral-500">Auto-complete missing data</span>
                <div className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={autoCompleteEnabled} onChange={(e) => setAutoCompleteEnabled(e.target.checked)} className="sr-only peer" />
                  <div className="h-5 w-9 bg-neutral-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                </div>
              </div>
            </div>
            
            <div className="grid gap-3">
              {/* Required fields */}
              <div className="space-y-2">
                <div className="text-sm font-medium text-red-600">Required Fields</div>
                
                {/* Set Number mapping */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-sm">Set Number</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-neutral-400">
                            <HelpCircle className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-[200px]">{FIELD_DESCRIPTIONS.setNumber}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                  <div className="col-span-7">
                    <Select 
                      value={columnMapping.setNumber} 
                      onValueChange={(value) => setColumnMapping({...columnMapping, setNumber: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a column" />
                      </SelectTrigger>
                      <SelectContent>
                        {csvHeaders.map(header => (
                          <SelectItem key={header} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* Purchase Price mapping */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-sm">Purchase Price</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-neutral-400">
                            <HelpCircle className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-[200px]">{FIELD_DESCRIPTIONS.purchasePrice}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                  <div className="col-span-7">
                    <Select 
                      value={columnMapping.purchasePrice} 
                      onValueChange={(value) => setColumnMapping({...columnMapping, purchasePrice: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a column" />
                      </SelectTrigger>
                      <SelectContent>
                        {csvHeaders.map(header => (
                          <SelectItem key={header} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* Purchase Date mapping */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-sm">Purchase Date</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-neutral-400">
                            <HelpCircle className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-[200px]">{FIELD_DESCRIPTIONS.purchaseDate}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                  <div className="col-span-7">
                    <Select 
                      value={columnMapping.purchaseDate} 
                      onValueChange={(value) => setColumnMapping({...columnMapping, purchaseDate: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a column" />
                      </SelectTrigger>
                      <SelectContent>
                        {csvHeaders.map(header => (
                          <SelectItem key={header} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              
              {/* Optional fields */}
              <div className="space-y-2 mt-4">
                <div className="text-sm font-medium text-neutral-600">Optional Fields</div>
                
                {/* Set Name mapping */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-sm">Set Name</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-neutral-400">
                            <HelpCircle className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-[200px]">{FIELD_DESCRIPTIONS.name}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                  <div className="col-span-7">
                    <Select 
                      value={columnMapping.name} 
                      onValueChange={(value) => setColumnMapping({...columnMapping, name: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a column (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Not in CSV</SelectItem>
                        {csvHeaders.map(header => (
                          <SelectItem key={header} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* Condition mapping */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-sm">Condition</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-neutral-400">
                            <HelpCircle className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-[200px]">{FIELD_DESCRIPTIONS.condition}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                  <div className="col-span-7">
                    <Select 
                      value={columnMapping.condition} 
                      onValueChange={(value) => setColumnMapping({...columnMapping, condition: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a column (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Not in CSV (will default to "New")</SelectItem>
                        {csvHeaders.map(header => (
                          <SelectItem key={header} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* For Sale mapping */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-sm">For Sale</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-neutral-400">
                            <HelpCircle className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-[200px]">{FIELD_DESCRIPTIONS.forSale}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                  <div className="col-span-7">
                    <Select 
                      value={columnMapping.forSale} 
                      onValueChange={(value) => setColumnMapping({...columnMapping, forSale: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a column (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Not in CSV (will default to "No")</SelectItem>
                        {csvHeaders.map(header => (
                          <SelectItem key={header} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* Notes mapping */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-sm">Notes</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-neutral-400">
                            <HelpCircle className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-[200px]">{FIELD_DESCRIPTIONS.notes}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                  <div className="col-span-7">
                    <Select 
                      value={columnMapping.notes} 
                      onValueChange={(value) => setColumnMapping({...columnMapping, notes: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a column (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Not in CSV</SelectItem>
                        {csvHeaders.map(header => (
                          <SelectItem key={header} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Preview of first row */}
            {rawCsvData.length > 0 && (
              <div className="mt-4 border rounded-md p-3 bg-neutral-50">
                <div className="text-sm font-medium mb-2">Preview of first row:</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {csvHeaders.map(header => (
                    <div key={header} className="flex">
                      <span className="font-medium mr-1">{header}:</span>
                      <span className="text-neutral-700 truncate">{String(rawCsvData[0][header])}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
        
      case "enrich":
        return (
          <div className="space-y-4 py-16 flex flex-col items-center justify-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="text-lg font-medium">Enhancing your collection data...</div>
            <div className="text-sm text-neutral-500 mb-4">
              We're fetching additional information for your sets
            </div>
            
            <div className="w-full max-w-xs bg-neutral-200 rounded-full h-2.5">
              <div 
                className="bg-primary h-2.5 rounded-full transition-all duration-300" 
                style={{ width: `${enrichProgress}%` }}
              ></div>
            </div>
            <div className="text-sm text-neutral-500">
              {enrichProgress}% complete
            </div>
          </div>
        );
        
      case "preview":
        return (
          <div className="py-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium">Preview ({parsedData.length} sets)</h3>
              
              {/* Tab options for preview */}
              <Tabs defaultValue="table" className="w-[260px]">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="table">Table View</TabsTrigger>
                  <TabsTrigger value="cards">Card View</TabsTrigger>
                </TabsList>
                
                <TabsContent value="table" className="mt-0">
                  <div className="border rounded-md overflow-auto max-h-[300px]">
                    <table className="w-full text-sm">
                      <thead className="bg-neutral-100 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left">Set #</th>
                          <th className="px-3 py-2 text-left">Name</th>
                          <th className="px-3 py-2 text-right">Price</th>
                          <th className="px-3 py-2 text-left">Purchase Date</th>
                          <th className="px-3 py-2 text-center">Condition</th>
                          <th className="px-3 py-2 text-center">For Sale</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedData.slice(0, 20).map((row, index) => (
                          <tr key={index} className="border-t border-neutral-200">
                            <td className="px-3 py-2 text-left font-mono">{row.setNumber}</td>
                            <td className="px-3 py-2 text-left">{row.name || "-"}</td>
                            <td className="px-3 py-2 text-right">${row.purchasePrice.toFixed(2)}</td>
                            <td className="px-3 py-2 text-left">{row.purchaseDate}</td>
                            <td className="px-3 py-2 text-center">{row.condition || "New"}</td>
                            <td className="px-3 py-2 text-center">{row.forSale ? "Yes" : "No"}</td>
                          </tr>
                        ))}
                        {parsedData.length > 20 && (
                          <tr>
                            <td colSpan={6} className="px-3 py-2 text-center text-neutral-500">
                              + {parsedData.length - 20} more items
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </TabsContent>
                
                <TabsContent value="cards" className="mt-0">
                  <div className="border rounded-md overflow-auto max-h-[300px] p-2">
                    <div className="grid grid-cols-2 gap-2">
                      {parsedData.slice(0, 8).map((row, index) => (
                        <div key={index} className="border rounded-md overflow-hidden bg-white">
                          <div className="flex items-center gap-2 p-2">
                            {row.imageUrl ? (
                              <img 
                                src={row.imageUrl} 
                                alt={row.name || row.setNumber} 
                                className="w-16 h-16 object-contain flex-shrink-0" 
                              />
                            ) : (
                              <div className="w-16 h-16 bg-neutral-100 flex items-center justify-center flex-shrink-0">
                                <span className="text-xs text-neutral-400">No image</span>
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm truncate">{row.name || row.setNumber}</div>
                              <div className="text-xs text-neutral-500">{row.setNumber}</div>
                              <div className="flex gap-2 mt-1">
                                <span className="text-xs bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-800">
                                  ${row.purchasePrice.toFixed(2)}
                                </span>
                                {row.theme && (
                                  <span className="text-xs bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-800 truncate">
                                    {row.theme}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                      {parsedData.length > 8 && (
                        <div className="col-span-2 text-center text-neutral-500 text-sm p-2">
                          + {parsedData.length - 8} more items
                        </div>
                      )}
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
            
            {/* Summary box */}
            <div className="border rounded-md p-3 bg-neutral-50 space-y-2">
              <div className="font-medium">Import Summary</div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                <div>
                  <span className="text-neutral-500">Total sets:</span> {parsedData.length}
                </div>
                <div>
                  <span className="text-neutral-500">Total value:</span> ${parsedData.reduce((sum, row) => sum + row.purchasePrice, 0).toFixed(2)}
                </div>
                <div>
                  <span className="text-neutral-500">For sale:</span> {parsedData.filter(row => row.forSale).length} sets
                </div>
                <div>
                  <span className="text-neutral-500">Oldest purchase:</span> {parsedData.length > 0 ? new Date(Math.min(...parsedData.map(row => new Date(row.purchaseDate).getTime()))).toLocaleDateString() : '-'}
                </div>
              </div>
            </div>
          </div>
        );
        
      default:
        return null;
    }
  };
  
  // Helper function to render step buttons
  const renderStepButtons = () => {
    switch (currentStep) {
      case "upload":
        return (
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
        );
        
      case "map":
        return (
          <>
            <Button 
              variant="outline" 
              onClick={() => {
                setCurrentStep("upload");
              }}
            >
              Back
            </Button>
            <Button
              onClick={() => transformData(true)}
              disabled={!columnMapping.setNumber || !columnMapping.purchasePrice || !columnMapping.purchaseDate}
            >
              <Search className="mr-2 h-4 w-4" />
              Continue
            </Button>
          </>
        );
        
      case "enrich":
        return (
          <>
            <Button 
              variant="outline" 
              onClick={() => {
                setEnrichingData(false);
                transformData(false);
              }}
              disabled={enrichingData}
            >
              Skip
            </Button>
            <Button disabled={true}>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </Button>
          </>
        );
        
      case "preview":
        return (
          <>
            <Button 
              variant="outline" 
              onClick={() => {
                setCurrentStep("map");
              }}
            >
              Back
            </Button>
            <Button 
              onClick={handleImport} 
              disabled={fetchSetsMutation.isPending || createCollectionsMutation.isPending || parsedData.length === 0}
            >
              {(fetchSetsMutation.isPending || createCollectionsMutation.isPending) && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {!fetchSetsMutation.isPending && !createCollectionsMutation.isPending && (
                <Check className="mr-2 h-4 w-4" />
              )}
              Import {parsedData.length} Sets
            </Button>
          </>
        );
    }
  };
  
  // Get step indicator text
  const getStepTitle = () => {
    switch (currentStep) {
      case "upload": return "Step 1: Upload CSV";
      case "map": return "Step 2: Map Columns";
      case "enrich": return "Step 3: Enrich Data";
      case "preview": return "Step 4: Review & Import";
      default: return "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Import collection from CSV</DialogTitle>
          <DialogDescription>
            {getStepTitle()}
          </DialogDescription>
        </DialogHeader>
        
        {/* Progress indicator */}
        <div className="w-full h-1.5 bg-neutral-200 rounded-full mb-4">
          <div 
            className="bg-primary h-1.5 rounded-full transition-all duration-300"
            style={{ 
              width: currentStep === "upload" ? "25%" : 
                     currentStep === "map" ? "50%" :
                     currentStep === "enrich" ? "75%" : "100%"
            }}
          />
        </div>
        
        {renderStepContent()}
        
        <DialogFooter>
          {renderStepButtons()}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}