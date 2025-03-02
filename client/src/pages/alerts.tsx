import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PriceAlertWithDetails } from "@shared/schema";
import { useApp } from "@/context/AppContext";
import { PriceAlertsList } from "@/components/alerts/price-alerts-list";
import { PriceAlertForm } from "@/components/alerts/price-alert-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bell, Plus, AlertTriangle, Settings, History } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function Alerts() {
  const { userId } = useApp();
  const [openDialog, setOpenDialog] = useState(false);
  
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Price Alerts</h1>
          <p className="text-muted-foreground">
            Get notified when LEGO sets reach your target price
          </p>
        </div>
        
        <Dialog open={openDialog} onOpenChange={setOpenDialog}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Alert
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Create Price Alert</DialogTitle>
              <DialogDescription>
                Set up an alert to notify you when a LEGO set reaches your target price.
              </DialogDescription>
            </DialogHeader>
            <PriceAlertForm 
              userId={userId || 0}
              onSuccess={() => setOpenDialog(false)}
            />
          </DialogContent>
        </Dialog>
      </div>
      
      <Tabs defaultValue="active" className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-6">
          <TabsTrigger value="active" className="flex items-center">
            <Bell className="mr-2 h-4 w-4" /> Active
          </TabsTrigger>
          <TabsTrigger value="triggered" className="flex items-center">
            <AlertTriangle className="mr-2 h-4 w-4" /> Triggered
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center">
            <History className="mr-2 h-4 w-4" /> History
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="active" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active Price Alerts</CardTitle>
              <CardDescription>
                You'll receive notifications when these conditions are met
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PriceAlertsList userId={userId} />
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="triggered" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recently Triggered Alerts</CardTitle>
              <CardDescription>
                Price alerts that have been triggered in the last 30 days
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <AlertTriangle className="mx-auto h-12 w-12 mb-4 opacity-30" />
                <p>This feature is coming soon</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Alert History</CardTitle>
              <CardDescription>
                View your past price alerts and when they were triggered
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <History className="mx-auto h-12 w-12 mb-4 opacity-30" />
                <p>This feature is coming soon</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      <Card className="mb-20 md:mb-4">
        <CardHeader>
          <CardTitle className="flex items-center">
            <Settings className="mr-2 h-5 w-5" />
            Alert Settings
          </CardTitle>
          <CardDescription>
            Configure how you receive price alert notifications
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Settings className="mx-auto h-12 w-12 mb-4 opacity-30" />
            <p>Notification settings coming soon</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}