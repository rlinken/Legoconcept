import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCcw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface RefreshCollectionButtonProps {
  collectionType: "sets" | "minifigures";
  className?: string;
}

export function RefreshCollectionButton({ 
  collectionType, 
  className 
}: RefreshCollectionButtonProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { toast } = useToast();

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const endpoint = collectionType === "sets" 
        ? "/api/collections/refresh-data" 
        : "/api/minifigure-collections/refresh-data";
      
      const response = await apiRequest("POST", endpoint, {});
      const data = await response.json();
      
      toast({
        title: "Collection refreshed",
        description: data.message,
      });
    } catch (error) {
      toast({
        title: "Refresh failed",
        description: error instanceof Error ? error.message : "Unable to refresh collection data",
        variant: "destructive",
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button 
            variant="outline" 
            size="sm" 
            className={className}
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCcw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
            <span className="ml-2">Refresh</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Sync collection with external data sources to update prices and availability</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}