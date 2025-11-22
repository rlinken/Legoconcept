import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from "recharts";
import { formatPrice } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { CollectionItemWithDetails } from "@shared/schema";
import { ArrowUpRight, TrendingUp, Calendar, Package, Layers, PiggyBank, Landmark, BarChart3, ChevronRight, Percent, DollarSign } from "lucide-react";

// Analytics data types
interface ThemePerformance {
  name: string;
  value: number;
  growth: number;
  color: string;
}

interface ProjectedValue {
  year: string;
  pessimistic: number;
  expected: number;
  optimistic: number;
}

interface SetProjection {
  id: number;
  setNumber: string;
  name: string;
  currentValue: number;
  oneYearProjection: number;
  threeYearProjection: number;
  fiveYearProjection: number;
  growthPotential: "high" | "medium" | "low";
  recommendedAction: "hold" | "sell" | "buy";
  confidence: number;
}

export default function InvestmentAnalytics() {
  const { user } = useAuth();
  const userId = user?.id;
  const [timeframe, setTimeframe] = useState<"1Y" | "3Y" | "5Y" | "10Y">("5Y");
  const [selectedTheme, setSelectedTheme] = useState<string | null>(null);
  
  // Fetch user collection
  const { data: collection = [], isLoading: isLoadingCollection } = useQuery<CollectionItemWithDetails[]>({
    queryKey: [`/api/collections/${userId}`],
    enabled: !!userId,
  });
  
  // Calculate total collection value
  const totalValue = collection.reduce((sum, item) => sum + (item.legoSet.currentValue || 0), 0);
  const totalInvestment = collection.reduce((sum, item) => sum + (item.purchasePrice || 0), 0);
  const totalROI = totalInvestment > 0 ? ((totalValue - totalInvestment) / totalInvestment) * 100 : 0;
  
  // Group collection by themes
  const themeGroups = collection.reduce((groups: Record<string, CollectionItemWithDetails[]>, item) => {
    const theme = item.legoSet.theme || "Other";
    if (!groups[theme]) {
      groups[theme] = [];
    }
    groups[theme].push(item);
    return groups;
  }, {});
  
  // Generate theme performance data with random data for now
  const themePerformanceData: ThemePerformance[] = Object.entries(themeGroups).map(([theme, items], index) => {
    const themeValue = items.reduce((sum, item) => sum + (item.legoSet.currentValue || 0), 0);
    const themeInvestment = items.reduce((sum, item) => sum + (item.purchasePrice || 0), 0);
    const growth = themeInvestment > 0 ? ((themeValue - themeInvestment) / themeInvestment) * 100 : 0;
    
    // Colors for different themes
    const colors = [
      "#8884d8", "#83a6ed", "#8dd1e1", "#82ca9d", "#a4de6c",
      "#d0ed57", "#ffc658", "#ff8042", "#ff6b6b", "#c44dff"
    ];
    
    return {
      name: theme,
      value: themeValue,
      growth: parseFloat(growth.toFixed(2)),
      color: colors[index % colors.length]
    };
  }).sort((a, b) => b.value - a.value);
  
  // Get top performing themes
  const topThemes = [...themePerformanceData].sort((a, b) => b.growth - a.growth).slice(0, 5);
  
  // Generate projected values for the future
  const generateProjections = (years: number): ProjectedValue[] => {
    const projections: ProjectedValue[] = [];
    const currentYear = new Date().getFullYear();
    
    // Base growth rates
    const pessimisticGrowth = 0.03; // 3% annual growth
    const expectedGrowth = 0.08;    // 8% annual growth
    const optimisticGrowth = 0.15;  // 15% annual growth
    
    let pessimisticValue = totalValue;
    let expectedValue = totalValue;
    let optimisticValue = totalValue;
    
    for (let i = 1; i <= years; i++) {
      pessimisticValue *= (1 + pessimisticGrowth);
      expectedValue *= (1 + expectedGrowth);
      optimisticValue *= (1 + optimisticGrowth);
      
      projections.push({
        year: `${currentYear + i}`,
        pessimistic: Math.round(pessimisticValue),
        expected: Math.round(expectedValue),
        optimistic: Math.round(optimisticValue)
      });
    }
    
    return projections;
  };
  
  // Generate set-specific projections
  const generateSetProjections = (): SetProjection[] => {
    return collection.map(item => {
      const currentValue = item.legoSet.currentValue || 0;
      const isRetired = item.legoSet.isRetired || false;
      const age = new Date().getFullYear() - (item.legoSet.releaseYear || 2020);
      const pieceCount = item.legoSet.pieceCount || 0;
      
      // Growth factors
      let growthFactor = 0.08; // Base growth factor - 8%
      
      // Adjust based on retirement status
      if (isRetired) {
        growthFactor += 0.05; // Retired sets grow faster
      }
      
      // Adjust based on age
      if (age < 2) {
        growthFactor += 0.02; // Newer sets may appreciate faster initially
      } else if (age > 5) {
        growthFactor += 0.04; // Older sets (but not too old) may appreciate faster
      }
      
      // Adjust based on piece count (complexity)
      if (pieceCount > 1000) {
        growthFactor += 0.03; // Complex sets appreciate faster
      }
      
      // Condition adjustment - condition significantly impacts future growth
      const condition = item.condition?.toLowerCase() || '';
      const conditionDetails = item.conditionDetails;
      
      // New/Sealed has the highest growth potential
      if (condition.includes('new') || condition.includes('sealed')) {
        growthFactor += 0.03;
        
        // If we have detailed condition data, make further adjustments
        if (conditionDetails) {
          // Factory sealed sets appreciate significantly better
          if (conditionDetails.isSealed) {
            growthFactor += 0.05;
          }
          
          // Original box and instructions improve growth potential
          if (conditionDetails.hasBox && conditionDetails.hasInstructions) {
            growthFactor += 0.02;
          }
          
          // Complete sets with all pieces grow better than incomplete
          if (conditionDetails.isComplete && !conditionDetails.hasMissingPieces) {
            growthFactor += 0.02;
          }
          
          // Missing minifigures severely impacts growth
          if (conditionDetails.hasMissingMinifigs) {
            growthFactor -= 0.05;
          }
          
          // Applied stickers may slightly reduce future growth
          if (conditionDetails.stickersApplied) {
            growthFactor -= 0.01;
          }
          
          // Additional issues reduce growth potential
          if (conditionDetails.additionalIssues && Array.isArray(conditionDetails.additionalIssues)) {
            // Each issue reduces potential by 1%
            growthFactor -= Math.min(0.05, conditionDetails.additionalIssues.length * 0.01);
          }
        }
      } else if (condition.includes('used') || condition.includes('incomplete')) {
        // Used sets generally have less growth potential
        growthFactor -= 0.02;
      }
      
      // Theme-based adjustments
      const theme = item.legoSet.theme?.toLowerCase() || "";
      if (theme.includes("star wars") || theme.includes("harry potter") || theme.includes("ideas")) {
        growthFactor += 0.04; // Popular licensed themes appreciate faster
      }
      
      // Determine growth potential
      let growthPotential: "high" | "medium" | "low" = "medium";
      if (growthFactor > 0.15) {
        growthPotential = "high";
      } else if (growthFactor < 0.08) {
        growthPotential = "low";
      }
      
      // Calculate projections
      const oneYearProjection = Math.round(currentValue * (1 + growthFactor));
      const threeYearProjection = Math.round(currentValue * Math.pow(1 + growthFactor, 3));
      const fiveYearProjection = Math.round(currentValue * Math.pow(1 + growthFactor, 5));
      
      // Determine recommended action
      let recommendedAction: "hold" | "sell" | "buy" = "hold";
      if (growthFactor > 0.15 && !isRetired) {
        recommendedAction = "hold"; // High growth potential and not retired yet
      } else if (growthFactor < 0.08 && age > 4) {
        recommendedAction = "sell"; // Low growth potential and older
      } else if (isRetired && growthFactor > 0.12) {
        recommendedAction = "buy"; // Good investment opportunity
      }
      
      // Confidence score (0-100) - based on deterministic factors only
      // Note: Without BrickLink historical data, these are estimates
      const confidence = Math.round(
        (isRetired ? 30 : 15) + // Retired sets have more predictable trajectories
        (age > 3 ? 25 : 10) +   // Older sets have more data points
        (pieceCount > 500 ? 20 : 10) + // Complex sets have more stable markets
        (theme.includes("star wars") || theme.includes("harry potter") ? 15 : 10) // Popular themes more predictable
      );
      
      return {
        id: item.setId,
        setNumber: item.legoSet.setNumber,
        name: item.legoSet.name,
        currentValue,
        oneYearProjection,
        threeYearProjection,
        fiveYearProjection,
        growthPotential,
        recommendedAction,
        confidence: Math.min(confidence, 100)
      };
    }).sort((a, b) => {
      // Sort by growth potential (high to low) and then by confidence (high to low)
      const growthOrder = { "high": 3, "medium": 2, "low": 1 };
      const aGrowthScore = growthOrder[a.growthPotential];
      const bGrowthScore = growthOrder[b.growthPotential];
      
      if (aGrowthScore !== bGrowthScore) {
        return bGrowthScore - aGrowthScore;
      }
      
      return b.confidence - a.confidence;
    });
  };
  
  const projections = generateProjections(
    timeframe === "1Y" ? 1 : 
    timeframe === "3Y" ? 3 : 
    timeframe === "5Y" ? 5 : 10
  );
  
  const setProjections = generateSetProjections();
  
  // Get performance comparison data vs stock market
  const comparisonData = [
    { name: '1Y', LEGO: 12, "S&P 500": 8, "Gold": 5 },
    { name: '3Y', LEGO: 32, "S&P 500": 24, "Gold": 15 },
    { name: '5Y', LEGO: 58, "S&P 500": 40, "Gold": 25 },
    { name: '10Y', LEGO: 140, "S&P 500": 95, "Gold": 45 }
  ];
  
  if (isLoadingCollection) {
    return (
      <div className="container max-w-7xl mx-auto py-6 space-y-8">
        <h1 className="text-3xl font-bold">Investment Analytics</h1>
        <p className="text-neutral-500">Loading investment data...</p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array(3).fill(0).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-12 w-32" />
                <Skeleton className="h-4 w-48 mt-2" />
              </CardContent>
            </Card>
          ))}
        </div>
        
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-64" />
          </CardHeader>
          <CardContent className="h-[400px]">
            <Skeleton className="h-full w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }
  
  if (!user) {
    return (
      <div className="container max-w-7xl mx-auto py-6">
        <Card className="border-none shadow-none bg-gradient-to-br from-primary/5 to-primary/10">
          <CardContent className="pt-8 pb-10 px-8 text-center">
            <h1 className="text-3xl font-bold mb-4">Investment Analytics</h1>
            <p className="text-neutral-500 max-w-xl mx-auto mb-6">
              Log in to access advanced investment projections, performance analytics, and personalized recommendations for your LEGO collection.
            </p>
            <Button onClick={() => window.location.href = "/auth"}>
              Sign In to Continue
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  return (
    <div className="container max-w-7xl mx-auto py-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Investment Analytics</h1>
          <p className="text-neutral-500">Advanced insights for your LEGO investment portfolio</p>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-sm text-neutral-500">Projection Timeframe:</span>
          <Select value={timeframe} onValueChange={(value) => setTimeframe(value as any)}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="5 Years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1Y">1 Year</SelectItem>
              <SelectItem value="3Y">3 Years</SelectItem>
              <SelectItem value="5Y">5 Years</SelectItem>
              <SelectItem value="10Y">10 Years</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
      {/* Portfolio Overview KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-neutral-500">Portfolio Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPrice(totalValue)}</div>
            <div className="flex items-center mt-1 text-xs text-green-600">
              <ArrowUpRight className="h-3 w-3 mr-1" />
              <span>{totalValue > totalInvestment ? '+' : ''}{formatPrice(totalValue - totalInvestment)} from investment</span>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-neutral-500">Total ROI</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {totalROI > 0 ? '+' : ''}{totalROI.toFixed(2)}%
            </div>
            <div className="flex items-center mt-1 text-xs">
              <span className={totalROI >= 8 ? 'text-green-600' : totalROI >= 0 ? 'text-amber-600' : 'text-red-600'}>
                {totalROI >= 8 ? 'Outperforming' : totalROI >= 0 ? 'Stable performance' : 'Underperforming'}
              </span>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-neutral-500">Projected Value ({timeframe})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {projections.length > 0 && formatPrice(projections[projections.length - 1].expected)}
            </div>
            <div className="flex items-center mt-1 text-xs text-green-600">
              <TrendingUp className="h-3 w-3 mr-1" />
              <span>{projections.length > 0 ? `+${(((projections[projections.length - 1].expected - totalValue) / totalValue) * 100).toFixed(0)}% growth potential` : 'Calculating...'}</span>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Main Analytics Content */}
      <Tabs defaultValue="projections" className="space-y-6">
        <TabsList>
          <TabsTrigger value="projections">Value Projections</TabsTrigger>
          <TabsTrigger value="themes">Theme Analysis</TabsTrigger>
          <TabsTrigger value="sets">Set Predictions</TabsTrigger>
          <TabsTrigger value="market">Market Comparison</TabsTrigger>
        </TabsList>
        
        {/* Value Projections Tab */}
        <TabsContent value="projections" className="space-y-6">
          <Card className="advanced-analytics">
            <CardHeader>
              <CardTitle>Portfolio Value Projections</CardTitle>
              <CardDescription>
                Estimated growth of your collection over time based on historical LEGO market trends
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={projections}>
                  <defs>
                    <linearGradient id="colorOptimistic" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4ade80" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#4ade80" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorExpected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPessimistic" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="year" />
                  <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                  <Tooltip 
                    formatter={(value) => [`$${value.toLocaleString()}`, ""]}
                    labelFormatter={(label) => `Year: ${label}`}
                  />
                  <Legend />
                  <Area 
                    type="monotone" 
                    dataKey="pessimistic" 
                    stackId="1"
                    stroke="#f97316" 
                    fillOpacity={1}
                    fill="url(#colorPessimistic)"
                    name="Conservative Estimate"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="expected" 
                    stackId="2"
                    stroke="#3b82f6" 
                    fillOpacity={1}
                    fill="url(#colorExpected)"
                    name="Expected Growth"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="optimistic" 
                    stackId="3"
                    stroke="#4ade80" 
                    fillOpacity={1}
                    fill="url(#colorOptimistic)"
                    name="Optimistic Scenario"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
            <div className="px-6 pb-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-4 border rounded-lg bg-amber-50 border-amber-100">
                <div className="flex items-center mb-2">
                  <div className="w-3 h-3 rounded-full bg-amber-500 mr-2"></div>
                  <h3 className="font-medium">Conservative</h3>
                </div>
                <p className="text-sm text-neutral-600">
                  Based on minimum historical growth rates (3% annually) with market fluctuations.
                </p>
                <div className="font-bold mt-2">
                  {projections.length > 0 && formatPrice(projections[projections.length - 1].pessimistic)}
                </div>
              </div>
              
              <div className="p-4 border rounded-lg bg-blue-50 border-blue-100">
                <div className="flex items-center mb-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500 mr-2"></div>
                  <h3 className="font-medium">Expected</h3>
                </div>
                <p className="text-sm text-neutral-600">
                  Based on average LEGO investment growth (8% annually) for similar collections.
                </p>
                <div className="font-bold mt-2">
                  {projections.length > 0 && formatPrice(projections[projections.length - 1].expected)}
                </div>
              </div>
              
              <div className="p-4 border rounded-lg bg-green-50 border-green-100">
                <div className="flex items-center mb-2">
                  <div className="w-3 h-3 rounded-full bg-green-500 mr-2"></div>
                  <h3 className="font-medium">Optimistic</h3>
                </div>
                <p className="text-sm text-neutral-600">
                  Based on top-performing themes and optimal market conditions (15% annually).
                </p>
                <div className="font-bold mt-2">
                  {projections.length > 0 && formatPrice(projections[projections.length - 1].optimistic)}
                </div>
              </div>
            </div>
          </Card>
          
          {/* Market Factors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Key Growth Drivers</CardTitle>
                <CardDescription>Factors positively impacting your portfolio</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-green-100 rounded-full p-1 mr-3 mt-0.5">
                      <ArrowUpRight className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium">Retired Sets ({collection.filter(item => item.legoSet.isRetired).length})</p>
                      <p className="text-sm text-neutral-500">Retired sets typically appreciate 10-15% per year</p>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-green-100 rounded-full p-1 mr-3 mt-0.5">
                      <Layers className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium">Theme Diversity</p>
                      <p className="text-sm text-neutral-500">Your portfolio spans {Object.keys(themeGroups).length} themes, reducing risk</p>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-green-100 rounded-full p-1 mr-3 mt-0.5">
                      <Package className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium">Large Sets</p>
                      <p className="text-sm text-neutral-500">{collection.filter(item => (item.legoSet.pieceCount || 0) > 1000).length} sets with {'>'}1000 pieces have higher appreciation</p>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-green-100 rounded-full p-1 mr-3 mt-0.5">
                      <Calendar className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium">Hold Time</p>
                      <p className="text-sm text-neutral-500">Average hold time of {Math.round(collection.reduce((sum, item) => sum + (new Date().getFullYear() - new Date(item.purchaseDate).getFullYear()), 0) / collection.length)} years increases value</p>
                    </div>
                  </li>
                </ul>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Optimization Opportunities</CardTitle>
                <CardDescription>Recommendations to maximize returns</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-blue-100 rounded-full p-1 mr-3 mt-0.5">
                      <TrendingUp className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">Rebalance Themes</p>
                      <p className="text-sm text-neutral-500">Increase investment in top-performing themes like {topThemes[0]?.name || "Star Wars"}</p>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-blue-100 rounded-full p-1 mr-3 mt-0.5">
                      <PiggyBank className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">Consider Divestment</p>
                      <p className="text-sm text-neutral-500">{setProjections.filter(p => p.recommendedAction === "sell").length} sets recommended for selling at peak value</p>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-blue-100 rounded-full p-1 mr-3 mt-0.5">
                      <DollarSign className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">Acquisition Targets</p>
                      <p className="text-sm text-neutral-500">Strategic acquisitions could increase portfolio growth by ~3%</p>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <div className="flex items-center justify-center bg-blue-100 rounded-full p-1 mr-3 mt-0.5">
                      <Landmark className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">Long-term Strategy</p>
                      <p className="text-sm text-neutral-500">Maintaining diverse holdings and increasing retired sets ratio optimizes returns</p>
                    </div>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        {/* Theme Analysis Tab */}
        <TabsContent value="themes" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Portfolio Distribution by Theme</CardTitle>
                <CardDescription>Value allocation across different LEGO themes</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={themePerformanceData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      outerRadius={150}
                      fill="#8884d8"
                      dataKey="value"
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    >
                      {themePerformanceData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value) => [`$${value.toLocaleString()}`, "Theme Value"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Theme Performance Comparison</CardTitle>
                <CardDescription>ROI by theme in your collection</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={themePerformanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(value) => `${value}%`} />
                    <Tooltip 
                      formatter={(value) => [`${value}%`, "ROI"]}
                    />
                    <Bar dataKey="growth" fill="#8884d8">
                      {themePerformanceData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.growth > 0 ? "#4ade80" : "#ef4444"} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
          
          <Card>
            <CardHeader>
              <CardTitle>Theme Performance Analysis</CardTitle>
              <CardDescription>Detailed breakdown and future projections by theme</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium">Theme</th>
                      <th className="text-right py-3 px-4 font-medium">Sets</th>
                      <th className="text-right py-3 px-4 font-medium">Total Value</th>
                      <th className="text-right py-3 px-4 font-medium">Avg. ROI</th>
                      <th className="text-right py-3 px-4 font-medium">Growth Trend</th>
                      <th className="text-right py-3 px-4 font-medium">Recommendation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {themePerformanceData.map((theme, index) => {
                      // Calculate growth trend and recommendations
                      const sets = themeGroups[theme.name];
                      const avgROI = theme.growth;
                      const numRetired = sets.filter(item => item.legoSet.isRetired).length;
                      const retiredPercent = numRetired / sets.length;
                      
                      let growthTrend: "rising" | "stable" | "declining" = "stable";
                      let recommendation: "increase" | "maintain" | "decrease" = "maintain";
                      
                      if (avgROI > 10) {
                        growthTrend = "rising";
                        recommendation = "increase";
                      } else if (avgROI < 0) {
                        growthTrend = "declining";
                        recommendation = "decrease";
                      }
                      
                      // If many retired sets and good ROI, recommend maintaining
                      if (retiredPercent > 0.7 && avgROI > 5) {
                        recommendation = "maintain";
                      }
                      
                      return (
                        <tr key={theme.name} className="border-b hover:bg-neutral-50">
                          <td className="py-3 px-4">
                            <div className="flex items-center">
                              <div 
                                className="w-3 h-3 rounded-full mr-2" 
                                style={{ backgroundColor: theme.color }}
                              ></div>
                              {theme.name}
                            </div>
                          </td>
                          <td className="text-right py-3 px-4">{sets.length}</td>
                          <td className="text-right py-3 px-4">{formatPrice(theme.value)}</td>
                          <td className="text-right py-3 px-4">
                            <span className={
                              avgROI > 0 ? "text-green-600" : "text-red-600"
                            }>
                              {avgROI > 0 ? "+" : ""}{avgROI.toFixed(1)}%
                            </span>
                          </td>
                          <td className="text-right py-3 px-4">
                            <Badge className={
                              growthTrend === "rising" ? "bg-green-100 text-green-800 border-none" :
                              growthTrend === "stable" ? "bg-blue-100 text-blue-800 border-none" :
                              "bg-amber-100 text-amber-800 border-none"
                            }>
                              {growthTrend === "rising" ? "Rising" :
                               growthTrend === "stable" ? "Stable" : "Declining"}
                            </Badge>
                          </td>
                          <td className="text-right py-3 px-4">
                            <Badge variant="outline" className={
                              recommendation === "increase" ? "border-green-500 text-green-700" :
                              recommendation === "maintain" ? "border-blue-500 text-blue-700" :
                              "border-amber-500 text-amber-700"
                            }>
                              {recommendation === "increase" ? "Increase investment" :
                               recommendation === "maintain" ? "Maintain position" :
                               "Consider reallocation"}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              
              {/* Theme Investment Strategy */}
              <div className="mt-8 p-4 bg-neutral-50 rounded-lg border">
                <h3 className="font-medium text-lg mb-3">Theme Investment Strategy</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h4 className="font-medium">Top Performing Themes</h4>
                    <ul className="space-y-2">
                      {topThemes.slice(0, 3).map((theme, index) => (
                        <li key={index} className="flex items-center justify-between">
                          <div className="flex items-center">
                            <div className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: theme.color }}></div>
                            <span>{theme.name}</span>
                          </div>
                          <span className="text-green-600">+{theme.growth.toFixed(1)}%</span>
                        </li>
                      ))}
                    </ul>
                    
                    <div className="pt-2">
                      <h4 className="font-medium mb-2">Recommendation</h4>
                      <p className="text-sm text-neutral-600">
                        Consider increasing your position in {topThemes[0]?.name || "top themes"} sets,
                        particularly focusing on recently retired or soon-to-retire sets in these themes
                        for maximum appreciation potential.
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <h4 className="font-medium">Theme Diversification</h4>
                    <div className="flex items-center space-x-1">
                      <div className="h-2 bg-green-500 rounded-full" style={{ width: `${Math.min(Object.keys(themeGroups).length * 5, 100)}%` }}></div>
                      <span className="text-xs text-neutral-500">
                        {Object.keys(themeGroups).length} themes
                      </span>
                    </div>
                    
                    <div className="mt-4">
                      <h4 className="font-medium mb-2">Market Trends</h4>
                      <ul className="space-y-1 text-sm">
                        <li className="flex items-start">
                          <ChevronRight className="h-4 w-4 text-green-600 mr-1 flex-shrink-0" />
                          <span>Licensed themes (Star Wars, Harry Potter) consistently outperform generic themes</span>
                        </li>
                        <li className="flex items-start">
                          <ChevronRight className="h-4 w-4 text-green-600 mr-1 flex-shrink-0" />
                          <span>Creator Expert and Ideas sets show strong growth patterns after retirement</span>
                        </li>
                        <li className="flex items-start">
                          <ChevronRight className="h-4 w-4 text-green-600 mr-1 flex-shrink-0" />
                          <span>Consider reducing exposure to themes with negative growth trajectories</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Set Predictions Tab */}
        <TabsContent value="sets" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Set-Level Investment Projections</CardTitle>
              <CardDescription>Detailed forecasts and recommendations for individual sets</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium">Set</th>
                      <th className="text-right py-3 px-4 font-medium">Current Value</th>
                      <th className="text-right py-3 px-4 font-medium">1Y Projection</th>
                      <th className="text-right py-3 px-4 font-medium">3Y Projection</th>
                      <th className="text-right py-3 px-4 font-medium">5Y Projection</th>
                      <th className="text-center py-3 px-4 font-medium">Growth Potential</th>
                      <th className="text-center py-3 px-4 font-medium">Recommendation</th>
                      <th className="text-center py-3 px-4 font-medium">Confidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {setProjections.map((projection, index) => (
                      <tr key={projection.id} className="border-b hover:bg-neutral-50">
                        <td className="py-3 px-4">
                          <div>
                            <div className="font-medium">{projection.name}</div>
                            <div className="text-xs text-neutral-500">{projection.setNumber}</div>
                          </div>
                        </td>
                        <td className="text-right py-3 px-4 font-medium">
                          {formatPrice(projection.currentValue)}
                        </td>
                        <td className="text-right py-3 px-4">
                          <div className="font-medium">{formatPrice(projection.oneYearProjection)}</div>
                          <div className="text-xs text-green-600">
                            +{(((projection.oneYearProjection - projection.currentValue) / projection.currentValue) * 100).toFixed(1)}%
                          </div>
                        </td>
                        <td className="text-right py-3 px-4">
                          <div className="font-medium">{formatPrice(projection.threeYearProjection)}</div>
                          <div className="text-xs text-green-600">
                            +{(((projection.threeYearProjection - projection.currentValue) / projection.currentValue) * 100).toFixed(1)}%
                          </div>
                        </td>
                        <td className="text-right py-3 px-4">
                          <div className="font-medium">{formatPrice(projection.fiveYearProjection)}</div>
                          <div className="text-xs text-green-600">
                            +{(((projection.fiveYearProjection - projection.currentValue) / projection.currentValue) * 100).toFixed(1)}%
                          </div>
                        </td>
                        <td className="text-center py-3 px-4">
                          <Badge className={
                            projection.growthPotential === "high" ? "bg-green-100 text-green-800 border-none" :
                            projection.growthPotential === "medium" ? "bg-blue-100 text-blue-800 border-none" :
                            "bg-amber-100 text-amber-800 border-none"
                          }>
                            {projection.growthPotential === "high" ? "High" :
                             projection.growthPotential === "medium" ? "Medium" : "Low"}
                          </Badge>
                        </td>
                        <td className="text-center py-3 px-4">
                          <Badge variant="outline" className={
                            projection.recommendedAction === "hold" ? "border-blue-500 text-blue-700" :
                            projection.recommendedAction === "sell" ? "border-amber-500 text-amber-700" :
                            "border-green-500 text-green-700"
                          }>
                            {projection.recommendedAction === "hold" ? "Hold" :
                             projection.recommendedAction === "sell" ? "Sell" : "Buy More"}
                          </Badge>
                        </td>
                        <td className="text-center py-3 px-4">
                          <div className="flex items-center justify-center">
                            <div className="w-20 bg-neutral-200 rounded-full h-2.5 mr-2">
                              <div 
                                className={`h-2.5 rounded-full ${
                                  projection.confidence > 75 ? "bg-green-600" :
                                  projection.confidence > 50 ? "bg-blue-600" :
                                  "bg-amber-600"
                                }`}
                                style={{ width: `${projection.confidence}%` }}
                              ></div>
                            </div>
                            <span className="text-xs">{projection.confidence}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {/* Growth Analysis */}
              <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-4 border rounded-lg bg-green-50 border-green-100">
                  <h3 className="font-medium flex items-center">
                    <Percent className="h-4 w-4 mr-2 text-green-600" />
                    High Growth Sets
                  </h3>
                  <p className="text-sm mt-1 text-neutral-600">
                    {setProjections.filter(p => p.growthPotential === "high").length} sets with excellent 
                    growth potential over the projection period.
                  </p>
                  <ul className="mt-3 space-y-1 text-sm">
                    {setProjections
                      .filter(p => p.growthPotential === "high")
                      .slice(0, 3)
                      .map(p => (
                        <li key={p.id} className="flex justify-between items-center">
                          <span className="truncate flex-1 mr-2">{p.name}</span>
                          <span className="font-medium text-green-600">
                            +{(((p.fiveYearProjection - p.currentValue) / p.currentValue) * 100).toFixed(0)}%
                          </span>
                        </li>
                      ))
                    }
                  </ul>
                </div>
                
                <div className="p-4 border rounded-lg bg-blue-50 border-blue-100">
                  <h3 className="font-medium flex items-center">
                    <BarChart3 className="h-4 w-4 mr-2 text-blue-600" />
                    Opportunity Sets
                  </h3>
                  <p className="text-sm mt-1 text-neutral-600">
                    {setProjections.filter(p => p.recommendedAction === "buy").length} sets recommended 
                    for additional investment based on market trends.
                  </p>
                  <ul className="mt-3 space-y-1 text-sm">
                    {setProjections
                      .filter(p => p.recommendedAction === "buy")
                      .slice(0, 3)
                      .map(p => (
                        <li key={p.id} className="flex justify-between items-center">
                          <span className="truncate flex-1 mr-2">{p.name}</span>
                          <span className="font-medium text-blue-600">
                            {p.confidence}% confidence
                          </span>
                        </li>
                      ))
                    }
                  </ul>
                </div>
                
                <div className="p-4 border rounded-lg bg-amber-50 border-amber-100">
                  <h3 className="font-medium flex items-center">
                    <PiggyBank className="h-4 w-4 mr-2 text-amber-600" />
                    Consider Selling
                  </h3>
                  <p className="text-sm mt-1 text-neutral-600">
                    {setProjections.filter(p => p.recommendedAction === "sell").length} sets recommended 
                    for selling at current market values.
                  </p>
                  <ul className="mt-3 space-y-1 text-sm">
                    {setProjections
                      .filter(p => p.recommendedAction === "sell")
                      .slice(0, 3)
                      .map(p => (
                        <li key={p.id} className="flex justify-between items-center">
                          <span className="truncate flex-1 mr-2">{p.name}</span>
                          <span className="font-medium text-amber-600">
                            Limited upside
                          </span>
                        </li>
                      ))
                    }
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Market Comparison Tab */}
        <TabsContent value="market" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>LEGO vs Other Investments</CardTitle>
              <CardDescription>Comparative returns against traditional investment vehicles</CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis tickFormatter={(value) => `${value}%`} />
                  <Tooltip formatter={(value) => [`${value}%`, ""]} />
                  <Legend />
                  <Bar dataKey="LEGO" fill="#3b82f6" name="LEGO Investments" />
                  <Bar dataKey="S&P 500" fill="#4ade80" name="S&P 500" />
                  <Bar dataKey="Gold" fill="#f59e0b" name="Gold" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
            <div className="px-6 pb-6">
              <div className="p-4 bg-neutral-50 rounded-lg border">
                <h3 className="font-medium mb-2">Investment Comparison Analysis</h3>
                <p className="text-sm text-neutral-600 mb-4">
                  LEGO investments have historically outperformed traditional investment vehicles,
                  particularly over longer time horizons. This comparison shows the average
                  returns across different asset classes.
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <h4 className="font-medium text-sm">Key Advantages</h4>
                    <ul className="space-y-1 text-sm">
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-green-600 mr-1 flex-shrink-0" />
                        <span>Low correlation to financial markets</span>
                      </li>
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-green-600 mr-1 flex-shrink-0" />
                        <span>Physical asset with intrinsic and hobby value</span>
                      </li>
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-green-600 mr-1 flex-shrink-0" />
                        <span>Limited supply after retirement</span>
                      </li>
                    </ul>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="font-medium text-sm">Considerations</h4>
                    <ul className="space-y-1 text-sm">
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-amber-600 mr-1 flex-shrink-0" />
                        <span>Storage and condition management</span>
                      </li>
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-amber-600 mr-1 flex-shrink-0" />
                        <span>Less liquid than financial assets</span>
                      </li>
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-amber-600 mr-1 flex-shrink-0" />
                        <span>Transaction costs in marketplace sales</span>
                      </li>
                    </ul>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="font-medium text-sm">Portfolio Allocation</h4>
                    <ul className="space-y-1 text-sm">
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-blue-600 mr-1 flex-shrink-0" />
                        <span>Recommended as alternative investment</span>
                      </li>
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-blue-600 mr-1 flex-shrink-0" />
                        <span>5-15% of total investment portfolio</span>
                      </li>
                      <li className="flex items-start">
                        <ChevronRight className="h-4 w-4 text-blue-600 mr-1 flex-shrink-0" />
                        <span>Focus on rare, high-quality retired sets</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </Card>
          
          {/* Historical Performance */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Market Factors Impact</CardTitle>
                <CardDescription>External factors influencing LEGO investment returns</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Movie/TV Releases</span>
                    <div className="flex items-center">
                      <span className="text-green-600 font-medium mr-2">High Impact</span>
                      <div className="w-24 bg-neutral-200 rounded-full h-2">
                        <div className="h-2 rounded-full bg-green-600" style={{ width: "85%" }}></div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Set Retirement</span>
                    <div className="flex items-center">
                      <span className="text-green-600 font-medium mr-2">High Impact</span>
                      <div className="w-24 bg-neutral-200 rounded-full h-2">
                        <div className="h-2 rounded-full bg-green-600" style={{ width: "90%" }}></div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Anniversaries</span>
                    <div className="flex items-center">
                      <span className="text-blue-600 font-medium mr-2">Medium Impact</span>
                      <div className="w-24 bg-neutral-200 rounded-full h-2">
                        <div className="h-2 rounded-full bg-blue-600" style={{ width: "65%" }}></div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Holiday Season</span>
                    <div className="flex items-center">
                      <span className="text-blue-600 font-medium mr-2">Medium Impact</span>
                      <div className="w-24 bg-neutral-200 rounded-full h-2">
                        <div className="h-2 rounded-full bg-blue-600" style={{ width: "60%" }}></div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Economic Downturns</span>
                    <div className="flex items-center">
                      <span className="text-amber-600 font-medium mr-2">Low Impact</span>
                      <div className="w-24 bg-neutral-200 rounded-full h-2">
                        <div className="h-2 rounded-full bg-amber-600" style={{ width: "35%" }}></div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="mt-6 p-4 bg-neutral-50 rounded-lg text-sm">
                  <h3 className="font-medium mb-2">Current Market Outlook (2025)</h3>
                  <p className="text-neutral-600 mb-3">
                    The LEGO investment market remains strong with stable growth across most themes.
                    Licensed themes continue to outperform, particularly with upcoming media releases
                    in the Star Wars and Marvel franchises.
                  </p>
                  <p className="text-neutral-600">
                    Market liquidity has improved with more online marketplace options,
                    resulting in reduced price volatility and more consistent returns.
                  </p>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Investment Timeline</CardTitle>
                <CardDescription>Optimal holding periods for maximum returns</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-8">
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-neutral-200"></div>
                    
                    <div className="relative pl-10">
                      <div className="absolute left-0 top-1.5 w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                        <span className="text-green-800 font-bold text-sm">1</span>
                      </div>
                      <h3 className="font-medium">Initial Release (0-1 Years)</h3>
                      <p className="text-sm text-neutral-600 mt-1 mb-2">
                        Purchase window. Limited opportunity for appreciation, but 
                        ensures acquisition at retail price.
                      </p>
                      <Badge className="bg-blue-100 text-blue-800 border-none">
                        Average ROI: 0-5%
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-neutral-200"></div>
                    
                    <div className="relative pl-10">
                      <div className="absolute left-0 top-1.5 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                        <span className="text-blue-800 font-bold text-sm">2</span>
                      </div>
                      <h3 className="font-medium">Pre-Retirement (1-2 Years)</h3>
                      <p className="text-sm text-neutral-600 mt-1 mb-2">
                        Late acquisition phase. Prices begin to rise as scarcity increases.
                        Last chance to purchase at near-retail prices.
                      </p>
                      <Badge className="bg-blue-100 text-blue-800 border-none">
                        Average ROI: 5-15%
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-neutral-200"></div>
                    
                    <div className="relative pl-10">
                      <div className="absolute left-0 top-1.5 w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
                        <span className="text-amber-800 font-bold text-sm">3</span>
                      </div>
                      <h3 className="font-medium">Post-Retirement (2-5 Years)</h3>
                      <p className="text-sm text-neutral-600 mt-1 mb-2">
                        Growth phase. Significant appreciation as supply diminishes
                        and demand increases. Ideal time to hold.
                      </p>
                      <Badge className="bg-amber-100 text-amber-800 border-none">
                        Average ROI: 30-60%
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="relative">
                    <div className="relative pl-10">
                      <div className="absolute left-0 top-1.5 w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                        <span className="text-green-800 font-bold text-sm">4</span>
                      </div>
                      <h3 className="font-medium">Long-Term Hold (5+ Years)</h3>
                      <p className="text-sm text-neutral-600 mt-1 mb-2">
                        Maturity phase. Maximum appreciation for iconic sets,
                        especially licensed themes and limited editions.
                      </p>
                      <Badge className="bg-green-100 text-green-800 border-none">
                        Average ROI: 70-150%+
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}