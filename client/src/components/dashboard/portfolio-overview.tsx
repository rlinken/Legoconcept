import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PortfolioStats } from "@/lib/types";
import { Info, TrendingUp } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface PortfolioOverviewProps {
  stats: PortfolioStats;
  loading: boolean;
}

export function PortfolioOverview({ stats, loading }: PortfolioOverviewProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-4 rounded-full" />
              </div>
              <Skeleton className="h-8 w-1/2 mb-2" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <Card className="dashboard-card">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-neutral-400 text-sm font-medium">Total Collection Value</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="h-4 w-4 text-neutral-400 hover:text-neutral-500 cursor-pointer" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>The current market value of all sets in your collection</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="flex items-baseline">
            <span className="text-3xl font-bold text-primary">{formatCurrency(stats.totalValue)}</span>
            <span className="ml-2 text-green-500 font-medium text-sm flex items-center">
              <TrendingUp className="mr-1 h-3 w-3" />
              {stats.totalROI.toFixed(1)}%
            </span>
          </div>
          <div className="text-neutral-400 text-sm mt-1">
            From investment: {formatCurrency(stats.investmentValue)}
          </div>
        </CardContent>
      </Card>
      
      <Card className="dashboard-card">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-neutral-400 text-sm font-medium">Total ROI</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="h-4 w-4 text-neutral-400 hover:text-neutral-500 cursor-pointer" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>Return on investment across your entire collection</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="flex items-baseline">
            <span className="text-3xl font-bold text-primary">+{stats.totalROI.toFixed(1)}%</span>
            <span className="ml-2 text-neutral-400 font-medium text-sm">
              Past Year
            </span>
          </div>
          <div className="text-neutral-400 text-sm mt-1">Outperforming market by 12.3%</div>
        </CardContent>
      </Card>
      
      <Card className="dashboard-card">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-neutral-400 text-sm font-medium">Collection Size</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="h-4 w-4 text-neutral-400 hover:text-neutral-500 cursor-pointer" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>Total number of sets in your collection</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="flex items-baseline">
            <span className="text-3xl font-bold text-primary">{stats.collectionSize}</span>
            <span className="ml-2 text-green-500 font-medium text-sm flex items-center">
              <TrendingUp className="mr-1 h-3 w-3" />
              5
            </span>
          </div>
          <div className="text-neutral-400 text-sm mt-1">
            {stats.listedForSale} sets listed for sale
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
