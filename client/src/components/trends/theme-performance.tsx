import { Card, CardContent } from "@/components/ui/card";
import { themePerformanceData } from "@/lib/legoData";

export function ThemePerformance() {
  // Calculate max value for better scaling
  const maxGrowth = Math.max(...themePerformanceData.map(theme => Math.abs(theme.growth)));
  
  return (
    <Card className="bg-white rounded-xl shadow-sm mb-4 theme-performance">
      <CardContent className="p-5">
        <h3 className="font-heading font-semibold mb-4">Theme Performance</h3>
        
        <div className="space-y-4">
          {themePerformanceData.map((theme) => (
            <div key={theme.theme}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">{theme.theme}</span>
                <span className={`text-sm font-semibold ${theme.growth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {theme.growth >= 0 ? '+' : ''}{theme.growth.toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-neutral-200 rounded-full h-3">
                <div 
                  className={`${theme.growth >= 0 ? 'bg-green-500' : 'bg-red-500'} h-3 rounded-full transition-all duration-500`} 
                  style={{ width: `${theme.percentage}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
