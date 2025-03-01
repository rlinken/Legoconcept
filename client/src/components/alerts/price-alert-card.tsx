import { useState } from "react";
import { PriceAlert, PriceAlertWithDetails } from "@shared/schema";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatPrice } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Trash2, Bell, AlertTriangle } from "lucide-react";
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

interface PriceAlertCardProps {
  alert: PriceAlertWithDetails;
}

export function PriceAlertCard({ alert }: PriceAlertCardProps) {
  const { toast } = useToast();
  const [isActive, setIsActive] = useState(alert.isActive);
  const [isDeleting, setIsDeleting] = useState(false);

  // Format alert type for display
  const formatAlertType = (type: string) => {
    switch(type) {
      case "above": return "When price goes above";
      case "below": return "When price goes below";
      case "percentage_increase": return "When price increases by";
      default: return type;
    }
  };

  // Get alert description based on type
  const getAlertDescription = () => {
    if (alert.alertType === "percentage_increase" && alert.percentage) {
      return `${formatAlertType(alert.alertType)} ${alert.percentage}% from ${formatPrice(alert.targetPrice)}`;
    }
    return `${formatAlertType(alert.alertType)} ${formatPrice(alert.targetPrice)}`;
  };

  // Handle toggling alert active status
  const handleToggleActive = async () => {
    try {
      const newStatus = !isActive;
      setIsActive(newStatus);
      
      await apiRequest("PATCH", `/api/price-alerts/${alert.id}`, {
        isActive: newStatus
      });
      
      toast({
        title: newStatus ? "Alert activated" : "Alert deactivated",
        description: `Price alert for ${alert.legoSet.name} has been ${newStatus ? "activated" : "deactivated"}.`
      });
      
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/price-alerts"] });
    } catch (error) {
      // Revert state on error
      setIsActive(alert.isActive);
      toast({
        title: "Error updating alert",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
    }
  };

  // Handle deleting an alert
  const handleDeleteAlert = async () => {
    try {
      setIsDeleting(true);
      await apiRequest("DELETE", `/api/price-alerts/${alert.id}`);
      
      toast({
        title: "Alert deleted",
        description: `Price alert for ${alert.legoSet.name} has been deleted.`
      });
      
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/price-alerts"] });
    } catch (error) {
      toast({
        title: "Error deleting alert",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Determine badge color based on alert type
  const getBadgeVariant = () => {
    switch(alert.alertType) {
      case "above": return "default";
      case "below": return "secondary";
      case "percentage_increase": return "destructive";
      default: return "outline";
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-1">
        <div className="flex justify-between items-start">
          <CardTitle className="text-xl truncate">{alert.legoSet.name}</CardTitle>
          <Badge variant={getBadgeVariant()}>{alert.alertType.replace('_', ' ')}</Badge>
        </div>
        <CardDescription>
          Set #{alert.legoSet.setNumber}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm">{getAlertDescription()}</span>
        </div>
        
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Current value:</span>
          <span className="font-medium">{formatPrice(alert.legoSet.currentValue)}</span>
        </div>
        
        {alert.lastTriggered && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Last triggered:</span>
            <span className="text-sm">
              {new Date(alert.lastTriggered).toLocaleDateString()}
            </span>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex justify-between border-t p-4">
        <div className="flex items-center space-x-2">
          <Switch 
            checked={isActive} 
            onCheckedChange={handleToggleActive}
            id={`active-${alert.id}`}
          />
          <label 
            htmlFor={`active-${alert.id}`}
            className="text-sm cursor-pointer"
          >
            {isActive ? "Active" : "Inactive"}
          </label>
        </div>
        
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete price alert</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this price alert for {alert.legoSet.name}? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleDeleteAlert}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}