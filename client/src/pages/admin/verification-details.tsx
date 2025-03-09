import React, { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, CheckCircle, XCircle, ArrowLeft } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow, format } from "date-fns";
import { apiRequest, getStoredAuthData } from "@/lib/queryClient";

// Define interface for API response data
interface VerificationDetailsData {
  verification: {
    id: number;
    userId: number;
    status: string;
    submittedAt: string;
    reviewedAt: string | null;
    reviewedBy: number | null;
    identityVerified: boolean;
    addressVerified: boolean;
    inventoryVerified: boolean;
    rejectionReason: string | null;
    fullName: string | null;
    dateOfBirth: string | null;
    documentType: string | null;
    documentId: string | null;
    documentExpiry: string | null;
    address: {
      zip: string;
      city: string;
      state: string;
      street: string;
      country: string;
    } | null;
    identityDocumentUrl: string | null;
    addressDocumentUrl: string | null;
    inventoryPhotoUrl: string | null;
    notes: string | null;
    adminNotes: string | null;
    verificationData: any | null;
    createdAt: string;
    updatedAt: string;
  };
  user: {
    id: number;
    username: string;
    email: string;
    name: string | null;
    password?: string; // This will be present but we don't need to use it
    createdAt: string;
  };
}

const VerificationDetailsPage = () => {
  const [, params] = useRoute("/admin/verifications/:id");
  const verificationId = params?.id;
  const [_, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  // Fetch verification details
  const {
    data: verification,
    isLoading,
    error,
  } = useQuery<VerificationDetailsData>({
    queryKey: [`/api/admin/verifications/${verificationId}`],
    enabled: !!verificationId && !!user?.isAdmin,
    queryFn: async ({ queryKey }) => {
      const url = queryKey[0] as string;
      console.log(`Making admin query to ${url} with fallback auth`);
      
      const { token } = getStoredAuthData();
      const headers: Record<string, string> = {
        "Accept": "application/json"
      };
      
      // Always use token auth for admin endpoints
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      
      const res = await fetch(url, {
        method: 'GET',
        headers,
        credentials: "include"
      });
      
      if (!res.ok) {
        throw new Error(`Admin API request failed: ${res.status}`);
      }
      
      return res.json();
    }
  });

  // Approve verification mutation
  const approveMutation = useMutation({
    mutationFn: () => {
      console.log("Approving verification with ID:", verificationId);
      // Use fallback auth for admin API calls
      return apiRequest(
        "POST", 
        `/api/admin/verifications/${verificationId}/approve`, 
        { notes: adminNotes },
        { useFallbackAuth: true }
      );
    },
    onSuccess: () => {
      toast({
        title: "Verification Approved",
        description: "The seller verification has been approved successfully.",
      });
      queryClient.invalidateQueries({
        queryKey: [`/api/admin/verifications/${verificationId}`],
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/admin/verifications/pending"],
      });
      navigate("/admin/dashboard");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to approve verification. Please try again.",
        variant: "destructive",
      });
      console.error("Error approving verification:", error);
    },
  });

  // Reject verification mutation
  const rejectMutation = useMutation({
    mutationFn: () => {
      console.log("Rejecting verification with ID:", verificationId);
      // Use fallback auth for admin API calls
      return apiRequest(
        "POST", 
        `/api/admin/verifications/${verificationId}/reject`, 
        { rejectionReason, notes: adminNotes },
        { useFallbackAuth: true }
      );
    },
    onSuccess: () => {
      toast({
        title: "Verification Rejected",
        description: "The seller verification has been rejected.",
      });
      setIsRejectDialogOpen(false);
      queryClient.invalidateQueries({
        queryKey: [`/api/admin/verifications/${verificationId}`],
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/admin/verifications/pending"],
      });
      navigate("/admin/dashboard");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to reject verification. Please try again.",
        variant: "destructive",
      });
      console.error("Error rejecting verification:", error);
    },
  });

  // Redirect if not admin
  if ((!authLoading && user && !user.isAdmin) || (!authLoading && !user)) {
    navigate("/");
    return null;
  }

  if (isLoading || authLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Failed to load verification details. Please try again.</p>
          </CardContent>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/admin/dashboard")}>
              Return to Dashboard
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (!verification) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Verification not found. It may have been deleted or processed.</p>
          </CardContent>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/admin/dashboard")}>
              Return to Dashboard
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const { verification: verificationData, user: userData } = verification;

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center">
        <Button
          variant="ghost"
          className="mr-2"
          onClick={() => navigate("/admin/dashboard")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">
          Seller Verification Details
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* User Information */}
        <Card>
          <CardHeader>
            <CardTitle>User Information</CardTitle>
            <CardDescription>
              Details about the user requesting verification
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Username</h3>
              <p className="text-lg font-medium">{userData.username}</p>
            </div>
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Email</h3>
              <p>{userData.email}</p>
            </div>
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Name</h3>
              <p>{userData.name || "Not provided"}</p>
            </div>
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Member Since</h3>
              <p>
                {(() => {
                  try {
                    return format(new Date(userData.createdAt), "PPP");
                  } catch (e) {
                    return "Unknown";
                  }
                })()}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Verification Details */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle>Verification Request</CardTitle>
                <CardDescription>
                  Submitted {verificationData.submittedAt ? formatDistanceToNow(new Date(verificationData.submittedAt), { addSuffix: true }) : "recently"}
                </CardDescription>
              </div>
              <Badge>{verificationData.status.toUpperCase()}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Full Name</h3>
              <p>{verificationData.fullName || "Not provided"}</p>
            </div>
            
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Date of Birth</h3>
              <p>
                {verificationData.dateOfBirth && verificationData.dateOfBirth !== "null" 
                  ? (() => {
                      try {
                        return format(new Date(verificationData.dateOfBirth), "PPP");
                      } catch (e) {
                        return "Invalid date format";
                      }
                    })()
                  : "Not provided"}
              </p>
            </div>
            
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Document Info</h3>
              <p>{verificationData.documentType || "None"} {verificationData.documentId || ""}</p>
              {verificationData.documentExpiry && verificationData.documentExpiry !== "null" && (
                <p className="text-sm text-muted-foreground">
                  Expires: {(() => {
                    try {
                      return format(new Date(verificationData.documentExpiry), "PPP");
                    } catch (e) {
                      return "Invalid date format";
                    }
                  })()}
                </p>
              )}
            </div>

            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Address</h3>
              {verificationData.address ? (
                <div className="text-sm">
                  <p>{verificationData.address.street}</p>
                  <p>{verificationData.address.city}, {verificationData.address.state} {verificationData.address.zip}</p>
                  <p>{verificationData.address.country}</p>
                </div>
              ) : (
                <p>No address provided</p>
              )}
            </div>
            
            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Verification Status</h3>
              <div className="flex gap-4 mt-1">
                <div className="flex items-center gap-1">
                  <Badge variant={verificationData.identityVerified ? "default" : "outline"}>
                    Identity
                  </Badge>
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant={verificationData.addressVerified ? "default" : "outline"}>
                    Address
                  </Badge>
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant={verificationData.inventoryVerified ? "default" : "outline"}>
                    Inventory
                  </Badge>
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Documents</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1">
                {verificationData.identityDocumentUrl && (
                  <Button variant="outline" size="sm" onClick={() => window.open(verificationData.identityDocumentUrl!, "_blank")}>
                    View ID Document
                  </Button>
                )}
                {verificationData.addressDocumentUrl && (
                  <Button variant="outline" size="sm" onClick={() => window.open(verificationData.addressDocumentUrl!, "_blank")}>
                    View Address Document
                  </Button>
                )}
                {verificationData.inventoryPhotoUrl && (
                  <Button variant="outline" size="sm" onClick={() => window.open(verificationData.inventoryPhotoUrl!, "_blank")}>
                    View Inventory Photo
                  </Button>
                )}
              </div>
            </div>

            <div>
              <h3 className="font-medium text-sm text-muted-foreground">Notes</h3>
              <p className="bg-muted p-3 rounded text-sm mt-1">
                {verificationData.notes || "No notes provided"}
              </p>
            </div>

            <Separator />

            <div>
              <h3 className="font-medium text-sm text-muted-foreground mb-2">Admin Notes</h3>
              <Textarea
                placeholder="Add notes about this verification (only visible to admins)"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                rows={3}
              />
            </div>
          </CardContent>
          <CardFooter className="flex justify-between gap-2">
            <Button
              variant="outline"
              onClick={() => setIsRejectDialogOpen(true)}
              disabled={
                verificationData.status !== "pending" ||
                approveMutation.isPending ||
                rejectMutation.isPending
              }
            >
              <XCircle className="mr-2 h-4 w-4" />
              Reject
            </Button>
            
            <Button
              onClick={() => approveMutation.mutate()}
              disabled={
                verificationData.status !== "pending" ||
                approveMutation.isPending ||
                rejectMutation.isPending
              }
            >
              {approveMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle className="mr-2 h-4 w-4" />
              )}
              Approve
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Rejection Dialog */}
      <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Seller Verification</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejection. This will be sent to the user.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="rejectionReason">Rejection Reason</Label>
              <Textarea
                id="rejectionReason"
                placeholder="Please explain why this verification is being rejected..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={4}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsRejectDialogOpen(false)}
              disabled={rejectMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => rejectMutation.mutate()}
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
            >
              {rejectMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                "Reject Verification"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VerificationDetailsPage;