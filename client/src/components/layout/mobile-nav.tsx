import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Layers, Store, BarChart2 } from "lucide-react";

interface MobileNavItemProps {
  href: string;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
}

function MobileNavItem({ href, icon, label, active }: MobileNavItemProps) {
  return (
    <Link href={href}>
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
  
  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-300 z-40">
      <div className="flex items-center justify-around">
        <MobileNavItem 
          href="/" 
          icon={<LayoutDashboard className="h-5 w-5" />} 
          label="Dashboard" 
          active={location === "/" || location === ""}
        />
        <MobileNavItem 
          href="/collection" 
          icon={<Layers className="h-5 w-5" />} 
          label="Collection" 
          active={location === "/collection"}
        />
        <MobileNavItem 
          href="/marketplace" 
          icon={<Store className="h-5 w-5" />} 
          label="Marketplace" 
          active={location === "/marketplace"}
        />
        <MobileNavItem 
          href="/trends" 
          icon={<BarChart2 className="h-5 w-5" />} 
          label="Trends" 
          active={location === "/trends"}
        />
      </div>
    </div>
  );
}
