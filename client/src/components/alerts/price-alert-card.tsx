import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { PriceAlertWithDetails } from "@shared/schema";
import { formatPrice } from "@/lib/utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Trash2, Bell, Tag, ArrowUp, ArrowDown, Percent } from "lucide-react";

interface PriceAlertCardProps {
  alert: PriceAlertWithDetails;
}

export function PriceAlertCard({ alert }: PriceAlertCardProps) {
  const { toast } = useToast();
  const [isActive, setIsActive] = useState(alert.isActive);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Format alert type for display
  const formatAlertType = (type: string) => {
    switch (type) {
      case "above": return "Price rises above";
      case "below": return "Price falls below";
      case "percentage_increase": return "Price increases by";
      case "percentage_decrease": return "Price decreases by";
      default: return type;
    }
  };

  // Get alert description based on type
  const getAlertDescription = () => {
    if (alert.alertType.includes("percentage") && alert.percentage) {
      return `${formatAlertType(alert.alertType)} ${alert.percentage}%`;
    }
    return `${formatAlertType(alert.alertType)} ${formatPrice(alert.targetPrice)}`;
  };

  // Get icon based on alert type
  const getAlertIcon = () => {
    switch (alert.alertType) {
      case "above": return <ArrowUp className="h-4 w-4 text-red-500" />;
      case "below": return <ArrowDown className="h-4 w-4 text-green-500" />;
      case "percentage_increase": return <Percent className="h-4 w-4 text-amber-500" />;
      case "percentage_decrease": return <Percent className="h-4 w-4 text-blue-500" />;
      default: return <Bell className="h-4 w-4" />;
    }
  };

  // Update alert active status
  const updateAlertMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PUT", `/api/price-alerts/${alert.id}`, {
        isActive: !isActive,
      });
    },
    onSuccess: () => {
      setIsActive(!isActive);
      queryClient.invalidateQueries({ queryKey: ["/api/price-alerts", alert.userId] });
      
      toast({
        title: isActive ? "Alert paused" : "Alert activated",
        description: isActive 
          ? "You won't receive notifications for this alert" 
          : "You'll be notified when conditions are met",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error updating alert",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete alert
  const deleteAlertMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", `/api/price-alerts/${alert.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/price-alerts", alert.userId] });
      
      toast({
        title: "Alert deleted",
        description: "Your price alert has been removed",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error deleting alert",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <>
      <Card className={isActive ? undefined : "opacity-70"}>
        <CardHeader className="pb-2">
          <div className="flex justify-between items-start">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Tag className="h-4 w-4" />
              {alert.legoSet.name}
            </CardTitle>
            <Badge variant={isActive ? "default" : "outline"}>
              {isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <CardDescription className="text-xs">
            #{alert.legoSet.setNumber}
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <div className="flex items-center mb-2">
            {getAlertIcon()}
            <span className="ml-2 text-sm">{getAlertDescription()}</span>
          </div>
          
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground">Current value:</span>
            <span className="font-medium">{formatPrice(alert.legoSet.currentValue)}</span>
          </div>
        </CardContent>
        
        <CardFooter className="flex justify-between items-center pt-2 border-t">
          <div className="flex items-center gap-2">
            <Switch 
              checked={isActive} 
              onCheckedChange={() => updateAlertMutation.mutate()}
              disabled={updateAlertMutation.isPending}
            />
            <span className="text-xs text-muted-foreground">
              {isActive ? "Active" : "Inactive"}
            </span>
          </div>
          
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-destructive hover:text-destructive h-8 w-8 p-0"
            onClick={() => setShowDeleteDialog(true)}
            disabled={deleteAlertMutation.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </CardFooter>
      </Card>
      
      {/* Delete confirmation dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Price Alert</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this price alert for {alert.legoSet.name}?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteAlertMutation.mutate()}
              disabled={deleteAlertMutation.isPending}
            >
              {deleteAlertMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}