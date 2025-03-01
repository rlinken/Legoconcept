import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Message, User, LegoSet, Conversation } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Send, Image, FileText, Paperclip } from "lucide-react";

// Define the combined message type with sender information
interface MessageWithSender extends Message {
  sender: User;
}

// Define the conversation type with additional details
interface ConversationWithDetails extends Conversation {
  participants: User[];
  listing?: {
    id: number;
    setId: number;
    legoSet: LegoSet;
  };
}

interface MessageThreadProps {
  conversationId: number;
  currentUserId: number;
}

export function MessageThread({ conversationId, currentUserId }: MessageThreadProps) {
  const { toast } = useToast();
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Fetch conversation details
  const {
    data: conversation,
    isLoading: isLoadingConversation,
    error: conversationError,
  } = useQuery<ConversationWithDetails>({
    queryKey: ["/api/conversations", conversationId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/conversations/${conversationId}`, { signal });
      if (!response.ok) {
        throw new Error("Failed to fetch conversation");
      }
      return response.json();
    },
  });

  // Fetch messages for this conversation
  const {
    data: messages,
    isLoading: isLoadingMessages,
    error: messagesError,
  } = useQuery<MessageWithSender[]>({
    queryKey: ["/api/messages", conversationId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, { signal });
      if (!response.ok) {
        throw new Error("Failed to fetch messages");
      }
      return response.json();
    },
    refetchInterval: 5000, // Poll every 5 seconds for new messages
  });

  // Send a new message
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      return apiRequest("POST", `/api/conversations/${conversationId}/messages`, {
        content,
        senderId: currentUserId,
      });
    },
    onSuccess: () => {
      // Clear the input field and refetch messages
      setNewMessage("");
      queryClient.invalidateQueries({ queryKey: ["/api/messages", conversationId] });
      
      // Mark messages as read
      apiRequest("POST", `/api/conversations/${conversationId}/read`, {
        userId: currentUserId,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to send message",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Mark messages as read when component mounts
  useEffect(() => {
    if (conversationId && currentUserId) {
      apiRequest("POST", `/api/conversations/${conversationId}/read`, {
        userId: currentUserId,
      });
    }
  }, [conversationId, currentUserId]);

  // Handle sending a message
  const handleSendMessage = () => {
    if (newMessage.trim()) {
      sendMessageMutation.mutate(newMessage.trim());
    }
  };

  // Handle pressing Enter to send (but allow Shift+Enter for new lines)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Get other participant (for direct messaging)
  const getOtherParticipant = () => {
    if (!conversation || !conversation.participants) return null;
    return conversation.participants.find(p => p.id !== currentUserId);
  };

  // Get avatar initials from username
  const getInitials = (username: string) => {
    return username.slice(0, 2).toUpperCase();
  };

  // Format message time
  const formatMessageTime = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      
      // Convert to minutes/hours/days
      const diffMins = Math.round(diffMs / (1000 * 60));
      const diffHours = Math.round(diffMs / (1000 * 60 * 60));
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      
      if (diffMins < 1) return "just now";
      if (diffMins < 60) return `${diffMins} min ago`;
      if (diffHours < 24) return `${diffHours} hr ago`;
      if (diffDays === 1) return "yesterday";
      if (diffDays < 30) return `${diffDays} days ago`;
      
      // For older messages, show the date
      return date.toLocaleDateString();
    } catch (e) {
      return "recently";
    }
  };

  // Loading state
  if (isLoadingConversation || isLoadingMessages) {
    return (
      <Card className="h-[600px] flex flex-col">
        <CardHeader className="border-b pb-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div>
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-24 mt-1" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-y-auto py-4 space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[80%] ${i % 2 === 0 ? "mr-auto" : "ml-auto"}`}>
                <Skeleton className={`h-16 w-44 rounded-lg ${i % 2 === 0 ? "rounded-tl-none" : "rounded-tr-none"}`} />
              </div>
            </div>
          ))}
        </CardContent>
        <CardFooter className="border-t p-3">
          <Skeleton className="h-10 w-full rounded-md" />
        </CardFooter>
      </Card>
    );
  }

  // Error state
  if (conversationError || messagesError) {
    return (
      <Card className="h-[600px] flex flex-col">
        <CardContent className="flex items-center justify-center h-full">
          <div className="text-center text-destructive">
            <p className="font-semibold">Error loading conversation</p>
            <p className="text-sm mt-1">
              {conversationError instanceof Error
                ? conversationError.message
                : messagesError instanceof Error
                ? messagesError.message
                : "Unknown error"}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const otherParticipant = getOtherParticipant();

  return (
    <Card className="h-[600px] flex flex-col">
      <CardHeader className="border-b pb-3">
        <div className="flex items-center gap-2">
          <Avatar>
            <AvatarImage src="" alt={otherParticipant?.username} />
            <AvatarFallback>{otherParticipant ? getInitials(otherParticipant.username) : "?"}</AvatarFallback>
          </Avatar>
          <div>
            <CardTitle className="text-base">{otherParticipant?.username || "Conversation"}</CardTitle>
            {conversation?.listing && (
              <p className="text-xs text-muted-foreground">
                Re: {conversation.listing.legoSet.name} (#{conversation.listing.legoSet.setNumber})
              </p>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto py-4 space-y-4">
        {messages && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <p className="text-sm text-muted-foreground">
              No messages yet. Start the conversation!
            </p>
          </div>
        ) : (
          messages?.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.senderId === currentUserId ? "justify-end" : "justify-start"}`}
            >
              <div className={`flex gap-2 max-w-[80%] ${message.senderId === currentUserId ? "flex-row-reverse" : ""}`}>
                <Avatar className="h-8 w-8">
                  <AvatarImage src="" alt={message.sender.username} />
                  <AvatarFallback>{getInitials(message.sender.username)}</AvatarFallback>
                </Avatar>
                <div>
                  <div 
                    className={`rounded-lg p-3 ${
                      message.senderId === currentUserId
                        ? "bg-primary text-primary-foreground rounded-tr-none"
                        : "bg-muted rounded-tl-none"
                    }`}
                  >
                    <p className="text-sm">{message.content}</p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {typeof message.sentAt === 'string' 
                      ? formatMessageTime(message.sentAt) 
                      : "recently"}
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </CardContent>

      <CardFooter className="border-t p-3">
        <div className="flex items-end gap-2 w-full">
          <Textarea
            ref={inputRef}
            placeholder="Type your message here..."
            className="min-h-10 resize-none flex-1"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <TooltipProvider>
            <div className="flex gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon" className="h-10 w-10" disabled>
                    <Paperclip className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Attach file (coming soon)</TooltipContent>
              </Tooltip>
              
              <Button 
                className="h-10" 
                onClick={handleSendMessage}
                disabled={sendMessageMutation.isPending || !newMessage.trim()}
              >
                <Send className="h-4 w-4 mr-2" />
                Send
              </Button>
            </div>
          </TooltipProvider>
        </div>
      </CardFooter>
    </Card>
  );
}