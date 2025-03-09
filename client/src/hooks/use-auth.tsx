import * as React from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// Local storage key for auth token 
const AUTH_TOKEN_KEY = 'bricktrax_auth_token';
const USER_DATA_KEY = 'bricktrax_user_data';

// Helper to get stored auth data
function getStoredAuthData(): { token?: string, userData?: AuthUser } {
  try {
    const tokenValue = localStorage.getItem(AUTH_TOKEN_KEY);
    const token = tokenValue !== null ? tokenValue : undefined;
    
    const userDataJson = localStorage.getItem(USER_DATA_KEY);
    let userData: AuthUser | undefined = undefined;
    
    if (userDataJson !== null) {
      const parsedData = JSON.parse(userDataJson);
      
      // Ensure we have the minimum required fields for AuthUser
      if (parsedData && typeof parsedData === 'object' && 
          'id' in parsedData && 'username' in parsedData && 'email' in parsedData) {
        
        // Ensure the isAdmin flag is properly converted to boolean if present
        const isAdmin = parsedData.isAdmin === true;
        
        userData = {
          ...parsedData,
          // Cast to boolean to ensure consistency
          isAdmin
        };
        
        console.log("Retrieved user data from local storage with isAdmin:", isAdmin);
      } else {
        console.warn("Invalid user data format in local storage");
      }
    }
    
    return { token, userData };
  } catch (error) {
    console.error("Error retrieving stored auth data:", error);
    return { token: undefined, userData: undefined };
  }
}

// Helper to store auth data
function storeAuthData(token: string, userData: SelectUser): void {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    // Ensure we're preserving the isAdmin flag in local storage
    const userDataToStore = {
      ...userData,
      // Explicitly set isAdmin to ensure it's saved
      isAdmin: userData.isAdmin === true
    };
    localStorage.setItem(USER_DATA_KEY, JSON.stringify(userDataToStore));
    console.log("Stored user data with isAdmin:", userDataToStore.isAdmin);
  } catch (error) {
    console.error("Error storing auth data:", error);
  }
}

// Helper to clear auth data
function clearAuthData(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(USER_DATA_KEY);
  } catch (error) {
    console.error("Error clearing auth data:", error);
  }
}

// Define login data type (subset of InsertUser)
type LoginData = Pick<InsertUser, "username" | "password">;

// Using a more flexible type to accommodate fallback auth
interface AuthUser {
  id: number;
  username: string;
  email: string;
  // Other SelectUser fields are optional
  [key: string]: any;
}

// Define AuthContext type with a more flexible user type
type AuthContextType = {
  user: AuthUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<any, Error, LoginData>;
  logoutMutation: UseMutationResult<any, Error, void>;
  registerMutation: UseMutationResult<any, Error, InsertUser>;
};

// Create the context
export const AuthContext = React.createContext<AuthContextType | null>(null);

// Auth provider component
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();

  // Try to get auth data from local storage as a fallback
  const [usingFallbackAuth, setUsingFallbackAuth] = React.useState(false);
  
  // Query for current user with enhanced error handling
  const {
    data: user,
    error,
    isLoading,
    refetch: refetchUser,
  } = useQuery<AuthUser | null, Error>({
    queryKey: ["/api/user"],
    queryFn: async (context) => {
      try {
        // Try to get user from server first
        const result = await getQueryFn({ on401: "returnNull" })(context);
        
        // If server auth worked, return the user data
        if (result) {
          setUsingFallbackAuth(false);
          // Ensure we return with proper typing
          return result as AuthUser;
        }
        
        // If server auth failed, try to get user from local storage
        const { userData } = getStoredAuthData();
        if (userData) {
          console.log("Using fallback authentication from local storage");
          setUsingFallbackAuth(true);
          // Cast to ensure type safety
          return userData as AuthUser;
        }
        
        // No auth available
        return null;
      } catch (err) {
        console.error("Auth query error:", err);
        
        // Last resort - check local storage
        const { userData } = getStoredAuthData();
        if (userData) {
          console.log("Using fallback authentication from local storage after error");
          setUsingFallbackAuth(true);
          // Cast to ensure type safety
          return userData as AuthUser;
        }
        
        throw err;
      }
    },
    retry: 1, // Add a single retry for network issues
    refetchOnWindowFocus: true, // Refetch when window regains focus
    refetchOnReconnect: true, // Refetch when reconnecting after connection loss
    staleTime: 1000 * 60 * 5, // Consider data stale after 5 minutes
  });

  // Enhanced login mutation specifically for Replit environment
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      // Clear previous user data
      queryClient.setQueryData(["/api/user"], null);
      
      // Log cookie state before login attempt
      console.log("Cookies before login:", document.cookie || "No cookies found");
        
      // Clear any existing cookies before login to avoid conflicts
      document.cookie = 'connect.sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      document.cookie = 'bricktrax_sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      
      try {
        console.log("Attempting login for:", credentials.username);
        
        // Use the fetch API directly for better control over request
        const response = await fetch('/api/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Requested-With': 'XMLHttpRequest' // Sometimes helps with CORS
          },
          body: JSON.stringify(credentials),
          credentials: 'include', // Critical for cookie handling
          mode: 'cors', // Needed for Replit environment
          cache: 'no-cache',
        });
        
        // Log response status and headers for debugging
        console.log("Auth response status:", response.status);
        
        // Debug headers in a more readable format
        const responseHeaders: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });
        console.log("Auth response headers:", responseHeaders);
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Authentication failed");
        }
        
        const userData = await response.json();
        
        if (!userData || !userData.id) {
          throw new Error("Invalid response from server");
        }
        
        // Log cookies after successful login
        console.log("Cookies after login:", document.cookie || "No cookies found");
        
        // Immediately check if we have a session cookie
        const hasCookie = document.cookie.includes('connect.sid');
        console.log("Session cookie present:", hasCookie);
        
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
      
      // Create a token from username and ID as a simple auth fallback
      // In a real app, the server would provide a JWT or similar token
      const simpleToken = btoa(`${user.id}:${user.username}:${Date.now()}`);
      
      // Save the token and user data to local storage as a fallback auth method
      storeAuthData(simpleToken, user);
      console.log("Stored auth data in local storage as fallback");
      
      // Force a refetch of user data to verify session
      setTimeout(() => {
        refetchUser().then(result => {
          if (!result.data) {
            console.warn("Session verification failed - cookie not working");
            
            // Don't clear user data - we'll use local storage as fallback
            // Instead, show a warning that we're in fallback mode
            toast({
              title: "Using Fallback Authentication",
              description: "Session cookies aren't working. Using local storage as a fallback. Some features may be limited.",
              variant: "default",
            });
          }
        });
      }, 500);
      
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
        
        // Try to use the fetch API directly for better control
        const response = await fetch('/api/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
          },
          credentials: 'include',
          mode: 'cors',
          cache: 'no-cache',
        });
        
        console.log("Logout response status:", response.status);
        
        // Manually clear cookies on client side to ensure logout
        document.cookie = 'connect.sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        document.cookie = 'bricktrax_sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        
        console.log("Cookies after logout attempt:", document.cookie || "No cookies found");
      } catch (error) {
        console.error("Logout request failed:", error);
        // Force local logout even if server logout fails
        queryClient.setQueryData(["/api/user"], null);
        // Still manually clear cookies
        document.cookie = 'connect.sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        document.cookie = 'bricktrax_sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        throw error;
      }
    },
    onSuccess: () => {
      // Clear React Query cache
      queryClient.setQueryData(["/api/user"], null);
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      
      // Clear our local storage auth fallback
      clearAuthData();
      console.log("Local storage auth data cleared");
      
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