import { useState, useEffect } from "react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MessageSquare, ChevronDown, User, Settings, LogOut, Loader2, HelpCircle, Shield } from "lucide-react";
import { UnifiedSearch } from "@/components/search/unified-search";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import { ProfileSetupDialog } from "@/components/profile/profile-setup-dialog";

// This comment is left for documentary purposes
// Previously there was a hardcoded demo user ID here

export function Header() {
  const { user, logoutMutation } = useAuth();
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [hasProfileInfo, setHasProfileInfo] = useState(true);
  
  // Check if user is newly registered or has incomplete profile
  useEffect(() => {
    if (user) {
      // Check for new user flag in session storage
      const isNewUser = sessionStorage.getItem('newUser');
      
      // Store whether profile has been set up previously
      const hasSetupProfile = localStorage.getItem(`profile_setup_complete_${user.id}`);
      
      // Consider profile incomplete only for new users or if explicitly marked as a new user
      const isProfileIncomplete = isNewUser && (!user.bio || !user.dreamLego || !user.firstLego);
      
      if (isNewUser && !hasSetupProfile) {
        setHasProfileInfo(false);
        setProfileDialogOpen(true);
        
        // Clear the new user flag so it doesn't show again
        sessionStorage.removeItem('newUser');
        
        // Mark that profile setup has been shown once for this user
        localStorage.setItem(`profile_setup_complete_${user.id}`, 'true');
      } else {
        setHasProfileInfo(true);
      }
    }
  }, [user]);
  
  const handleLogout = () => {
    logoutMutation.mutate();
  };
  
  return (
    <header className="bg-white border-b border-neutral-300 sticky top-0 z-50">
      <div className="container mx-auto px-2 md:px-4 py-3 flex items-center justify-between">
        <div className="flex items-center min-w-[60px]">
          <Link href="/">
            <div className="cursor-pointer flex items-center">
              <div className="hidden md:flex">
                <span className="text-primary font-heading font-bold text-2xl">Brick<span className="text-black">Trax</span></span>
              </div>
              <div className="md:hidden flex">
                <span className="text-primary font-heading font-bold text-xl">BT</span>
              </div>
            </div>
          </Link>
        </div>
        
        <div className="flex-1 max-w-xl mx-2 md:mx-4 hidden md:block global-search">
          <UnifiedSearch variant="dropdown" />
        </div>
        
        <div className="flex items-center space-x-1 md:space-x-4">
          {/* Notification Center - hide label on mobile */}
          {user && <NotificationCenter userId={user.id} />}
          
          {/* Messages button - hide on mobile */}
          <Button variant="ghost" size="icon" className="hidden md:flex text-neutral-500 hover:text-accent">
            <MessageSquare className="h-5 w-5" />
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild className="profile-dropdown">
              <Button variant="ghost" className="flex items-center" size="sm">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={user?.avatarUrl || undefined} alt={user?.name || "User"} />
                  <AvatarFallback>{user?.name ? user.name.split(' ')[0].charAt(0) : 'U'}</AvatarFallback>
                </Avatar>
                <ChevronDown className="h-4 w-4 text-neutral-500 ml-1 hidden md:inline-block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <Link href="/profile">
                <DropdownMenuItem>
                  <User className="mr-2 h-4 w-4" />
                  <span>My Profile</span>
                </DropdownMenuItem>
              </Link>
              {/* Only show Quick Profile Setup if profile is incomplete */}
              {!hasProfileInfo && (
                <DropdownMenuItem onClick={() => setProfileDialogOpen(true)}>
                  <User className="mr-2 h-4 w-4" />
                  <span>Quick Profile Setup</span>
                </DropdownMenuItem>
              )}
              <Link href="/profile?tab=settings">
                <DropdownMenuItem>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
              </Link>
              <Link href="/help">
                <DropdownMenuItem>
                  <HelpCircle className="mr-2 h-4 w-4" />
                  <span>Help Center</span>
                </DropdownMenuItem>
              </Link>
              {/* Show admin link based on username for now - can add role field to schema later */}
              {user?.username === 'admin' && (
                <Link href="/admin">
                  <DropdownMenuItem>
                    <Shield className="mr-2 h-4 w-4" />
                    <span>Admin</span>
                  </DropdownMenuItem>
                </Link>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} disabled={logoutMutation.isPending}>
                {logoutMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="mr-2 h-4 w-4" />
                )}
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      
      {/* Mobile search - shown only on mobile, full width under header */}
      <div className="w-full px-3 py-2 border-t border-b border-neutral-200 md:hidden bg-white z-40">
        <UnifiedSearch variant="dropdown" />
      </div>
      
      {/* Profile Dialog */}
      <ProfileSetupDialog 
        open={profileDialogOpen} 
        onOpenChange={setProfileDialogOpen}
      />
    </header>
  );
}