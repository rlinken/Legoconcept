import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { Loader2, CheckCircle, XCircle, User, Home, Package2, ShieldCheck, AlertTriangle } from "lucide-react";

interface SellerVerification {
  id: number;
  userId: number;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: number | null;
  identityVerified: boolean;
  addressVerified: boolean;
  inventoryVerified: boolean;
  rejectionReason: string | null;
  
  // Personal information
  fullName: string;
  dateOfBirth: string;
  documentType: string;
  documentId: string;
  documentExpiry: string | null;
  
  // Address information
  address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    phone?: string;
  };
  
  // Document URLs
  identityDocumentUrl: string;
  addressDocumentUrl: string;
  inventoryPhotoUrl: string;
  
  // Additional data
  notes: string | null;
  
  // User data
  user?: {
    id: number;
    username: string;
    email: string;
  };
}

export function VerificationReview() {
  const queryClient = useQueryClient();
  const [selectedVerification, setSelectedVerification] = useState<SellerVerification | null>(null);
  const [reviewMode, setReviewMode] = useState<"view" | "approve" | "reject">("view");
  const [rejectionReason, setRejectionReason] = useState("");
  
  // Fetch pending verifications
  const { data: verifications, isLoading, isError } = useQuery<SellerVerification[]>({
    queryKey: ["/api/admin/verifications/pending"],
    queryFn: async () => {
      const response = await apiRequest({ 
        url: "/api/admin/verifications/pending", 
        method: "GET"
      });
      return response;
    },
  });
  
  // Approve verification mutation
  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest({
        url: `/api/admin/verifications/${id}/approve`,
        method: "POST"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/verifications/pending"] });
      setSelectedVerification(null);
      toast({
        title: "Verification approved",
        description: "The seller verification has been approved successfully.",
      });
    },
    onError: (error) => {
      console.error("Error approving verification:", error);
      toast({
        title: "Error",
        description: "There was an error approving the verification.",
        variant: "destructive",
      });
    },
  });
  
  // Reject verification mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      return await apiRequest({
        url: `/api/admin/verifications/${id}/reject`,
        method: "POST",
        data: { reason }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/verifications/pending"] });
      setSelectedVerification(null);
      setRejectionReason("");
      toast({
        title: "Verification rejected",
        description: "The seller verification has been rejected.",
      });
    },
    onError: (error) => {
      console.error("Error rejecting verification:", error);
      toast({
        title: "Error",
        description: "There was an error rejecting the verification.",
        variant: "destructive",
      });
    },
  });
  
  const handleViewVerification = (verification: SellerVerification) => {
    setSelectedVerification(verification);
    setReviewMode("view");
  };
  
  const handleApprove = () => {
    if (!selectedVerification) return;
    approveMutation.mutate(selectedVerification.id);
  };
  
  const handleReject = () => {
    if (!selectedVerification || !rejectionReason.trim()) return;
    rejectMutation.mutate({
      id: selectedVerification.id,
      reason: rejectionReason,
    });
  };
  
  // Format document type for display
  const formatDocumentType = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };
  
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (isError) {
    return (
      <div className="text-center p-4">
        <AlertTriangle className="w-8 h-8 mx-auto text-destructive mb-2" />
        <h3 className="text-lg font-medium">Error loading verifications</h3>
        <p className="text-muted-foreground">There was a problem loading the seller verifications.</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Seller Verifications</h2>
          <p className="text-muted-foreground">
            Review and approve seller verification requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={verifications?.length ? "default" : "outline"}>
            {verifications?.length || 0} Pending
          </Badge>
        </div>
      </div>
      
      {verifications?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center p-6">
            <ShieldCheck className="w-12 h-12 text-muted-foreground mb-4" />
            <p className="text-center text-muted-foreground">
              No pending seller verifications to review.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Pending Verifications</CardTitle>
            <CardDescription>
              Review and approve seller verification requests from users.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Full Name</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {verifications?.map((verification) => (
                  <TableRow key={verification.id}>
                    <TableCell className="font-medium">
                      {verification.user?.username || `User #${verification.userId}`}
                    </TableCell>
                    <TableCell>{verification.fullName}</TableCell>
                    <TableCell>
                      {format(new Date(verification.submittedAt), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">Pending</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        onClick={() => handleViewVerification(verification)}
                      >
                        Review
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      
      {/* Verification Review Dialog */}
      {selectedVerification && (
        <Dialog open={!!selectedVerification} onOpenChange={(open) => !open && setSelectedVerification(null)}>
          <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle>
                {reviewMode === "view" && "Review Seller Verification"}
                {reviewMode === "approve" && "Approve Verification"}
                {reviewMode === "reject" && "Reject Verification"}
              </DialogTitle>
              <DialogDescription>
                {reviewMode === "view" && "Review the seller verification details before approving or rejecting."}
                {reviewMode === "approve" && "Confirm that you want to approve this seller verification."}
                {reviewMode === "reject" && "Provide a reason for rejecting this seller verification."}
              </DialogDescription>
            </DialogHeader>
            
            {reviewMode === "view" && (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <Badge variant="outline" className="text-sm">
                    ID: {selectedVerification.id}
                  </Badge>
                  <Badge variant="secondary" className="text-sm">
                    Submitted {format(new Date(selectedVerification.submittedAt), "MMM d, yyyy")}
                  </Badge>
                </div>
                
                <div className="flex-1 overflow-hidden">
                  <Tabs defaultValue="identity" className="w-full h-full">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="identity" className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        Identity
                      </TabsTrigger>
                      <TabsTrigger value="address" className="flex items-center gap-2">
                        <Home className="w-4 h-4" />
                        Address
                      </TabsTrigger>
                      <TabsTrigger value="inventory" className="flex items-center gap-2">
                        <Package2 className="w-4 h-4" />
                        Inventory
                      </TabsTrigger>
                    </TabsList>
                    
                    <div className="border rounded-md mt-2 overflow-auto max-h-[calc(90vh-250px)]">
                      {/* Identity Tab */}
                      <TabsContent value="identity" className="p-4 space-y-6 m-0">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-slate-500">Full Name</p>
                            <p className="font-medium">{selectedVerification.fullName}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-slate-500">Date of Birth</p>
                            <p>{format(new Date(selectedVerification.dateOfBirth), "MMMM d, yyyy")}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-slate-500">Document Type</p>
                            <p>{formatDocumentType(selectedVerification.documentType)}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-slate-500">Document ID</p>
                            <p>{selectedVerification.documentId}</p>
                          </div>
                          {selectedVerification.documentExpiry && (
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-slate-500">Document Expiry</p>
                              <p>{format(new Date(selectedVerification.documentExpiry), "MMMM d, yyyy")}</p>
                            </div>
                          )}
                        </div>
                        
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-slate-500">ID Document</p>
                          <div className="border rounded-md p-4 bg-slate-50">
                            <div className="flex flex-col items-center">
                              <p className="text-sm text-center mb-2">
                                View ID document to verify identity
                              </p>
                              <a 
                                href={selectedVerification.identityDocumentUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-primary underline text-sm"
                              >
                                View Document
                              </a>
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-slate-500">User Information</p>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-slate-500">Username</p>
                              <p>{selectedVerification.user?.username || `User #${selectedVerification.userId}`}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-slate-500">Email</p>
                              <p>{selectedVerification.user?.email || "N/A"}</p>
                            </div>
                          </div>
                        </div>
                      </TabsContent>
                      
                      {/* Address Tab */}
                      <TabsContent value="address" className="p-4 space-y-6 m-0">
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-slate-500">Address</p>
                          <div className="p-4 border rounded-md">
                            <p className="font-medium">{selectedVerification.fullName}</p>
                            <p>{selectedVerification.address.line1}</p>
                            {selectedVerification.address.line2 && <p>{selectedVerification.address.line2}</p>}
                            <p>
                              {selectedVerification.address.city}, {selectedVerification.address.state} {selectedVerification.address.postalCode}
                            </p>
                            <p>{selectedVerification.address.country}</p>
                            {selectedVerification.address.phone && <p>Phone: {selectedVerification.address.phone}</p>}
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-slate-500">Address Document</p>
                          <div className="border rounded-md p-4 bg-slate-50">
                            <div className="flex flex-col items-center">
                              <p className="text-sm text-center mb-2">
                                View address document to verify residence
                              </p>
                              <a 
                                href={selectedVerification.addressDocumentUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-primary underline text-sm"
                              >
                                View Document
                              </a>
                            </div>
                          </div>
                        </div>
                      </TabsContent>
                      
                      {/* Inventory Tab */}
                      <TabsContent value="inventory" className="p-4 space-y-6 m-0">
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-slate-500">Inventory Photo</p>
                          <div className="border rounded-md p-4 bg-slate-50">
                            <div className="flex flex-col items-center">
                              <p className="text-sm text-center mb-2">
                                View inventory photo to verify the user has legitimate LEGO items to sell
                              </p>
                              <a 
                                href={selectedVerification.inventoryPhotoUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-primary underline text-sm"
                              >
                                View Inventory Photo
                              </a>
                            </div>
                          </div>
                        </div>
                        
                        {selectedVerification.notes && (
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-slate-500">Additional Notes</p>
                            <div className="p-4 border rounded-md">
                              <p className="text-sm whitespace-pre-line">{selectedVerification.notes}</p>
                            </div>
                          </div>
                        )}
                      </TabsContent>
                    </div>
                  </Tabs>
                </div>
                
                <DialogFooter className="flex flex-row gap-2">
                  <DialogClose asChild>
                    <Button variant="outline" className="w-full sm:w-auto">Cancel</Button>
                  </DialogClose>
                  <Button 
                    variant="destructive" 
                    className="w-full sm:w-auto"
                    onClick={() => setReviewMode("reject")}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Reject
                  </Button>
                  <Button 
                    variant="default" 
                    className="w-full sm:w-auto"
                    onClick={() => setReviewMode("approve")}
                  >
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Approve
                  </Button>
                </DialogFooter>
              </>
            )}
            
            {reviewMode === "approve" && (
              <>
                <div className="py-4">
                  <div className="mb-4 bg-green-50 p-4 rounded-md flex items-start gap-3">
                    <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-green-700">Approve Seller Verification</p>
                      <p className="text-sm text-green-600">
                        You are about to approve this seller verification for {selectedVerification.fullName}.
                        This will allow them to list items for sale in the marketplace.
                      </p>
                    </div>
                  </div>
                  
                  <p className="text-sm text-slate-500 mb-2">Approval Checklist:</p>
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2">
                      <Input type="checkbox" className="w-4 h-4" id="id-verified" />
                      <label htmlFor="id-verified" className="text-sm">
                        Identity documents appear valid and match the user's information
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input type="checkbox" className="w-4 h-4" id="address-verified" />
                      <label htmlFor="address-verified" className="text-sm">
                        Address documents appear valid and match the user's information
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input type="checkbox" className="w-4 h-4" id="inventory-verified" />
                      <label htmlFor="inventory-verified" className="text-sm">
                        Inventory photo shows legitimate LEGO items for sale
                      </label>
                    </div>
                  </div>
                  
                  <div className="text-sm text-slate-500">
                    <p className="mb-2">By approving this verification, you confirm that:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>All submitted documents appear legitimate</li>
                      <li>The user's identity has been properly verified</li>
                      <li>The user's inventory appears to be authentic LEGO products</li>
                    </ul>
                  </div>
                </div>
                
                <DialogFooter className="flex flex-row gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setReviewMode("view")}
                  >
                    Back
                  </Button>
                  <Button 
                    type="button"
                    onClick={handleApprove}
                    disabled={approveMutation.isPending}
                  >
                    {approveMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Approving...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Confirm Approval
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </>
            )}
            
            {reviewMode === "reject" && (
              <>
                <div className="py-4">
                  <div className="mb-4 bg-red-50 p-4 rounded-md flex items-start gap-3">
                    <XCircle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-red-700">Reject Seller Verification</p>
                      <p className="text-sm text-red-600">
                        You are about to reject this seller verification for {selectedVerification.fullName}.
                        Please provide a clear reason for rejection.
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <label htmlFor="rejection-reason" className="text-sm font-medium">
                      Rejection Reason
                    </label>
                    <Textarea
                      id="rejection-reason"
                      placeholder="Please provide a detailed reason for rejection..."
                      className="min-h-[100px]"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                    />
                    <p className="text-xs text-slate-500">
                      This reason will be shared with the user so they can address the issues and resubmit.
                    </p>
                  </div>
                  
                  <div className="mt-4 text-sm text-slate-500">
                    <p className="mb-2">Common reasons for rejection:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>Documents are illegible or incomplete</li>
                      <li>Information provided doesn't match documents</li>
                      <li>Inventory photo doesn't clearly show LEGO items</li>
                      <li>Documents appear altered or fraudulent</li>
                    </ul>
                  </div>
                </div>
                
                <DialogFooter className="flex flex-row gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setReviewMode("view")}
                  >
                    Back
                  </Button>
                  <Button 
                    type="button"
                    variant="destructive"
                    onClick={handleReject}
                    disabled={rejectMutation.isPending || !rejectionReason.trim()}
                  >
                    {rejectMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Rejecting...
                      </>
                    ) : (
                      <>
                        <XCircle className="mr-2 h-4 w-4" />
                        Confirm Rejection
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}