import * as React from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// Define login data type (subset of InsertUser)
type LoginData = Pick<InsertUser, "username" | "password">;

// Define AuthContext type
type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<SelectUser, Error, InsertUser>;
};

// Create the context
export const AuthContext = React.createContext<AuthContextType | null>(null);

// Auth provider component
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();

  // Query for current user with enhanced error handling
  const {
    data: user,
    error,
    isLoading,
    refetch: refetchUser,
  } = useQuery<SelectUser | undefined, Error>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: 1, // Add a single retry for network issues
    refetchOnWindowFocus: true, // Refetch when window regains focus
    refetchOnReconnect: true, // Refetch when reconnecting after connection loss
    staleTime: 1000 * 60 * 5, // Consider data stale after 5 minutes
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      // Clear previous user data
      queryClient.setQueryData(["/api/user"], null);
      
      try {
        console.log("Attempting login for:", credentials.username);
        const res = await apiRequest("POST", "/api/login", credentials);
        const userData = await res.json();
        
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
      // Update user data in cache
      queryClient.setQueryData(["/api/user"], user);
      console.log("Login successful for:", user.username);
      
      // Force invalidate all queries to refresh user-dependent data
      queryClient.invalidateQueries();
      
      toast({
        title: "Login successful",
        description: `Welcome back, ${user.username}!`,
      });
    },
    onError: (error: Error) => {
      queryClient.setQueryData(["/api/user"], null);
      
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
      
      console.error("Login error:", error.message);
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async (credentials: InsertUser) => {
      try {
        console.log("Registering new user:", credentials.username);
        const res = await apiRequest("POST", "/api/register", credentials);
        const userData = await res.json();
        
        if (!userData || !userData.id) {
          throw new Error("Invalid response from server");
        }
        
        return userData;
      } catch (error) {
        console.error("Registration failed:", error);
        throw error;
      }
    },
    onSuccess: (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      
      toast({
        title: "Registration successful",
        description: `Welcome to BrickTrax, ${user.username}!`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        console.log("Logging out user");
        await apiRequest("POST", "/api/logout");
      } catch (error) {
        console.error("Logout request failed:", error);
        // Force local logout even if server logout fails
        queryClient.setQueryData(["/api/user"], null);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/user"], null);
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      });
    },
    onError: (error: Error) => {
      // Ensure user is logged out locally even if server logout fails
      queryClient.setQueryData(["/api/user"], null);
      
      toast({
        title: "Logout warning",
        description: "You were logged out locally, but there was an error on the server.",
        variant: "destructive",
      });
    },
  });
  
  // Handle session expiration
  React.useEffect(() => {
    if (error && (
      error.message.includes("Not authenticated") || 
      error.message.includes("401") || 
      error.message.includes("Session expired")
    )) {
      console.log("Session expired, auto-logout");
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
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}