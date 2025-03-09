import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { SellerVerificationModal } from "./seller-verification-modal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldCheck, AlertCircle, Clock, Check, BadgeAlert } from "lucide-react";

interface User {
  id: number;
  isSeller: boolean;
  sellerOnboardedAt: string | null;
}

interface SellerVerification {
  id: number;
  userId: number;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
  rejectionReason?: string;
}

export function VerificationFlow({
  children,
  onVerified,
}: {
  children: React.ReactNode;
  onVerified?: () => void;
}) {
  const [showVerificationPrompt, setShowVerificationPrompt] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [showPendingDialog, setShowPendingDialog] = useState(false);
  const [showRejectedDialog, setShowRejectedDialog] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  
  // Get user data
  const { data: user } = useQuery<User>({
    queryKey: ["/api/user"],
    retry: false,
  });
  
  // Get verification status (if exists)
  const { data: verification, refetch: refetchVerification } = useQuery<SellerVerification>({
    queryKey: ["/api/verification/status"],
    retry: false,
    enabled: !!user?.id,
  });
  
  useEffect(() => {
    // If user is already a verified seller, no need for verification
    if (user?.isSeller) {
      if (onVerified) onVerified();
      return;
    }
    
    // If user has a verification record, check its status
    if (verification) {
      if (verification.status === "pending") {
        setShowPendingDialog(true);
      } else if (verification.status === "rejected") {
        setRejectionReason(verification.rejectionReason || "Your verification did not meet our requirements.");
        setShowRejectedDialog(true);
      }
    } else if (user?.id) {
      // If user is logged in but not verified and has no pending verification
      setShowVerificationPrompt(true);
    }
  }, [user, verification, onVerified]);
  
  const handleStartVerification = () => {
    setShowVerificationPrompt(false);
    setShowVerificationModal(true);
  };
  
  const handleVerificationSuccess = () => {
    refetchVerification();
    setShowPendingDialog(true);
  };
  
  const handleResubmit = () => {
    setShowRejectedDialog(false);
    setShowVerificationModal(true);
  };
  
  // If user is already a verified seller, render children directly
  if (user?.isSeller) {
    return <>{children}</>;
  }
  
  return (
    <>
      {/* Verification Prompt Dialog */}
      <Dialog open={showVerificationPrompt} onOpenChange={setShowVerificationPrompt}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Become a Verified Seller
            </DialogTitle>
            <DialogDescription>
              Before we list your sets and minifigures, we need to verify you're legit! 
              Please follow these quick steps to get your items listed as soon as possible.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 my-2">
            <div className="flex items-start gap-3 p-3 border rounded-md">
              <div className="bg-primary/10 p-2 rounded-full mt-0.5">
                <ShieldCheck className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-sm">Trusted Marketplace</h4>
                <p className="text-sm text-muted-foreground">
                  Our verification process helps create a safe buying and selling environment for all LEGO enthusiasts.
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-3 border rounded-md">
              <div className="bg-primary/10 p-2 rounded-full mt-0.5">
                <BadgeAlert className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-sm">Verification Process</h4>
                <p className="text-sm text-muted-foreground">
                  You'll need to provide ID verification, proof of address, and photos of your inventory.
                </p>
              </div>
            </div>
          </div>
          
          <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowVerificationPrompt(false)}
            >
              Not Now
            </Button>
            <Button onClick={handleStartVerification}>
              Start Verification
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Verification Form Modal */}
      <SellerVerificationModal 
        isOpen={showVerificationModal}
        onClose={() => setShowVerificationModal(false)}
        onSuccess={handleVerificationSuccess}
      />
      
      {/* Pending Verification Dialog */}
      <Dialog open={showPendingDialog} onOpenChange={setShowPendingDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <Clock className="w-5 h-5" />
              Verification In Progress
            </DialogTitle>
            <DialogDescription>
              Your seller verification is currently being reviewed by our team.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <div className="flex items-center gap-2 text-amber-600 bg-amber-50 p-3 rounded-md">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <p className="text-sm">
                This process typically takes 1-3 business days. You'll receive a notification when your verification is complete.
              </p>
            </div>
            
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Verification Details:</h4>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div className="text-slate-500">Submitted On:</div>
                <div>{verification?.submittedAt ? new Date(verification.submittedAt).toLocaleDateString() : "Loading..."}</div>
                <div className="text-slate-500">Status:</div>
                <div className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Pending Review
                </div>
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowPendingDialog(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Rejected Verification Dialog */}
      <Dialog open={showRejectedDialog} onOpenChange={setShowRejectedDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="w-5 h-5" />
              Verification Rejected
            </DialogTitle>
            <DialogDescription>
              Unfortunately, your seller verification was not approved.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <div className="flex items-center gap-2 text-destructive bg-destructive/10 p-3 rounded-md">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <p className="text-sm">
                {rejectionReason}
              </p>
            </div>
            
            <div className="space-y-2">
              <h4 className="font-medium">What to do next:</h4>
              <ul className="text-sm space-y-1 list-disc list-inside">
                <li>Review the reason for rejection</li>
                <li>Make sure your documents are clear and valid</li>
                <li>Check that all information provided is accurate</li>
                <li>Resubmit your verification with corrected information</li>
              </ul>
            </div>
          </div>
          
          <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowRejectedDialog(false)}
            >
              Close
            </Button>
            <Button onClick={handleResubmit}>
              Resubmit Verification
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}