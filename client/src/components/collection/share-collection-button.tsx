import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Share2, 
  Link as LinkIcon, 
  Copy, 
  Share, 
  Clock, 
  CheckCircle2, 
  XCircle 
} from "lucide-react";
import { format } from "date-fns";

interface ShareResponse {
  active: boolean;
  shareUrl: string;
  expiresAt: string;
  token: string;
}

interface SuccessResponse {
  success: boolean;
}

interface ShareCollectionButtonProps {
  userId: number;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg";
}

export function ShareCollectionButton({
  userId,
  variant = "default",
  size = "default",
}: ShareCollectionButtonProps) {
  const { toast } = useToast();
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [activeShare, setActiveShare] = useState<ShareResponse | null>(null);

  // Query to check if there's an active share
  const checkShare = useMutation<ShareResponse>({
    mutationFn: async () => {
      const response = await apiRequest<ShareResponse>({
        url: `/api/shares/active/${userId}`,
        method: "GET",
      });
      return response;
    },
    onSuccess: (data) => {
      if (data.active) {
        setActiveShare(data);
      } else {
        setActiveShare(null);
      }
    },
    onError: () => {
      setActiveShare(null);
    },
  });

  // Mutation to generate a new share
  const generateShare = useMutation<ShareResponse>({
    mutationFn: async () => {
      const response = await apiRequest<ShareResponse>({
        url: "/api/shares/generate",
        method: "POST",
        data: { userId },
      });
      return response;
    },
    onSuccess: (data) => {
      setActiveShare(data);
      toast({
        title: "Collection shared successfully!",
        description: "Your collection is now available to share with others.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to share collection",
        description: "There was an error sharing your collection. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Mutation to revoke an existing share
  const revokeShare = useMutation<SuccessResponse>({
    mutationFn: async () => {
      const response = await apiRequest<SuccessResponse>({
        url: "/api/shares/revoke",
        method: "POST",
        data: { userId },
      });
      return response;
    },
    onSuccess: () => {
      setActiveShare(null);
      toast({
        title: "Collection share revoked",
        description: "Your collection is no longer publicly accessible.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to revoke share",
        description: "There was an error revoking your share. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleOpenShareDialog = () => {
    checkShare.mutate();
    setShareDialogOpen(true);
  };

  const handleCopyLink = () => {
    if (activeShare?.shareUrl) {
      navigator.clipboard.writeText(activeShare.shareUrl);
      toast({
        title: "Link copied!",
        description: "Share link copied to clipboard",
      });
    }
  };

  return (
    <>
      <Button
        onClick={handleOpenShareDialog}
        variant={variant}
        size={size}
        className="flex items-center gap-2"
      >
        <Share2 className="h-4 w-4" />
        Share Collection
      </Button>

      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share Collection</DialogTitle>
            <DialogDescription>
              Create a public link to share your LEGO collection with friends, family, or the collecting community.
            </DialogDescription>
          </DialogHeader>

          {checkShare.isPending ? (
            <div className="py-6 flex justify-center items-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : activeShare ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>
                  Expires on {format(new Date(activeShare.expiresAt), "PPP")}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="share-link">Share Link</Label>
                <div className="flex gap-2">
                  <Input
                    id="share-link"
                    value={activeShare.shareUrl}
                    readOnly
                    className="flex-1"
                  />
                  <Button 
                    variant="outline" 
                    size="icon" 
                    onClick={handleCopyLink}
                    title="Copy link"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button 
                  variant="default" 
                  className="flex-1" 
                  onClick={handleCopyLink}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Link
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      <Share className="h-4 w-4 mr-2" />
                      Share
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem 
                      onClick={() => {
                        if (activeShare?.shareUrl) {
                          window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(activeShare.shareUrl)}&text=${encodeURIComponent("Check out my LEGO collection!")}`, '_blank');
                        }
                      }}
                    >
                      Share on Twitter
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        if (activeShare?.shareUrl) {
                          window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(activeShare.shareUrl)}`, '_blank');
                        }
                      }}
                    >
                      Share on Facebook
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        if (activeShare?.shareUrl) {
                          window.open(`mailto:?subject=${encodeURIComponent("Check out my LEGO collection!")}&body=${encodeURIComponent(`I wanted to share my LEGO collection with you: ${activeShare.shareUrl}`)}`, '_blank');
                        }
                      }}
                    >
                      Share via Email
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-2">
                <XCircle className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">No active share link</span>
              </div>
              <p className="text-sm">
                Create a public link to share your collection. The link will be valid for 30 days.
              </p>
            </div>
          )}

          <DialogFooter className="sm:justify-between">
            {activeShare ? (
              <Button
                variant="destructive"
                onClick={() => revokeShare.mutate()}
                disabled={revokeShare.isPending}
              >
                {revokeShare.isPending ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-background"></div>
                ) : (
                  "Revoke Share"
                )}
              </Button>
            ) : (
              <div></div>
            )}
            
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => setShareDialogOpen(false)}
              >
                Close
              </Button>
              
              {!activeShare && (
                <Button
                  variant="default"
                  onClick={() => generateShare.mutate()}
                  disabled={generateShare.isPending}
                >
                  {generateShare.isPending ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-background mr-2"></div>
                  ) : (
                    <LinkIcon className="h-4 w-4 mr-2" />
                  )}
                  Generate Link
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}