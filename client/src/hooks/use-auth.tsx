import { createContext, ReactNode, useContext, useEffect } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// Define AuthContext type
type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<SelectUser, Error, InsertUser>;
};

// Define login data type (subset of InsertUser)
type LoginData = Pick<InsertUser, "username" | "password">;

// Create the context
export const AuthContext = createContext<AuthContextType | null>(null);

// Auth provider component
export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();

  // Query for current user
  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SelectUser | undefined, Error>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  // Login mutation with improved error handling
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      // Clear previous user data to ensure clean state
      queryClient.setQueryData(["/api/user"], null);
      
      try {
        const res = await apiRequest("POST", "/api/login", credentials);
        const userData = await res.json();
        
        // Validate user data
        if (!userData || !userData.id) {
          throw new Error("Invalid response from server");
        }
        
        return userData;
      } catch (error) {
        console.error("Login request failed:", error);
        throw error;
      }
    },
    onSuccess: (user: SelectUser) => {
      // Update the user in the query cache
      queryClient.setQueryData(["/api/user"], user);
      
      toast({
        title: "Login successful",
        description: `Welcome back, ${user.username}!`,
      });
    },
    onError: (error: Error) => {
      // Clear any stale user data
      queryClient.setQueryData(["/api/user"], null);
      
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
      
      console.error("Login mutation error:", error.message);
    },
  });

  // Register mutation with improved error handling
  const registerMutation = useMutation({
    mutationFn: async (credentials: InsertUser) => {
      try {
        console.log("Submitting registration for:", credentials.username);
        const res = await apiRequest("POST", "/api/register", credentials);
        const userData = await res.json();
        
        // Validate user data
        if (!userData || !userData.id) {
          throw new Error("Invalid response from server during registration");
        }
        
        return userData;
      } catch (error) {
        console.error("Registration request failed:", error);
        throw error;
      }
    },
    onSuccess: (user: SelectUser) => {
      // Update the user in the query cache
      queryClient.setQueryData(["/api/user"], user);
      console.log("Registration successful for:", user.username);
      
      toast({
        title: "Registration successful",
        description: `Welcome to BrickTrax, ${user.username}!`,
      });
    },
    onError: (error: Error) => {
      console.error("Registration mutation error:", error.message);
      
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Logout mutation with improved error handling
  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        console.log("Logging out user");
        await apiRequest("POST", "/api/logout");
      } catch (error) {
        // Always clear local state even if server logout fails
        console.error("Logout request failed:", error);
        
        // Force local logout even if server-side logout fails
        queryClient.setQueryData(["/api/user"], null);
        throw error;
      }
    },
    onSuccess: () => {
      // Clear user data from cache
      queryClient.setQueryData(["/api/user"], null);
      
      // Invalidate all user-related queries
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      });
    },
    onError: (error: Error) => {
      // Still clear user data even on error
      queryClient.setQueryData(["/api/user"], null);
      
      toast({
        title: "Logout warning",
        description: "You were logged out, but there was an error communicating with the server.",
        variant: "destructive",
      });
      
      console.error("Logout mutation error:", error.message);
    },
  });
  
  // Auto-logout on session expiration
  useEffect(() => {
    if (error && (
      error.message.includes("Not authenticated") || 
      error.message.includes("401") || 
      error.message.includes("Session expired")
    )) {
      console.log("Session expired, performing auto-logout");
      queryClient.setQueryData(["/api/user"], null);
      
      toast({
        title: "Session expired",
        description: "Your session has expired. Please log in again.",
        variant: "default",
      });
    }
  }, [error, toast]);

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
        registerMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Hook to use the auth context
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}