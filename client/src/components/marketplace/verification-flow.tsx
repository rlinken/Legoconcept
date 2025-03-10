import React, { useState, useEffect, ReactElement, ButtonHTMLAttributes } from "react";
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
  // Add debugging
  console.log("VerificationFlow rendered");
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
    // We no longer automatically call onVerified for verified sellers
    // This prevents unexpected dialog openings
    
    // If user has a verification record, check its status
    // Only show dialogs when user attempts to perform an action that requires verification
    if (verification) {
      // Don't automatically show dialogs - let the click handler handle it
      // Store the status information for later use
      if (verification.status === "rejected") {
        setRejectionReason(verification.rejectionReason || "Your verification did not meet our requirements.");
      }
    }
    // No longer automatically showing verification prompt for non-verified users
  }, [user, verification]);
  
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
  
  // Handle button click in a controlled way
  const handleVerificationButtonClick = () => {
    console.log("handleVerificationButtonClick called");
    
    // If already verified, simply call the callback
    if (user?.isSeller) {
      console.log("User is a seller, calling onVerified");
      if (onVerified) {
        console.log("onVerified callback exists, calling it");
        onVerified();
      }
    } else if (verification?.status === "pending") {
      // If verification is pending, show the pending dialog
      console.log("Verification pending, showing pending dialog");
      setShowPendingDialog(true);
    } else if (verification?.status === "rejected") {
      // If verification was rejected, show the rejection dialog
      console.log("Verification rejected, showing rejected dialog");
      setShowRejectedDialog(true);
    } else {
      // If user needs to start verification, show the prompt
      console.log("Need verification, showing prompt");
      setShowVerificationPrompt(true);
    }
  };
  
  // Instead of cloning the children with event handlers (which can cause type issues),
  // just wrap the children in a span with our click handler (using display:contents to not affect layout)
  const buttonContent = user?.isSeller ? 
    // For verified sellers, keep original children and add our special handler
    <span style={{ display: 'contents' }} onClick={(e) => {
      console.log("Verified seller span clicked");
      // For verified sellers, we allow the click to propagate to the original children
      // but we also trigger onVerified when needed
      if (onVerified) {
        console.log("Calling onVerified from span click handler");
        onVerified();
      }
    }}>
      {children}
    </span>
    : 
    // For non-verified users, intercept the click completely
    <span style={{ display: 'contents', cursor: 'pointer' }} onClick={(e) => {
      console.log("Non-verified user span clicked");
      // Stop the original action from happening
      e.preventDefault();
      e.stopPropagation();
      
      // Show the appropriate dialog
      handleVerificationButtonClick();
    }}>
      {children}
    </span>;

  return (
    <>
      {buttonContent}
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