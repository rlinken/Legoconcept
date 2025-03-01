import { useState, useEffect } from "react";
import { Bell, Check, ExternalLink, RefreshCw, Settings, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

// Mock data - this would typically come from an API
interface ApiIntegration {
  id: string;
  name: string;
  description: string;
  status: "connected" | "disconnected" | "error";
  lastUpdated: string;
  enabled: boolean;
}

export default function AdminPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("integrations");
  const [integrations, setIntegrations] = useState<ApiIntegration[]>([
    {
      id: "rebrickable",
      name: "Rebrickable",
      description: "Set data, piece counts, themes, and part information",
      status: "connected",
      lastUpdated: new Date().toISOString(),
      enabled: true,
    },
    {
      id: "bricklink",
      name: "BrickLink",
      description: "Current market values and historical price trends",
      status: "connected",
      lastUpdated: new Date().toISOString(),
      enabled: true,
    },
    {
      id: "ebay",
      name: "eBay",
      description: "Secondary market price data and recent sales information",
      status: "connected",
      lastUpdated: new Date().toISOString(),
      enabled: true,
    },
    {
      id: "brickset",
      name: "Brickset",
      description: "Additional set details and retirement status tracking",
      status: "connected",
      lastUpdated: new Date().toISOString(),
      enabled: true,
    }
  ]);

  const testConnection = async (integrationId: string) => {
    try {
      await apiRequest("GET", `/api/integrations/${integrationId}/test`);
      
      setIntegrations(prev => prev.map(integration => 
        integration.id === integrationId 
          ? { 
              ...integration, 
              status: "connected", 
              lastUpdated: new Date().toISOString() 
            } 
          : integration
      ));
      
      toast({
        title: "Connection test successful",
        description: `Successfully connected to ${integrationId} API`,
        variant: "default",
      });
    } catch (error) {
      setIntegrations(prev => prev.map(integration => 
        integration.id === integrationId 
          ? { 
              ...integration, 
              status: "error", 
              lastUpdated: new Date().toISOString() 
            } 
          : integration
      ));
      
      toast({
        title: "Connection test failed",
        description: `Failed to connect to ${integrationId} API`,
        variant: "destructive",
      });
    }
  };

  const toggleIntegration = (integrationId: string) => {
    setIntegrations(prev => prev.map(integration => 
      integration.id === integrationId 
        ? { ...integration, enabled: !integration.enabled } 
        : integration
    ));

    // In a real app, this would make an API call to update the enabled status
    toast({
      title: "Integration updated",
      description: `${integrationId} API integration has been updated`,
    });
  };

  return (
    <div className="container mx-auto py-8 max-w-7xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-neutral-500">Manage system-wide settings and integrations</p>
        </div>
        <Badge variant="outline" className="px-3 py-1 border-red-500 text-red-500">
          <Shield className="h-4 w-4 mr-1" />
          Admin Only
        </Badge>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-8">
          <TabsTrigger value="integrations">API Integrations</TabsTrigger>
          <TabsTrigger value="settings">Site Settings</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>
        
        <TabsContent value="integrations" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {integrations.map((integration) => (
              <Card key={integration.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-xl flex items-center">
                        {integration.name}
                        {integration.status === "connected" && (
                          <Badge className="ml-3 bg-green-100 text-green-800 border-green-300">
                            <Check className="h-3 w-3 mr-1" />
                            Connected
                          </Badge>
                        )}
                        {integration.status === "error" && (
                          <Badge variant="destructive" className="ml-3">
                            Error
                          </Badge>
                        )}
                      </CardTitle>
                      <CardDescription className="mt-1">{integration.description}</CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Label htmlFor={`enable-${integration.id}`}>Enabled</Label>
                      <Switch 
                        id={`enable-${integration.id}`}
                        checked={integration.enabled}
                        onCheckedChange={() => toggleIntegration(integration.id)}
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor={`${integration.id}-api-key`}>API Key</Label>
                      <div className="flex mt-1">
                        <Input 
                          id={`${integration.id}-api-key`}
                          type="password" 
                          value="••••••••••••••••••••••••••••••"
                          disabled
                          className="rounded-r-none"
                        />
                        <Button variant="outline" className="rounded-l-none border-l-0">
                          Update
                        </Button>
                      </div>
                    </div>
                    <div className="text-sm text-neutral-500">
                      Last updated: {new Date(integration.lastUpdated).toLocaleString()}
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="flex justify-between">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => testConnection(integration.id)}
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Test Connection
                  </Button>
                  <Button variant="ghost" size="sm">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Visit Service
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </TabsContent>
        
        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Site Settings</CardTitle>
              <CardDescription>Configure global platform settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="text-lg font-medium">General Settings</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="site-name">Site Name</Label>
                    <Input id="site-name" defaultValue="LEGO Investment Platform" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="support-email">Support Email</Label>
                    <Input id="support-email" type="email" defaultValue="support@legoinvest.com" />
                  </div>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Price Update Settings</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="update-frequency">Price Update Frequency</Label>
                    <select 
                      id="update-frequency" 
                      className="w-full rounded-md border border-input bg-background px-3 py-2"
                      defaultValue="daily"
                    >
                      <option value="hourly">Hourly</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  </div>
                  <div className="flex items-center space-x-2 h-full pt-8">
                    <Switch id="historical-data" defaultChecked />
                    <Label htmlFor="historical-data">Store Historical Price Data</Label>
                  </div>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-4">
                <h3 className="text-lg font-medium">User Settings</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-base">Allow New Registrations</Label>
                      <p className="text-sm text-neutral-500">Enable or disable new user sign-ups</p>
                    </div>
                    <Switch id="registrations" defaultChecked />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-base">Email Notifications</Label>
                      <p className="text-sm text-neutral-500">Send email notifications for price alerts</p>
                    </div>
                    <Switch id="email-notifications" defaultChecked />
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button>Save Settings</Button>
            </CardFooter>
          </Card>
        </TabsContent>
        
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>System Notifications</CardTitle>
              <CardDescription>Manage and configure system-wide notifications</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Alert Templates</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="price-increase-template">Price Increase Template</Label>
                      <textarea 
                        id="price-increase-template" 
                        className="w-full min-h-[100px] rounded-md border border-input bg-background p-3"
                        defaultValue="Good news! The price of {set_name} has increased to ${new_price}, which is above your target of ${target_price}."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="price-decrease-template">Price Decrease Template</Label>
                      <textarea 
                        id="price-decrease-template" 
                        className="w-full min-h-[100px] rounded-md border border-input bg-background p-3"
                        defaultValue="Alert! The price of {set_name} has decreased to ${new_price}, which is below your target of ${target_price}."
                      />
                    </div>
                  </div>
                </div>
                
                <Separator />
                
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Notification Delivery</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-base">In-App Notifications</Label>
                        <p className="text-sm text-neutral-500">Show notifications within the application</p>
                      </div>
                      <Switch id="in-app" defaultChecked />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-base">Email Notifications</Label>
                        <p className="text-sm text-neutral-500">Send email notifications to users</p>
                      </div>
                      <Switch id="emails" defaultChecked />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-base">SMS Notifications</Label>
                        <p className="text-sm text-neutral-500">Send SMS notifications (additional charges apply)</p>
                      </div>
                      <Switch id="sms" />
                    </div>
                  </div>
                </div>
                
                <div className="bg-amber-50 border border-amber-200 rounded-md p-4">
                  <div className="flex items-start">
                    <Bell className="h-5 w-5 text-amber-500 mt-0.5 mr-3 flex-shrink-0" />
                    <div>
                      <h4 className="text-sm font-medium text-amber-800">Configuration Required</h4>
                      <p className="text-sm text-amber-700 mt-1">
                        To enable SMS notifications, you need to configure an SMS provider in the integrations section.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button>Save Notification Settings</Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}