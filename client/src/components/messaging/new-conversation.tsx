import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LegoSet, User } from "@shared/schema";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Check, ChevronsUpDown, Search, User as UserIcon } from "lucide-react";

interface NewConversationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId: number;
  onConversationCreated: (conversationId: number) => void;
}

export function NewConversation({
  open,
  onOpenChange,
  currentUserId,
  onConversationCreated,
}: NewConversationProps) {
  const { toast } = useToast();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedListing, setSelectedListing] = useState<{id: number, legoSet: LegoSet} | null>(null);
  const [includeAboutListing, setIncludeAboutListing] = useState(false);
  const [searchUsername, setSearchUsername] = useState("");
  const [searchListing, setSearchListing] = useState("");
  const [initialMessage, setInitialMessage] = useState("");

  // Search for users
  const { data: users, isLoading: isLoadingUsers } = useQuery<User[]>({
    queryKey: ["/api/users/search", searchUsername],
    queryFn: async ({ signal }) => {
      if (!searchUsername || searchUsername.length < 2) return [];
      
      const response = await fetch(`/api/users/search?q=${encodeURIComponent(searchUsername)}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to search users");
      }
      return response.json();
    },
    enabled: searchUsername.length >= 2,
  });

  // Search for marketplace listings
  const { data: listings, isLoading: isLoadingListings } = useQuery<{id: number, legoSet: LegoSet}[]>({
    queryKey: ["/api/marketplace/search", searchListing],
    queryFn: async ({ signal }) => {
      if (!searchListing || searchListing.length < 2) return [];
      
      const response = await fetch(`/api/marketplace/search?q=${encodeURIComponent(searchListing)}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to search listings");
      }
      return response.json();
    },
    enabled: includeAboutListing && searchListing.length >= 2,
  });

  // Handle URL parameters for direct messaging from marketplace listings
  useEffect(() => {
    if (open) {
      const params = new URLSearchParams(window.location.search);
      const setId = params.get('setId');
      const sellerId = params.get('sellerId');
      
      if (setId && sellerId) {
        let setName = "";
        
        // Get set details
        fetch(`/api/sets/${setId}`)
          .then(res => res.json())
          .then(setData => {
            if (setData) {
              setName = setData.name || "LEGO set";
              setSelectedListing({ id: parseInt(setId), legoSet: setData });
              setIncludeAboutListing(true);

              // Also get the seller details here to ensure both are loaded
              return fetch(`/api/users/${sellerId}`);
            }
          })
          .then(res => res?.json())
          .then(userData => {
            if (userData) {
              setSelectedUser(userData);
              setInitialMessage(`Hi! I'm interested in your ${setName} listing. Would you be open to discussing the price or answering some questions about the set condition?`);
            }
          })
          .catch(err => {
            console.error("Failed to load set/user details:", err);
            // Fallback: create a demo user
            if (sellerId) {
              setSelectedUser({
                id: parseInt(sellerId),
                name: null,
                username: "Seller",
                email: "seller@example.com",
                password: "",
                createdAt: new Date(),
                bio: null,
                dreamLego: null,
                firstLego: null,
                avatarUrl: null,
                isAdmin: false,
                stripeAccountId: null,
                stripeAccountStatus: null,
                isSeller: true,
                sellerOnboardedAt: null
              });
              setInitialMessage(`Hi! I'm interested in your LEGO set listing. Would you be open to discussing the price or answering some questions about the set condition?`);
            }
          });
      }
    }
  }, [open]);

  // Create a new conversation
  const createConversationMutation = useMutation({
    mutationFn: async () => {
      // Make sure participant IDs are valid numbers
      if (!selectedUser?.id) {
        throw new Error("Invalid recipient selected");
      }
      
      // Create conversation data object
      const conversationData = {
        participantIds: [currentUserId, selectedUser.id],
        initialMessage: initialMessage.trim(),
      };
      
      // Only add listingId if we're messaging about a listing
      if (includeAboutListing && selectedListing?.id) {
        Object.assign(conversationData, { listingId: selectedListing.id });
      }
      
      // Make the API request with proper Content-Type header
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(conversationData)
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create conversation: ${errorText}`);
      }
      
      return await response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Conversation started",
        description: `You've started a conversation with ${selectedUser?.username}`,
      });
      
      // Invalidate conversations query and close dialog
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", currentUserId] });
      onOpenChange(false);
      
      // Reset form
      setSelectedUser(null);
      setSelectedListing(null);
      setIncludeAboutListing(false);
      setInitialMessage("");
      
      // Notify parent component of the new conversation
      onConversationCreated(data.id);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to start conversation",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Get avatar initials from username
  const getInitials = (username: string) => {
    return username.slice(0, 2).toUpperCase();
  };

  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedUser) {
      toast({
        title: "No recipient selected",
        description: "Please select a user to message",
        variant: "destructive",
      });
      return;
    }
    
    if (!initialMessage.trim()) {
      toast({
        title: "No message entered",
        description: "Please enter a message to start the conversation",
        variant: "destructive",
      });
      return;
    }
    
    createConversationMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>New Conversation</DialogTitle>
            <DialogDescription>
              Start a conversation with another BrickTrax user
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            {/* Recipient selection */}
            <div className="grid gap-2">
              <Label htmlFor="recipient">Recipient</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className={`justify-between ${!selectedUser ? "text-muted-foreground" : ""}`}
                  >
                    {selectedUser ? (
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarFallback>{getInitials(selectedUser.username)}</AvatarFallback>
                        </Avatar>
                        <span>{selectedUser.username}</span>
                      </div>
                    ) : (
                      "Select a user"
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0">
                  <Command>
                    <CommandInput
                      placeholder="Search users..."
                      onValueChange={setSearchUsername}
                    />
                    {isLoadingUsers && (
                      <div className="py-6 text-center">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                        <p className="text-sm text-muted-foreground mt-2">Searching users...</p>
                      </div>
                    )}
                    <CommandEmpty>
                      {searchUsername.length < 2 
                        ? "Type at least 2 characters to search" 
                        : "No users found"}
                    </CommandEmpty>
                    <CommandGroup>
                      {users?.map((user) => (
                        <CommandItem
                          key={user.id}
                          value={user.username}
                          onSelect={() => setSelectedUser(user)}
                        >
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarFallback>{getInitials(user.username)}</AvatarFallback>
                            </Avatar>
                            <span>{user.username}</span>
                          </div>
                          {selectedUser?.id === user.id && (
                            <Check className="ml-auto h-4 w-4" />
                          )}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            
            {/* About a listing checkbox */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="aboutListing"
                checked={includeAboutListing}
                onCheckedChange={(checked) => {
                  setIncludeAboutListing(checked as boolean);
                  if (!checked) {
                    setSelectedListing(null);
                  }
                }}
              />
              <Label
                htmlFor="aboutListing"
                className="text-sm font-normal cursor-pointer"
              >
                This message is about a marketplace listing
              </Label>
            </div>
            
            {/* Listing selection */}
            {includeAboutListing && (
              <div className="grid gap-2">
                <Label htmlFor="listing">Listing</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={`justify-between ${!selectedListing ? "text-muted-foreground" : ""}`}
                    >
                      {selectedListing ? (
                        <span className="truncate">{selectedListing.legoSet.name}</span>
                      ) : (
                        "Select a listing"
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0">
                    <Command>
                      <CommandInput
                        placeholder="Search listings..."
                        onValueChange={setSearchListing}
                      />
                      {isLoadingListings && (
                        <div className="py-6 text-center">
                          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                          <p className="text-sm text-muted-foreground mt-2">Searching listings...</p>
                        </div>
                      )}
                      <CommandEmpty>
                        {searchListing.length < 2 
                          ? "Type at least 2 characters to search" 
                          : "No listings found"}
                      </CommandEmpty>
                      <CommandGroup>
                        {listings?.map((listing) => (
                          <CommandItem
                            key={listing.id}
                            value={listing.legoSet.name}
                            onSelect={() => setSelectedListing(listing)}
                          >
                            <div className="truncate">
                              {listing.legoSet.name}
                              <span className="ml-1 text-muted-foreground text-xs">
                                (#{listing.legoSet.setNumber})
                              </span>
                            </div>
                            {selectedListing?.id === listing.id && (
                              <Check className="ml-auto h-4 w-4" />
                            )}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            )}
            
            {/* Initial message */}
            <div className="grid gap-2">
              <Label htmlFor="message">Message</Label>
              <Textarea
                id="message"
                placeholder="Type your message here..."
                rows={4}
                value={initialMessage}
                onChange={(e) => setInitialMessage(e.target.value)}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button
              type="submit"
              disabled={!selectedUser || !initialMessage.trim() || createConversationMutation.isPending}
            >
              {createConversationMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...
                </>
              ) : (
                "Start Conversation"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}