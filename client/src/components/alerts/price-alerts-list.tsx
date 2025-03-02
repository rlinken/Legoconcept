import { useQuery } from "@tanstack/react-query";
import { PriceAlertWithDetails } from "@shared/schema";
import { PriceAlertCard } from "./price-alert-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Bell, AlertTriangle } from "lucide-react";

interface PriceAlertsListProps {
  userId: number | null;
}

export function PriceAlertsList({ userId }: PriceAlertsListProps) {
  // Fetch user's price alerts
  const { data: alerts, isLoading, error } = useQuery<PriceAlertWithDetails[]>({
    queryKey: ["/api/price-alerts", userId],
    enabled: !!userId, // Only run query if userId exists
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/price-alerts/user/${userId}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to fetch price alerts");
      }
      return response.json();
    }
  });

  // Loading state
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-[250px] w-full rounded-lg" />
        ))}
      </div>
    );
  }

  // Error state
  if (error || !alerts) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>
          {error instanceof Error ? error.message : "Failed to load price alerts"}
        </AlertDescription>
      </Alert>
    );
  }

  // Empty state
  if (alerts.length === 0) {
    return (
      <Alert>
        <Bell className="h-4 w-4" />
        <AlertTitle>No price alerts</AlertTitle>
        <AlertDescription>
          You don't have any price alerts set up yet. Create an alert to get notified when prices change.
        </AlertDescription>
      </Alert>
    );
  }

  // Display price alerts
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {alerts.map((alert) => (
        <PriceAlertCard key={alert.id} alert={alert} />
      ))}
    </div>
  );
}