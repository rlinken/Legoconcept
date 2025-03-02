import { ProfileEditor } from "@/components/profile/profile-editor";
import { AchievementShowcase } from "@/components/profile/achievement-showcase";
import { AchievementBadge } from "@/components/profile/achievement-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useApp } from "@/context/AppContext";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { User } from "@shared/schema";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleUserRound, Cog, Key, LogOut, ShieldAlert, UserRound, Trophy, Info, Bell } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useCollectionMilestones } from "@/hooks/use-collection-milestones";
import { StartTourButton } from "@/components/onboarding/app-tour";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("account");
  const { user, logoutMutation } = useAuth();
  const { collections } = useApp();
  const [, setLocation] = useLocation();

  const { data: userData } = useQuery<User>({
    queryKey: ["/api/user"],
    enabled: !!user,
  });

  const isAdmin = userData?.isAdmin || false;
  
  // Get milestone progress data
  const { milestonesWithProgress, achievedMilestones } = useCollectionMilestones(collections);
  
  // Find milestones that are near completion
  const nearCompletionMilestones = milestonesWithProgress?.filter(m => 
    !achievedMilestones.includes(m.id) && m.nearCompletion
  ) || [];

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        setLocation("/auth");
      }
    });
  };

  return (
    <div className="container py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Account Settings</h1>
        <Button 
          variant="outline" 
          onClick={handleLogout}
          disabled={logoutMutation.isPending}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign Out
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Navigation</CardTitle>
              <CircleUserRound className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <nav className="flex flex-col space-y-1">
                <Button 
                  variant={activeTab === "account" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("account")}
                >
                  <UserRound className="mr-2 h-4 w-4" />
                  Account
                </Button>
                <Button 
                  variant={activeTab === "achievements" ? "secondary" : "ghost"} 
                  className="justify-start relative" 
                  onClick={() => setActiveTab("achievements")}
                >
                  <Trophy className="mr-2 h-4 w-4" />
                  Achievements
                  {nearCompletionMilestones.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                        {nearCompletionMilestones.length}
                      </span>
                    </span>
                  )}
                </Button>
                <Button 
                  variant={activeTab === "security" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("security")}
                >
                  <Key className="mr-2 h-4 w-4" />
                  Security
                </Button>
                <Button 
                  variant={activeTab === "settings" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("settings")}
                >
                  <Cog className="mr-2 h-4 w-4" />
                  Preferences
                </Button>
                {isAdmin && (
                  <Button 
                    variant={activeTab === "admin" ? "secondary" : "ghost"} 
                    className="justify-start" 
                    onClick={() => setActiveTab("admin")}
                  >
                    <ShieldAlert className="mr-2 h-4 w-4" />
                    Admin
                  </Button>
                )}
                <Separator className="my-2" />
                <Link href="/dashboard">
                  <Button variant="ghost" className="justify-start w-full">
                    Back to Dashboard
                  </Button>
                </Link>
              </nav>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-3">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsContent value="account" className="mt-0">
              <ProfileEditor />
            </TabsContent>
            
            <TabsContent value="achievements" className="mt-0 space-y-6">
              {/* Near completion milestones card */}
              {nearCompletionMilestones.length > 0 && (
                <Card className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center text-amber-700 dark:text-amber-400">
                      <Bell className="h-5 w-5 mr-2 animate-pulse" />
                      Almost There!
                    </CardTitle>
                    <CardDescription className="text-amber-600 dark:text-amber-500">
                      You're close to unlocking these achievements
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {nearCompletionMilestones.map(milestone => (
                        <div key={milestone.id} className="flex flex-col items-center">
                          <AchievementBadge
                            id={milestone.id}
                            type={milestone.type}
                            title={milestone.title}
                            description={milestone.description}
                            value={milestone.value}
                            unlocked={false}
                            progress={milestone.progress}
                            nearCompletion={milestone.nearCompletion}
                          />
                          <div className="mt-2 text-xs text-center font-medium text-amber-600 dark:text-amber-400">
                            {milestone.progress}% Complete
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              
              {/* Main achievement showcase */}
              <AchievementShowcase collection={collections} />
            </TabsContent>
            
            <TabsContent value="security" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>Security Settings</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Password change functionality will be implemented in a future update.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="settings" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>Preferences</CardTitle>
                  <CardDescription>Customize your BrickTrax experience</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Platform Tour</h3>
                    <div className="space-y-2">
                      <p className="text-sm text-neutral-500">
                        Restart the guided tour to learn about platform features
                      </p>
                      <StartTourButton />
                    </div>
                    
                    <Separator className="my-4" />
                    
                    <h3 className="text-lg font-medium">Display Settings</h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-base">Dark Mode</Label>
                          <p className="text-sm text-neutral-500">Toggle dark mode on or off</p>
                        </div>
                        <Switch id="dark-mode" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {isAdmin && (
              <TabsContent value="admin" className="mt-0">
                <Card>
                  <CardHeader>
                    <CardTitle>Admin Panel</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Link href="/admin">
                      <Button>Go to Admin Dashboard</Button>
                    </Link>
                  </CardContent>
                </Card>
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>
    </div>
  );
}