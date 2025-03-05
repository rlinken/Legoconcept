import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Share } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";

interface ShareCollectionButtonProps {
  userId: number;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg";
}

export function ShareCollectionButton({
  userId,
  variant = "outline",
  size = "default",
}: ShareCollectionButtonProps) {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [existingShare, setExistingShare] = useState(false);

  // Check if user already has an active share
  const checkExistingShare = async () => {
    setIsLoading(true);
    try {
      const response = await apiRequest({
        url: `/api/shares/${userId}`,
        method: "GET",
      });
      
      if (response.active) {
        setShareUrl(response.shareUrl);
        setExpiresAt(new Date(response.expiresAt));
        setExistingShare(true);
      } else {
        setExistingShare(false);
      }
      setDialogOpen(true);
    } catch (error) {
      console.error("Error checking share status:", error);
      toast({
        title: "Error",
        description: "Failed to check if you have an existing share.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Generate a new share
  const generateShare = async () => {
    setIsLoading(true);
    try {
      const response = await apiRequest({
        url: `/api/shares/${userId}`,
        method: "POST",
      });
      
      setShareUrl(response.shareUrl);
      setExpiresAt(new Date(response.expiresAt));
      setExistingShare(true);
      
      toast({
        title: "Success!",
        description: "Your collection has been shared successfully.",
      });
    } catch (error) {
      console.error("Error sharing collection:", error);
      toast({
        title: "Error",
        description: "Failed to share your collection.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Revoke an existing share
  const revokeShare = async () => {
    setIsLoading(true);
    try {
      await apiRequest({
        url: `/api/shares/${userId}`,
        method: "DELETE",
      });
      
      setShareUrl("");
      setExpiresAt(null);
      setExistingShare(false);
      
      toast({
        title: "Share revoked",
        description: "Your collection is no longer shared.",
      });
    } catch (error) {
      console.error("Error revoking share:", error);
      toast({
        title: "Error",
        description: "Failed to revoke your collection share.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Copy share URL to clipboard
  const copyToClipboard = () => {
    navigator.clipboard.writeText(shareUrl);
    toast({
      title: "Copied!",
      description: "Share link copied to clipboard.",
    });
  };

  // Only show the button if the user is viewing their own collection or is admin
  if (user && (user.id === userId || user.isAdmin)) {
    return (
      <>
        <Button
          variant={variant}
          size={size}
          onClick={checkExistingShare}
          disabled={isLoading}
        >
          <Share className="mr-2 h-4 w-4" />
          Share Collection
        </Button>
        
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Share Your Collection</DialogTitle>
              <DialogDescription>
                {existingShare
                  ? "Your collection is currently shared. Anyone with the link can view your collection snapshot."
                  : "Create a shareable link to your collection. The link will expire in 7 days."}
              </DialogDescription>
            </DialogHeader>
            
            {existingShare ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col space-y-2">
                  <Label htmlFor="shareLink">Share link</Label>
                  <div className="flex items-center space-x-2">
                    <Input
                      id="shareLink"
                      value={shareUrl}
                      readOnly
                      className="flex-1"
                    />
                    <Button onClick={copyToClipboard} type="button">
                      Copy
                    </Button>
                  </div>
                </div>
                
                {expiresAt && (
                  <p className="text-sm text-muted-foreground">
                    Expires on {format(expiresAt, "PPP 'at' p")}
                  </p>
                )}
                
                <DialogFooter className="sm:justify-start">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={revokeShare}
                    disabled={isLoading}
                  >
                    Revoke Share
                  </Button>
                </DialogFooter>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <p>
                  Create a one-click snapshot of your collection that you can share with
                  anyone. They'll be able to see your collection details without
                  needing to create an account.
                </p>
                
                <DialogFooter className="sm:justify-start">
                  <Button
                    type="button"
                    onClick={generateShare}
                    disabled={isLoading}
                  >
                    Generate Share Link
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </>
    );
  }
  
  return null;
}