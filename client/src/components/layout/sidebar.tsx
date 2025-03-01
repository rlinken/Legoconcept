import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, 
  Layers, 
  Store, 
  BarChart2, 
  History, 
  Heart, 
  Settings, 
  HelpCircle,
  Bell,
  Shield
} from "lucide-react";

interface NavItemProps {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  active?: boolean;
}

function NavItem({ href, icon, children, active }: NavItemProps) {
  return (
    <li>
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
  
  return (
    <div className="hidden md:block w-64 bg-white border-r border-neutral-300 h-screen sticky top-16">
      <nav className="p-4 flex flex-col h-full">
        <ul className="space-y-1">
          <NavItem 
            href="/" 
            icon={<LayoutDashboard className="text-xl" />} 
            active={location === "/" || location === ""}
          >
            Dashboard
          </NavItem>
          <NavItem 
            href="/collection" 
            icon={<Layers className="text-xl" />} 
            active={location === "/collection"}
          >
            My Collection
          </NavItem>
          <NavItem 
            href="/marketplace" 
            icon={<Store className="text-xl" />} 
            active={location === "/marketplace"}
          >
            Marketplace
          </NavItem>
          <NavItem 
            href="/trends" 
            icon={<BarChart2 className="text-xl" />} 
            active={location === "/trends"}
          >
            Market Trends
          </NavItem>
          <NavItem 
            href="/transactions" 
            icon={<History className="text-xl" />} 
            active={location === "/transactions"}
          >
            Transaction History
          </NavItem>
          <NavItem 
            href="/watchlist" 
            icon={<Heart className="text-xl" />} 
            active={location === "/watchlist"}
          >
            Watchlist
          </NavItem>
          <NavItem 
            href="/alerts" 
            icon={<Bell className="text-xl" />} 
            active={location === "/alerts"}
          >
            Price Alerts
          </NavItem>
        </ul>
        
        <div className="mt-auto">
          <div className="border-t border-neutral-300 pt-4 mt-4">
            <ul className="space-y-1">
              <NavItem 
                href="/settings" 
                icon={<Settings className="text-xl" />} 
                active={location === "/settings"}
              >
                Settings
              </NavItem>
              <NavItem 
                href="/help" 
                icon={<HelpCircle className="text-xl" />} 
                active={location === "/help"}
              >
                Help Center
              </NavItem>
              <NavItem 
                href="/admin" 
                icon={<Shield className="text-xl" />} 
                active={location === "/admin"}
              >
                Admin
              </NavItem>
            </ul>
          </div>
        </div>
      </nav>
    </div>
  );
}
