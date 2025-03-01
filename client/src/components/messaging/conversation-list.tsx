import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { User, Conversation, Message, LegoSet } from "@shared/schema";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, Tag } from "lucide-react";

// Define the conversation with details type
interface ConversationWithDetails extends Conversation {
  participants: User[];
  lastMessage?: {
    id: number;
    content: string;
    senderId: number;
    sentAt: string;
    readAt: string | null;
  };
  unreadCount: number;
  listing?: {
    id: number;
    setId: number;
    legoSet: LegoSet;
  };
}

interface ConversationListProps {
  userId: number;
  onSelectConversation: (conversationId: number) => void;
  selectedConversationId?: number;
  onNewConversation: () => void;
}

export function ConversationList({
  userId,
  onSelectConversation,
  selectedConversationId,
  onNewConversation,
}: ConversationListProps) {
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch conversations
  const { data: conversations, isLoading, error } = useQuery<ConversationWithDetails[]>({
    queryKey: ["/api/conversations", userId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/conversations/user/${userId}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to fetch conversations");
      }
      return response.json();
    },
    refetchInterval: 10000, // Poll every 10 seconds for new messages
  });

  // Helper to get other participant's username (for display)
  const getOtherParticipantName = (convo: ConversationWithDetails) => {
    const otherParticipant = convo.participants.find(p => p.id !== userId);
    return otherParticipant?.username || "Unknown User";
  };

  // Get avatar initials from username
  const getInitials = (username: string) => {
    return username.slice(0, 2).toUpperCase();
  };

  // Format time for last message
  const formatLastMessageTime = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      
      // Convert to minutes/hours/days
      const diffMins = Math.round(diffMs / (1000 * 60));
      const diffHours = Math.round(diffMs / (1000 * 60 * 60));
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      
      if (diffMins < 1) return "just now";
      if (diffMins < 60) return `${diffMins}m`;
      if (diffHours < 24) return `${diffHours}h`;
      if (diffDays === 1) return "yesterday";
      if (diffDays < 7) return `${diffDays}d`;
      
      // For older messages, show the date
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch (e) {
      return "recently";
    }
  };

  // Filter conversations based on search query
  const filteredConversations = conversations?.filter(convo => {
    if (!searchQuery) return true;
    
    // Search by participant name
    const participantMatch = convo.participants.some(p => 
      p.username.toLowerCase().includes(searchQuery.toLowerCase())
    );
    
    // Search by last message content
    const messageMatch = convo.lastMessage?.content.toLowerCase().includes(searchQuery.toLowerCase());
    
    // Search by set name if listing exists
    const setMatch = convo.listing?.legoSet.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    return participantMatch || messageMatch || setMatch;
  });

  // Loading state
  if (isLoading) {
    return (
      <Card className="h-[600px]">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Messages</CardTitle>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="py-2 px-4 border-b last:border-0">
              <div className="flex gap-3 items-center">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-24 mb-1" />
                  <Skeleton className="h-3 w-36" />
                </div>
                <Skeleton className="h-3 w-10" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (error) {
    return (
      <Card className="h-[600px]">
        <CardContent className="flex items-center justify-center h-full">
          <div className="text-center text-destructive">
            <p className="font-semibold">Error loading conversations</p>
            <p className="text-sm mt-1">
              {error instanceof Error ? error.message : "Unknown error"}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-[600px] flex flex-col">
      <CardHeader className="pb-3 space-y-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg">Messages</CardTitle>
          <Button size="sm" onClick={onNewConversation}>
            <Plus className="h-4 w-4 mr-1" />
            New
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search messages..."
            className="pl-8"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </CardHeader>

      <CardContent className="p-0 flex-1 overflow-auto">
        {filteredConversations?.length === 0 ? (
          <div className="h-full flex items-center justify-center p-4">
            <p className="text-sm text-muted-foreground text-center">
              {searchQuery
                ? "No conversations match your search."
                : "No conversations yet. Start a new conversation!"}
            </p>
          </div>
        ) : (
          filteredConversations?.map((convo) => (
            <div 
              key={convo.id}
              className={`py-3 px-4 border-b last:border-0 cursor-pointer hover:bg-muted/50 transition-colors ${
                selectedConversationId === convo.id ? "bg-muted" : ""
              }`}
              onClick={() => onSelectConversation(convo.id)}
            >
              <div className="flex gap-3 items-start">
                <Avatar>
                  <AvatarImage src="" alt={getOtherParticipantName(convo)} />
                  <AvatarFallback>{getInitials(getOtherParticipantName(convo))}</AvatarFallback>
                </Avatar>
                
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <h4 className="font-medium text-sm truncate">{getOtherParticipantName(convo)}</h4>
                    {convo.lastMessage && (
                      <span className="text-xs text-muted-foreground">
                        {typeof convo.lastMessage.sentAt === 'string' 
                          ? formatLastMessageTime(convo.lastMessage.sentAt)
                          : "recently"}
                      </span>
                    )}
                  </div>
                  
                  {convo.listing && (
                    <div className="flex items-center gap-1 mt-1">
                      <Tag className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground truncate">
                        {convo.listing.legoSet.name}
                      </span>
                    </div>
                  )}
                  
                  <p className="text-sm text-muted-foreground mt-1 truncate">
                    {convo.lastMessage?.content || "No messages yet"}
                  </p>
                </div>
                
                {convo.unreadCount > 0 && (
                  <Badge 
                    variant="default" 
                    className="ml-1 px-2 py-0 h-5 min-w-5 flex items-center justify-center rounded-full"
                  >
                    {convo.unreadCount}
                  </Badge>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}