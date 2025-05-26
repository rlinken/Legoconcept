import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import {
  LayoutDashboard, 
  Layers, 
  Store, 
  BarChart2, 
  History, 
  Heart, 
  Bell,
  HelpCircle,
  TrendingUp,
  Search,
  ShieldAlert
} from "lucide-react";

interface NavItemProps {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}

function NavItem({ href, icon, children, active, className }: NavItemProps) {
  return (
    <li className={className}>
      <Link href={href}>
        <div className={cn(
          "flex items-center space-x-3 px-3 py-2 rounded-lg font-medium cursor-pointer",
          active 
            ? "bg-red-100 text-red-600" 
            : "text-neutral-500 hover:bg-neutral-200"
        )}>
          {icon}
          <span>{children}</span>
        </div>
      </Link>
    </li>
  );
}

export function Sidebar() {
  const [location] = useLocation();
  const { user } = useAuth();
  
  return (
    <div className="hidden md:block w-64 bg-white border-r border-neutral-300 h-screen sticky top-16">
      <nav className="p-4 flex flex-col h-full">
        <ul className="space-y-1">
          <NavItem 
            href="/" 
            icon={<LayoutDashboard className="text-xl" />} 
            active={location === "/" || location === ""}
            className="dashboard-overview"
          >
            Dashboard
          </NavItem>
          <NavItem 
            href="/collection" 
            icon={<Layers className="text-xl" />} 
            active={location === "/collection"}
            className="collection-nav"
          >
            My Collection
          </NavItem>
          <NavItem 
            href="/marketplace" 
            icon={<Store className="text-xl" />} 
            active={location === "/marketplace"}
            className="marketplace-nav"
          >
            Marketplace
          </NavItem>
          <NavItem 
            href="/investment-analytics" 
            icon={<TrendingUp className="text-xl" />} 
            active={location === "/investment-analytics" || location === "/trends"}
            className="investment-analytics-nav"
          >
            Investment Analytics
          </NavItem>
          <NavItem 
            href="/watchlist" 
            icon={<Heart className="text-xl" />} 
            active={location === "/watchlist"}
            className="watchlist-nav"
          >
            Watchlist
          </NavItem>
          <NavItem 
            href="/alerts" 
            icon={<Bell className="text-xl" />} 
            active={location === "/alerts"}
            className="alerts-nav"
          >
            Price Alerts
          </NavItem>
          <NavItem 
            href="/search" 
            icon={<Search className="text-xl" />} 
            active={location === "/search"}
            className="search-nav"
          >
            Advanced Search
          </NavItem>
          <NavItem 
            href="/transactions" 
            icon={<History className="text-xl" />} 
            active={location === "/transactions"}
            className="transactions-nav"
          >
            Transaction History
          </NavItem>
        </ul>
        
        <div className="mt-auto pt-4 border-t border-neutral-200 mt-4">
          <ul className="space-y-1">
            <NavItem 
              href="/help" 
              icon={<HelpCircle className="text-xl" />} 
              active={location === "/help"}
              className="help-center-nav"
            >
              Help Center
            </NavItem>
            
            {/* Admin Dashboard link - only visible to admin users */}
            {user?.isAdmin && (
              <NavItem 
                href="/admin/dashboard" 
                icon={<ShieldAlert className="text-xl" />} 
                active={location.startsWith("/admin")}
                className="admin-dashboard-nav"
              >
                Admin Dashboard
              </NavItem>
            )}
          </ul>
        </div>
        
        {/* No items in the sidebar footer anymore - moved to dropdown menu */}
      </nav>
    </div>
  );
}
