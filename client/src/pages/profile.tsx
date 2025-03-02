import { ProfileEditor } from "@/components/profile/profile-editor";
import { AchievementShowcase } from "@/components/profile/achievement-showcase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useApp } from "@/context/AppContext";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { User } from "@shared/schema";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleUserRound, Cog, Key, LogOut, ShieldAlert, UserRound, Trophy } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";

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
                  className="justify-start" 
                  onClick={() => setActiveTab("achievements")}
                >
                  <Trophy className="mr-2 h-4 w-4" />
                  Achievements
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
            
            <TabsContent value="achievements" className="mt-0">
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
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    User preferences settings will be implemented in a future update.
                  </p>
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