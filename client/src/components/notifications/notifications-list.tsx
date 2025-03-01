import { useQuery, useMutation } from "@tanstack/react-query";
import { Notification } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Bell, AlertTriangle, Info, Tag, ShoppingCart } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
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

interface NotificationsListProps {
  userId: number;
  limit?: number;
}

export function NotificationsList({ userId, limit }: NotificationsListProps) {
  // Fetch user's notifications
  const { data: notifications, isLoading, error } = useQuery<Notification[]>({
    queryKey: ["/api/notifications", userId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/notifications/${userId}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to fetch notifications");
      }
      return response.json();
    }
  });

  // Mark notification as read
  const markAsReadMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("PUT", `/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications", userId] });
    }
  });

  // Delete notification
  const deleteNotificationMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/notifications/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications", userId] });
    }
  });

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-[120px] w-full rounded-lg" />
        ))}
      </div>
    );
  }

  // Error state
  if (error || !notifications) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>
          {error instanceof Error ? error.message : "Failed to load notifications"}
        </AlertDescription>
      </Alert>
    );
  }

  // Empty state
  if (notifications.length === 0) {
    return (
      <Alert>
        <Bell className="h-4 w-4" />
        <AlertTitle>No notifications</AlertTitle>
        <AlertDescription>
          You don't have any notifications at the moment.
        </AlertDescription>
      </Alert>
    );
  }

  // Get notification icon based on type
  const getNotificationIcon = (type: string) => {
    switch(type) {
      case "price_alert":
        return <Tag className="h-5 w-5 text-green-500" />;
      case "market_listing":
        return <ShoppingCart className="h-5 w-5 text-blue-500" />;
      default:
        return <Info className="h-5 w-5 text-neutral-500" />;
    }
  };

  // Format notification time
  const formatNotificationTime = (dateString: string | Date) => {
    try {
      const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
      return formatDistanceToNow(date, { addSuffix: true });
    } catch (e) {
      return "recently";
    }
  };

  // Limit notifications if needed
  const displayNotifications = limit 
    ? notifications.slice(0, limit) 
    : notifications;

  // Display notifications
  return (
    <div className="space-y-4">
      {displayNotifications.map((notification) => (
        <Card 
          key={notification.id} 
          className={`transition-colors ${notification.isRead ? 'bg-card' : 'bg-muted/30'}`}
        >
          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2">
                {getNotificationIcon(notification.type)}
                <CardTitle className="text-base">
                  {notification.title}
                </CardTitle>
              </div>
              <Badge variant={notification.isRead ? "outline" : "default"} className="ml-2">
                {notification.isRead ? "Read" : "New"}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {formatNotificationTime(notification.createdAt)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{notification.message}</p>
          </CardContent>
          <CardFooter className="flex justify-end gap-2 pt-0">
            {!notification.isRead && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => markAsReadMutation.mutate(notification.id)}
                disabled={markAsReadMutation.isPending}
              >
                Mark as read
              </Button>
            )}
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-destructive hover:text-destructive"
              onClick={() => deleteNotificationMutation.mutate(notification.id)}
              disabled={deleteNotificationMutation.isPending}
            >
              Delete
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}