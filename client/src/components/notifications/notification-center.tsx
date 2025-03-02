import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Link } from "wouter";
import { NotificationsList } from "./notifications-list";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Notification } from "@shared/schema";

interface NotificationCenterProps {
  userId: number;
}

export function NotificationCenter({ userId }: NotificationCenterProps) {
  const [open, setOpen] = useState(false);

  // Fetch unread notification count
  const { data, isLoading } = useQuery<Notification[]>({
    queryKey: ["/api/notifications", userId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/notifications/${userId}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to fetch notifications");
      }
      return response.json();
    }
  });

  // Count unread notifications
  const unreadCount = data?.filter(notification => !notification.isRead).length || 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-[95vw] md:w-[380px] p-0" 
        align="end"
        side="bottom"
        sideOffset={20}
      >
        <div className="flex items-center justify-between p-4 pb-2">
          <h4 className="font-medium">Notifications</h4>
          <Link href="/alerts">
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => setOpen(false)}>
              View all
            </Button>
          </Link>
        </div>
        <div className="max-h-[60vh] md:max-h-[400px] overflow-y-auto px-4 pb-4">
          <NotificationsList userId={userId} limit={5} />
        </div>
      </PopoverContent>
    </Popover>
  );
}