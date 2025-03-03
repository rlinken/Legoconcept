import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Layers, Store, BarChart2, Bell, Heart, MessageSquare, Plus, Menu, TrendingUp } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AddSetDialog } from "@/components/collection/add-set-dialog";

interface MobileNavItemProps {
  href: string;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

function MobileNavItem({ href, icon, label, active, onClick, className }: MobileNavItemProps) {
  if (onClick) {
    return (
      <button 
        onClick={onClick}
        className="w-1/5 focus:outline-none"
      >
        <div className={cn(
          "flex flex-col items-center py-2 cursor-pointer",
          active ? "text-red-600" : "text-neutral-400"
        )}>
          {icon}
          <span className="text-xs mt-1">{label}</span>
        </div>
      </button>
    );
  }
  
  return (
    <Link href={href} className={cn("w-1/5", 
      href === "/" ? "dashboard-overview" : "",
      href === "/collection" ? "collection-nav" : "",
      href === "/marketplace" ? "marketplace-nav" : "",
      href === "/watchlist" ? "watchlist-nav" : "",
      href === "/help" ? "help-center-nav" : ""
    )}>
      <div className={cn(
        "flex flex-col items-center py-2 cursor-pointer",
        active ? "text-red-600" : "text-neutral-400"
      )}>
        {icon}
        <span className="text-xs mt-1">{label}</span>
      </div>
    </Link>
  );
}

export function MobileNav() {
  const [location] = useLocation();
  const { user } = useAuth();
  const [addSetDialogOpen, setAddSetDialogOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Determine if we're on a page where it makes sense to show the add button
  const showAddButton = location === "/collection";
  
  // Define our navigation items
  const navItems = [
    {
      href: "/",
      icon: <LayoutDashboard className="h-5 w-5" />,
      label: "Dashboard",
      active: location === "/" || location === "",
    },
    {
      href: "/collection",
      icon: <Layers className="h-5 w-5" />,
      label: "Collection",
      active: location === "/collection",
    },
    {
      href: "/marketplace",
      icon: <Store className="h-5 w-5" />,
      label: "Market",
      active: location === "/marketplace",
    },
    {
      href: "/watchlist",
      icon: <Heart className="h-5 w-5" />,
      label: "Watchlist",
      active: location === "/watchlist",
    },
  ];
  
  // Add a contextual 5th item based on current page
  let fifthItem;
  
  if (showAddButton) {
    // When on collection page, show Add button
    fifthItem = {
      href: "", // Empty string for button action
      icon: <Plus className="h-5 w-5" />,
      label: "Add",
      active: false,
      onClick: () => setAddSetDialogOpen(true),
    };
  } else if (location === "/investment-analytics") {
    // Show analytics when on analytics page
    fifthItem = {
      href: "/investment-analytics",
      icon: <TrendingUp className="h-5 w-5" />,
      label: "Analytics",
      active: true,
    };
  } else {
    // Otherwise show trends
    fifthItem = {
      href: "/trends",
      icon: <BarChart2 className="h-5 w-5" />,
      label: "Trends",
      active: location === "/trends",
    };
  }
  
  return (
    <>
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-300 z-40 pb-safe">
        <div className="flex items-center justify-between">
          {navItems.map((item, index) => (
            <MobileNavItem 
              key={index}
              href={item.href}
              icon={item.icon}
              label={item.label}
              active={item.active}
              onClick={undefined}
            />
          ))}
          <MobileNavItem 
            key="fifth-item"
            href={fifthItem.href}
            icon={fifthItem.icon}
            label={fifthItem.label}
            active={fifthItem.active || false}
            onClick={fifthItem.onClick}
          />
        </div>
      </div>
      
      {/* Add Set Dialog */}
      <AddSetDialog 
        open={addSetDialogOpen} 
        onOpenChange={setAddSetDialogOpen}
      />
    </>
  );
}
