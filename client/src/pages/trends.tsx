import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendItem } from "@/components/trends/trend-item";
import { ThemePerformance } from "@/components/trends/theme-performance";
import { PageTourButton } from "@/components/onboarding/app-tour";
import { themePerformanceData, trendingSetsData } from "@/lib/legoData";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

// Mock price history data
const priceHistoryData = [
  { month: "Jan", starWars: 100, harryPotter: 100, ideas: 100, creator: 100 },
  { month: "Feb", starWars: 102, harryPotter: 98, ideas: 101, creator: 99 },
  { month: "Mar", starWars: 104, harryPotter: 103, ideas: 103, creator: 100 },
  { month: "Apr", starWars: 108, harryPotter: 105, ideas: 104, creator: 102 },
  { month: "May", starWars: 110, harryPotter: 108, ideas: 106, creator: 103 },
  { month: "Jun", starWars: 112, harryPotter: 110, ideas: 107, creator: 104 },
  { month: "Jul", starWars: 116, harryPotter: 112, ideas: 109, creator: 106 },
  { month: "Aug", starWars: 114, harryPotter: 114, ideas: 110, creator: 107 },
  { month: "Sep", starWars: 118, harryPotter: 115, ideas: 111, creator: 108 },
  { month: "Oct", starWars: 120, harryPotter: 116, ideas: 112, creator: 109 },
  { month: "Nov", starWars: 122, harryPotter: 118, ideas: 113, creator: 110 },
  { month: "Dec", starWars: 118, harryPotter: 115, ideas: 113, creator: 110 },
];

// Mock retirement effect data
const retirementEffectData = [
  { month: "-6", value: 100 },
  { month: "-5", value: 98 },
  { month: "-4", value: 102 },
  { month: "-3", value: 105 },
  { month: "-2", value: 110 },
  { month: "-1", value: 115 },
  { month: "Retired", value: 120 },
  { month: "+1", value: 130 },
  { month: "+2", value: 145 },
  { month: "+3", value: 155 },
  { month: "+4", value: 160 },
  { month: "+5", value: 165 },
  { month: "+6", value: 170 },
];

export default function Trends() {
  const [timeframe, setTimeframe] = useState<"30d" | "90d" | "1y" | "all">("1y");
  
  return (
    <div className="container mx-auto pb-16 md:pb-0">
      <div className="mb-4 md:mb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-heading font-bold mb-3 md:mb-6">Market Trends</h1>
          <PageTourButton 
            pagePath="/trends" 
            buttonText="Tour Trends"
            className="hidden sm:flex trends-tour-button"
            variant="ghost"
          />
        </div>
        
        <Tabs defaultValue="overview" className="mb-4 md:mb-6">
          <TabsList className="flex flex-wrap h-auto sm:h-10">
            <TabsTrigger value="overview" className="h-9 text-xs sm:text-sm px-2 sm:px-3">Market Overview</TabsTrigger>
            <TabsTrigger value="themes" className="h-9 text-xs sm:text-sm px-2 sm:px-3">Theme Analysis</TabsTrigger>
            <TabsTrigger value="retirement" className="h-9 text-xs sm:text-sm px-2 sm:px-3">Retirement Effect</TabsTrigger>
            <TabsTrigger value="predictions" className="h-9 text-xs sm:text-sm px-2 sm:px-3">Predictions</TabsTrigger>
          </TabsList>
          
          <TabsContent value="overview" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-neutral-500">Market Growth (1 Year)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">+15.4%</div>
                  <p className="text-xs text-neutral-500 mt-1">Across all themes and sets</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-neutral-500">Best Performing Theme</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">Star Wars</div>
                  <p className="text-xs text-green-500 font-medium mt-1">+18.4% growth</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-neutral-500">Retirement Premium</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">+42.1%</div>
                  <p className="text-xs text-neutral-500 mt-1">Average growth after retirement</p>
                </CardContent>
              </Card>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-5 trends-chart">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <h3 className="font-heading font-semibold text-sm sm:text-base">Price History by Theme</h3>
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button 
                      className={`px-2 sm:px-3 py-1 rounded-full ${timeframe === "30d" ? "bg-accent text-white" : "bg-neutral-200 text-neutral-500"} text-xs sm:text-sm font-medium h-7 sm:h-8`}
                      onClick={() => setTimeframe("30d")}
                    >
                      1M
                    </button>
                    <button 
                      className={`px-2 sm:px-3 py-1 rounded-full ${timeframe === "90d" ? "bg-accent text-white" : "bg-neutral-200 text-neutral-500"} text-xs sm:text-sm font-medium h-7 sm:h-8`}
                      onClick={() => setTimeframe("90d")}
                    >
                      3M
                    </button>
                    <button 
                      className={`px-2 sm:px-3 py-1 rounded-full ${timeframe === "1y" ? "bg-accent text-white" : "bg-neutral-200 text-neutral-500"} text-xs sm:text-sm font-medium h-7 sm:h-8`}
                      onClick={() => setTimeframe("1y")}
                    >
                      1Y
                    </button>
                    <button 
                      className={`px-2 sm:px-3 py-1 rounded-full ${timeframe === "all" ? "bg-accent text-white" : "bg-neutral-200 text-neutral-500"} text-xs sm:text-sm font-medium h-7 sm:h-8`}
                      onClick={() => setTimeframe("all")}
                    >
                      ALL
                    </button>
                  </div>
                </div>
                
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={priceHistoryData}
                      margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="starWars" 
                        name="Star Wars" 
                        stroke="#f97316" 
                        activeDot={{ r: 8 }} 
                      />
                      <Line 
                        type="monotone" 
                        dataKey="harryPotter" 
                        name="Harry Potter" 
                        stroke="#8b5cf6" 
                      />
                      <Line 
                        type="monotone" 
                        dataKey="ideas" 
                        name="Ideas" 
                        stroke="#3b82f6" 
                      />
                      <Line 
                        type="monotone" 
                        dataKey="creator" 
                        name="Creator Expert" 
                        stroke="#10b981" 
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              
              <ThemePerformance />
            </div>
          </TabsContent>
          
          <TabsContent value="themes" className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Theme Growth Rates</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {themePerformanceData.map((theme) => (
                      <div key={theme.theme}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium">{theme.theme}</span>
                          <span className={`text-sm ${theme.growth > 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {theme.growth > 0 ? '+' : ''}{theme.growth}%
                          </span>
                        </div>
                        <div className="w-full bg-neutral-200 rounded-full h-2">
                          <div 
                            className={`${theme.growth > 0 ? 'bg-accent' : 'bg-red-500'} h-2 rounded-full`} 
                            style={{ width: `${theme.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle>Theme Performance Factors</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center p-3 border rounded-lg">
                      <div className="mr-4 bg-amber-100 rounded-full p-2 text-amber-800">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="font-medium">Media Popularity</h4>
                        <p className="text-sm text-neutral-500">Film & TV releases boost theme demand</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center p-3 border rounded-lg">
                      <div className="mr-4 bg-green-100 rounded-full p-2 text-green-800">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="font-medium">Age & Retirement</h4>
                        <p className="text-sm text-neutral-500">Older themes with retired sets perform better</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center p-3 border rounded-lg">
                      <div className="mr-4 bg-blue-100 rounded-full p-2 text-blue-800">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="font-medium">Collector Appeal</h4>
                        <p className="text-sm text-neutral-500">Themes with adult appeal show stronger growth</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center p-3 border rounded-lg">
                      <div className="mr-4 bg-purple-100 rounded-full p-2 text-purple-800">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="font-medium">Price Point</h4>
                        <p className="text-sm text-neutral-500">Higher-priced themes often see better ROI</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="retirement" className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Retirement Effect on Price</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={retirementEffectData}
                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis />
                        <Tooltip />
                        <Line 
                          type="monotone" 
                          dataKey="value" 
                          name="Value" 
                          stroke="#e11d48" 
                          activeDot={{ r: 8 }} 
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 p-4 bg-neutral-100 rounded-lg">
                    <h4 className="font-medium mb-2">Key Insights:</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm text-neutral-600">
                      <li>Sets typically gain 42% in value within 6 months of retirement</li>
                      <li>Most significant growth occurs in months 1-3 after retirement</li>
                      <li>Anticipatory price increases often begin 1-2 months before official retirement</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
              
              <Card className="trending-sets">
                <CardHeader>
                  <CardTitle>Recently Retired Sets</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {trendingSetsData.map((set) => (
                      <TrendItem key={set.id} set={set} />
                    ))}
                  </div>
                  <div className="mt-4 p-4 bg-neutral-100 rounded-lg">
                    <h4 className="font-medium mb-2">Retirement Indicators:</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm text-neutral-600">
                      <li>Sets typically retire after 18-24 months on the market</li>
                      <li>Limited editions and special releases may retire sooner</li>
                      <li>Watch for "Retiring Soon" tags on official LEGO store</li>
                      <li>Reduced retail availability often precedes retirement</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="predictions" className="mt-4">
            <Card className="market-insights">
              <CardHeader>
                <CardTitle>Market Predictions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium text-lg mb-2">Short-Term Outlook (3-6 Months)</h3>
                    <ul className="space-y-2">
                      <li className="flex items-start">
                        <span className="bg-green-100 text-green-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        </span>
                        <span className="text-sm">Star Wars sets expected to increase 8-12% with upcoming Disney+ series</span>
                      </li>
                      <li className="flex items-start">
                        <span className="bg-green-100 text-green-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        </span>
                        <span className="text-sm">Ideas sets continue strong performance with 10-15% growth potential</span>
                      </li>
                      <li className="flex items-start">
                        <span className="bg-red-100 text-red-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                          </svg>
                        </span>
                        <span className="text-sm">City theme expected to remain flat or decline slightly</span>
                      </li>
                    </ul>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium text-lg mb-2">Long-Term Trends (1-2 Years)</h3>
                    <ul className="space-y-2">
                      <li className="flex items-start">
                        <span className="bg-green-100 text-green-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        </span>
                        <span className="text-sm">Creator Expert modular buildings projected for 25-30% growth</span>
                      </li>
                      <li className="flex items-start">
                        <span className="bg-green-100 text-green-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        </span>
                        <span className="text-sm">Harry Potter theme likely to surge with confirmed future content</span>
                      </li>
                      <li className="flex items-start">
                        <span className="bg-yellow-100 text-yellow-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </span>
                        <span className="text-sm">Market volatility expected for licensed themes dependent on media reception</span>
                      </li>
                    </ul>
                  </div>
                  
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium text-lg mb-2">Sets to Watch</h3>
                    <ul className="space-y-2">
                      <li className="flex items-center">
                        <span className="bg-amber-100 text-amber-800 rounded-full p-1 mr-2">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </span>
                        <span className="text-sm">Titanic (10294) - Likely retiring in Q4 with 35%+ growth potential</span>
                      </li>
                      <li className="flex items-center">
                        <span className="bg-amber-100 text-amber-800 rounded-full p-1 mr-2">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </span>
                        <span className="text-sm">Boutique Hotel (10297) - Approaching retirement window</span>
                      </li>
                      <li className="flex items-center">
                        <span className="bg-amber-100 text-amber-800 rounded-full p-1 mr-2">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </span>
                        <span className="text-sm">Ghostbusters ECTO-1 (10274) - Strong appreciation potential</span>
                      </li>
                    </ul>
                  </div>
                  
                  <div className="p-4 border rounded-lg roi-calculator">
                    <h3 className="font-medium text-lg mb-2">Investment Strategy</h3>
                    <ul className="space-y-2">
                      <li className="flex items-start">
                        <span className="bg-blue-100 text-blue-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </span>
                        <span className="text-sm">Focus on exclusive sets with high piece counts and adult appeal</span>
                      </li>
                      <li className="flex items-start">
                        <span className="bg-blue-100 text-blue-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </span>
                        <span className="text-sm">Diversify across multiple themes to mitigate individual set risk</span>
                      </li>
                      <li className="flex items-start">
                        <span className="bg-blue-100 text-blue-800 rounded-full p-1 mr-2 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </span>
                        <span className="text-sm">Monitor LEGO announcements closely for retirement news</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
