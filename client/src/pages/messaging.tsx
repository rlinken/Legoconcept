import { useState } from "react";
import { ConversationList } from "@/components/messaging/conversation-list";
import { MessageThread } from "@/components/messaging/message-thread";
import { NewConversation } from "@/components/messaging/new-conversation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { MessageSquare } from "lucide-react";

// Demo user ID for prototype
const DEMO_USER_ID = 1;

export default function MessagingPage() {
  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null);
  const [showNewConversation, setShowNewConversation] = useState(false);

  // Handle selecting a conversation
  const handleSelectConversation = (conversationId: number) => {
    setSelectedConversationId(conversationId);
  };

  // Handle new conversation created
  const handleConversationCreated = (conversationId: number) => {
    setSelectedConversationId(conversationId);
  };

  return (
    <div className="container mx-auto py-6 max-w-7xl">
      <h1 className="text-2xl font-bold mb-6">Messages</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Conversations list */}
        <div className="md:col-span-1">
          <ConversationList
            userId={DEMO_USER_ID}
            onSelectConversation={handleSelectConversation}
            selectedConversationId={selectedConversationId || undefined}
            onNewConversation={() => setShowNewConversation(true)}
          />
        </div>
        
        {/* Message thread */}
        <div className="md:col-span-2">
          {selectedConversationId ? (
            <MessageThread
              conversationId={selectedConversationId}
              currentUserId={DEMO_USER_ID}
            />
          ) : (
            <div className="h-[600px] flex items-center justify-center bg-muted/20 rounded-lg border">
              <div className="text-center p-6 max-w-md">
                <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No Conversation Selected</h3>
                <p className="text-muted-foreground text-sm">
                  Select a conversation from the list or start a new one to begin messaging.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* New conversation dialog */}
      <NewConversation
        open={showNewConversation}
        onOpenChange={setShowNewConversation}
        currentUserId={DEMO_USER_ID}
        onConversationCreated={handleConversationCreated}
      />
    </div>
  );
}