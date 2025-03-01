import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, CheckCircle } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface RefreshCollectionButtonProps {
  collectionType: "sets" | "minifigures";
  className?: string;
}

export function RefreshCollectionButton({ 
  collectionType, 
  className 
}: RefreshCollectionButtonProps) {
  const { toast } = useToast();
  const [showSuccess, setShowSuccess] = useState(false);

  const refreshMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(
        "POST", 
        `/api/${collectionType === "sets" ? "collections" : "minifigure-collections"}/refresh-data`
      );
    },
    onSuccess: () => {
      // If successful, show the success state briefly
      setShowSuccess(true);
      
      // Invalidate relevant queries to refresh the data
      if (collectionType === "sets") {
        queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      } else {
        queryClient.invalidateQueries({ queryKey: ['/api/minifigure-collections'] });
      }
      
      toast({
        title: "Collection refreshed",
        description: `Your ${collectionType} data has been updated with the latest information.`,
      });
      
      // Reset success state after a brief period
      setTimeout(() => {
        setShowSuccess(false);
      }, 2000);
    },
    onError: (error: Error) => {
      toast({
        title: "Refresh failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  // Handle refresh click
  const handleRefresh = () => {
    if (!refreshMutation.isPending && !showSuccess) {
      refreshMutation.mutate();
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            className={`relative ${className || ""}`}
            disabled={refreshMutation.isPending || showSuccess}
          >
            {refreshMutation.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : showSuccess ? (
              <CheckCircle className="h-4 w-4 text-green-500" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span className="ml-2">{refreshMutation.isPending ? "Updating..." : "Refresh Data"}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Update collection with latest information from APIs</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}