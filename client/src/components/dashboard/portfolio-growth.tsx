import { Card, CardContent } from "@/components/ui/card";
import { useState, useMemo } from "react";
import { useApp } from "@/context/AppContext";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import { GrowthDataPoint } from "@/lib/types";
import { format, subMonths } from "date-fns";

type TimeRange = "1M" | "3M" | "6M" | "1Y" | "ALL";

export function PortfolioGrowth() {
  const [timeRange, setTimeRange] = useState<TimeRange>("6M");
  const { portfolioStats, collections, hasCollection } = useApp();
  
  // Generate growth data based on user's collection
  const generateGrowthData = useMemo(() => {
    // If no collection or total value is 0, return empty chart data
    if (!hasCollection || portfolioStats.totalValue === 0) {
      // Generate past 12 months with $0 value
      return Array.from({ length: 12 }, (_, i) => {
        const date = subMonths(new Date(), 11 - i);
        return {
          date: format(date, "MMM"),
          value: 0,
        };
      });
    }
    
    // Calculate a simulated growth curve based on the current portfolio value
    const currentValue = portfolioStats.totalValue;
    const startValue = currentValue * 0.85; // Assume portfolio started at 85% of current value
    
    // Generate data points for the past 12 months
    return Array.from({ length: 12 }, (_, i) => {
      const date = subMonths(new Date(), 11 - i);
      // Create a growth curve that increases over time
      const growthFactor = 0.85 + (0.15 * (i / 11));
      const value = Math.round(currentValue * growthFactor);
      
      return {
        date: format(date, "MMM"),
        value: value,
      };
    });
  }, [portfolioStats.totalValue, hasCollection]);
  
  // Filter data based on selected time range
  const getFilteredData = () => {
    switch (timeRange) {
      case "1M":
        return generateGrowthData.slice(11, 12);
      case "3M":
        return generateGrowthData.slice(9, 12);
      case "6M":
        return generateGrowthData.slice(6, 12);
      case "1Y":
        return generateGrowthData;
      case "ALL":
        return generateGrowthData;
      default:
        return generateGrowthData;
    }
  };
  
  // Format Y-axis labels appropriately based on data range
  const formatYAxisTick = (value: number) => {
    if (value === 0) return "$0";
    if (value < 1000) return `$${value}`;
    return `$${(value / 1000).toFixed(1)}k`;
  };
  
  return (
    <Card className="bg-white rounded-xl shadow-sm">
      <CardContent className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
          <h2 className="font-heading font-semibold text-lg">Portfolio Growth</h2>
          <div className="flex flex-wrap items-center gap-2">
            <TimeRangeButton range="1M" currentRange={timeRange} onClick={() => setTimeRange("1M")} />
            <TimeRangeButton range="3M" currentRange={timeRange} onClick={() => setTimeRange("3M")} />
            <TimeRangeButton range="6M" currentRange={timeRange} onClick={() => setTimeRange("6M")} />
            <TimeRangeButton range="1Y" currentRange={timeRange} onClick={() => setTimeRange("1Y")} />
            <TimeRangeButton range="ALL" currentRange={timeRange} onClick={() => setTimeRange("ALL")} />
          </div>
        </div>
        
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={getFilteredData()}
              margin={{
                top: 10,
                right: 30,
                left: 0,
                bottom: 0,
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F1F1" />
              <XAxis dataKey="date" stroke="#767676" />
              <YAxis
                stroke="#767676"
                tickFormatter={formatYAxisTick}
                domain={[0, 'dataMax']}
              />
              <Tooltip
                formatter={(value) => [`$${value}`, "Value"]}
                labelFormatter={(label) => `Date: ${label}`}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#3A88FE"
                fill="#3A88FE10"
                activeDot={{ r: 8 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

interface TimeRangeButtonProps {
  range: TimeRange;
  currentRange: TimeRange;
  onClick: () => void;
}

function TimeRangeButton({ range, currentRange, onClick }: TimeRangeButtonProps) {
  return (
    <Button
      variant={currentRange === range ? "default" : "outline"}
      className={
        currentRange === range
          ? "bg-red-600 text-white hover:bg-red-700"
          : "bg-neutral-200 text-neutral-500 hover:bg-neutral-300 border-none"
      }
      onClick={onClick}
      size="sm"
    >
      {range}
    </Button>
  );
}
