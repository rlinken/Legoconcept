import { Card, CardContent } from "@/components/ui/card";
import { useState } from "react";
import { growthChartData } from "@/lib/legoData";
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

type TimeRange = "1M" | "3M" | "6M" | "1Y" | "ALL";

export function PortfolioGrowth() {
  const [timeRange, setTimeRange] = useState<TimeRange>("6M");
  
  // Filter data based on selected time range
  const getFilteredData = () => {
    switch (timeRange) {
      case "1M":
        return growthChartData.slice(11, 12);
      case "3M":
        return growthChartData.slice(9, 12);
      case "6M":
        return growthChartData.slice(6, 12);
      case "1Y":
        return growthChartData;
      case "ALL":
        return growthChartData;
      default:
        return growthChartData;
    }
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
                tickFormatter={(value) => `$${(value / 1000).toFixed(1)}k`}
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
