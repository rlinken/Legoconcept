import React, { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

// Define interfaces for API response data
interface VerificationData {
  verification: {
    id: number;
    userId: number;
    status: string;
    verificationType: string;
    createdAt: string;
    updatedAt: string;
  };
  user: {
    id: number;
    username: string;
    email: string;
  };
}

interface AdminLogData {
  log: {
    id: number;
    adminId: number;
    action: string;
    entityType: string;
    entityId: number | null;
    timestamp: string;
    details: string | null;
  };
  admin: {
    id: number;
    username: string;
  };
}

interface MarketListingData {
  listing: {
    id: number;
    status: string;
    price: number;
    condition: string;
    createdAt: string;
  };
  seller: {
    id: number;
    username: string;
  };
  set: {
    id: number;
    name: string;
    setNumber: string;
    imageUrl: string;
  };
}

const AdminDashboard = () => {
  const { user, isLoading: authLoading } = useAuth();
  const [_, navigate] = useLocation();
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState("overview");

  // Redirect if not admin
  useEffect(() => {
    // Log user and admin status for debugging
    console.log("Admin Dashboard - Current user:", user);
    console.log("Admin Dashboard - isAdmin check:", user?.isAdmin);
    
    if (!authLoading && user && !user.isAdmin) {
      toast({
        title: "Access Denied",
        description: "You don't have permission to access the admin dashboard.",
        variant: "destructive",
      });
      navigate("/");
    }
  }, [user, authLoading, navigate, toast]);

  // Fetch pending seller verifications
  const {
    data: pendingVerifications,
    isLoading: verificationsLoading,
    error: verificationsError,
  } = useQuery<VerificationData[]>({
    queryKey: ["/api/admin/verifications/pending"],
    enabled: !!user?.isAdmin,
  });

  // Fetch recent admin logs
  const {
    data: adminLogs,
    isLoading: logsLoading,
    error: logsError,
  } = useQuery<AdminLogData[]>({
    queryKey: ["/api/admin/logs"],
    enabled: !!user?.isAdmin,
  });

  // Fetch marketplace listings
  const {
    data: listings,
    isLoading: listingsLoading,
    error: listingsError,
  } = useQuery<MarketListingData[]>({
    queryKey: ["/api/admin/marketplace/listings"],
    enabled: !!user?.isAdmin,
  });

  if (authLoading || !user) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user.isAdmin) {
    return null; // Will be redirected by the useEffect
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <Badge variant="outline" className="px-3 py-1">
          Admin: {user.username}
        </Badge>
      </div>

      <Tabs
        defaultValue="overview"
        value={selectedTab}
        onValueChange={setSelectedTab}
        className="space-y-4"
      >
        <TabsList className="grid grid-cols-4 md:w-[600px]">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="verifications">Verifications</TabsTrigger>
          <TabsTrigger value="marketplace">Marketplace</TabsTrigger>
          <TabsTrigger value="activity">Activity Log</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xl">Pending Verifications</CardTitle>
                <CardDescription>
                  Seller accounts awaiting review
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {verificationsLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                  ) : (
                    pendingVerifications?.length || 0
                  )}
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedTab("verifications")}
                >
                  View Pending Verifications
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xl">Active Listings</CardTitle>
                <CardDescription>
                  Marketplace items for sale
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {listingsLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                  ) : (
                    listings?.filter((l: any) => l.listing.status === "active")
                      .length || 0
                  )}
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedTab("marketplace")}
                >
                  Manage Listings
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xl">Recent Activity</CardTitle>
                <CardDescription>
                  Admin actions in the system
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {logsLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                  ) : (
                    adminLogs?.length || 0
                  )}
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedTab("activity")}
                >
                  View Activity Log
                </Button>
              </CardFooter>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 md:grid-cols-4">
              <Button
                variant="outline"
                onClick={() => navigate("/admin/users")}
              >
                Manage Users
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/admin/marketplace")}
              >
                Marketplace Settings
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/admin/verifications")}
              >
                Review Seller Applications
              </Button>
              <Button variant="outline" onClick={() => navigate("/")}>
                Return to Site
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Verifications Tab */}
        <TabsContent value="verifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pending Seller Verifications</CardTitle>
              <CardDescription>
                Review and approve or reject seller applications
              </CardDescription>
            </CardHeader>
            <CardContent>
              {verificationsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : verificationsError ? (
                <div className="text-center py-8 text-red-500">
                  Error loading verifications
                </div>
              ) : pendingVerifications?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No pending verifications
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingVerifications?.map((verification: any) => {
                      // Debug the verification object structure first time it renders
                      console.log("Verification item structure:", verification);
                      
                      // Determine the correct structure based on what's available
                      const verificationData = verification.verification || verification;
                      const userData = verification.user || { username: 'Unknown' };
                      const createdAt = verificationData.createdAt || new Date().toISOString();
                      const verificationType = verificationData.verificationType || 'Standard';
                      
                      return (
                        <TableRow key={verificationData.id}>
                          <TableCell className="font-medium">
                            {userData.username}
                          </TableCell>
                          <TableCell>
                            {formatDistanceToNow(
                              new Date(createdAt),
                              { addSuffix: true }
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge>
                              {verificationType}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                navigate(
                                  `/admin/verifications/${verificationData.id}`
                                )
                              }
                            >
                              Review
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Marketplace Tab */}
        <TabsContent value="marketplace" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Marketplace Listings</CardTitle>
              <CardDescription>
                Manage and moderate marketplace listings
              </CardDescription>
            </CardHeader>
            <CardContent>
              {listingsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : listingsError ? (
                <div className="text-center py-8 text-red-500">
                  Error loading listings
                </div>
              ) : listings?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No listings found
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Set</TableHead>
                      <TableHead>Seller</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {listings?.map((listing: any) => (
                      <TableRow key={listing.listing.id}>
                        <TableCell className="font-medium">
                          {listing.set.name}
                          <div className="text-xs text-muted-foreground">
                            {listing.set.setNumber}
                          </div>
                        </TableCell>
                        <TableCell>{listing.seller.username}</TableCell>
                        <TableCell>
                          ${listing.listing.price.toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              listing.listing.status === "active"
                                ? "default"
                                : listing.listing.status === "pending"
                                ? "outline"
                                : "destructive"
                            }
                          >
                            {listing.listing.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              navigate(
                                `/admin/marketplace/listings/${listing.listing.id}`
                              )
                            }
                          >
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Log Tab */}
        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Admin Activity Log</CardTitle>
              <CardDescription>
                Track all administrative actions in the system
              </CardDescription>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : logsError ? (
                <div className="text-center py-8 text-red-500">
                  Error loading activity logs
                </div>
              ) : adminLogs?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No activity logs found
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Admin</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {adminLogs?.map((logEntry: any) => (
                      <TableRow key={logEntry.log.id}>
                        <TableCell className="font-medium">
                          {logEntry.admin.username}
                        </TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <Badge variant="outline">
                                  {logEntry.log.action}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="max-w-xs break-words">
                                  {logEntry.log.details
                                    ? (() => {
                                        try {
                                          const parsedDetails = JSON.parse(logEntry.log.details);
                                          return JSON.stringify(parsedDetails, null, 2);
                                        } catch (e) {
                                          return logEntry.log.details; // Return unparsed if not valid JSON
                                        }
                                      })()
                                    : "No details"}
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                        <TableCell>
                          {logEntry.log.entityType}{" "}
                          {logEntry.log.entityId
                            ? `#${logEntry.log.entityId}`
                            : ""}
                        </TableCell>
                        <TableCell>
                          {formatDistanceToNow(
                            new Date(logEntry.log.timestamp),
                            { addSuffix: true }
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminDashboard;