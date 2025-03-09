import { QueryClient, QueryFunction } from "@tanstack/react-query";

// Constants for local storage
const AUTH_TOKEN_KEY = 'bricktrax_auth_token';
const USER_DATA_KEY = 'bricktrax_user_data';

/**
 * Helper to get stored auth data from local storage
 * Used as a fallback when cookies don't work
 */
export function getStoredAuthData(): { token?: string, userData?: any } {
  try {
    const tokenValue = localStorage.getItem(AUTH_TOKEN_KEY);
    const token = tokenValue !== null ? tokenValue : undefined;
    
    const userDataJson = localStorage.getItem(USER_DATA_KEY);
    let userData: any = undefined;
    
    if (userDataJson !== null) {
      userData = JSON.parse(userDataJson);
    }
    
    return { token, userData };
  } catch (error) {
    console.error("Error retrieving stored auth data:", error);
    return { token: undefined, userData: undefined };
  }
}

/**
 * Helper to store auth data in local storage
 */
export function storeAuthData(token: string, userData: any): void {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(USER_DATA_KEY, JSON.stringify(userData));
  } catch (error) {
    console.error("Error storing auth data:", error);
  }
}

/**
 * Helper to clear auth data from local storage
 */
export function clearAuthData(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(USER_DATA_KEY);
  } catch (error) {
    console.error("Error clearing auth data:", error);
  }
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const errorData = await res.json();
      throw new Error(errorData.error || `${res.status}: ${res.statusText}`);
    } else {
      const text = (await res.text()) || res.statusText;
      throw new Error(`${res.status}: ${text}`);
    }
  }
}

export async function apiRequest(
  method: string, 
  url: string, 
  data?: unknown, 
  options?: { on401?: "returnNull" | "throw", useFallbackAuth?: boolean }
): Promise<Response> {
  const on401 = options?.on401 || "throw";
  const useFallbackAuth = options?.useFallbackAuth || false;
  
  // Add debug logging for authentication requests
  if (url.includes('/api/login') || url.includes('/api/register') || url.includes('/api/user')) {
    console.log(`Making ${method} request to ${url}`);
  }
  
  try {
    // Get auth token from local storage for fallback
    const { token } = getStoredAuthData();
    
    // Prepare headers
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Cache-Control": "no-cache, no-store",
      "Pragma": "no-cache"
    };
    
    // Always add auth token if available, regardless of fallback setting
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
      if (url.includes('/api/login') || url.includes('/api/register') || url.includes('/api/user')) {
        console.log("Adding JWT Bearer token to request headers");
      }
    }
    
    const init: RequestInit = {
      method,
      headers,
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",  // Always include credentials for all requests
      cache: "no-store",
      mode: "cors" // Changed from same-origin to cors for Replit environment
    };
    
    // Implement retry logic for authentication requests
    let retries = 0;
    const maxRetries = 3;
    let res: Response;
    
    while (true) {
      res = await fetch(url, init);
      
      // Special debugging for auth-related routes
      if (url.includes('/api/login') || url.includes('/api/register')) {
        console.log(`Auth response status: ${res.status}`);
        
        // If login was successful, log cookie presence
        if (res.ok) {
          console.log('Login successful:', res.status);
          
          // Check for session cookie
          const cookies = document.cookie;
          if (cookies.includes('bricktrax_sid')) {
            console.log('Session cookie found after login:', 
              cookies.split(';').find(c => c.trim().startsWith('bricktrax_sid=')));
          } else {
            console.warn('Session cookie not found after login!');
            
            // Log all cookies for debugging
            console.log('All cookies:', document.cookie);
          }
        }
        
        if (!res.ok) {
          const contentType = res.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const clonedRes = res.clone();
            try {
              const errorData = await clonedRes.json();
              console.error('Auth error response:', errorData);
            } catch (e) {
              console.error('Failed to parse error response:', e);
            }
          }
        }
      }
      
      // If the request succeeded or we've reached max retries, break the loop
      if (res.ok || retries >= maxRetries || res.status !== 503) {
        break;
      }
      
      // Exponential backoff for retries
      retries++;
      const delay = Math.min(1000 * Math.pow(2, retries), 8000);
      console.log(`Request to ${url} failed with status ${res.status}, retrying in ${delay}ms (${retries}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  
    if (on401 === "returnNull" && res.status === 401) {
      return res;
    }
  
    await throwIfResNotOk(res);
    return res;
  } catch (error) {
    console.error(`API request error for ${method} ${url}:`, error);
    throw error;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const url = queryKey[0] as string;
    
    // Add debug logging for important requests
    if (url.includes('/api/user')) {
      console.log(`Making GET request to ${url}`);
      
      // Debug for cookie presence before making the user request
      const cookies = document.cookie;
      if (cookies.includes('bricktrax_sid')) {
        console.log('Session cookie is present before user request');
      } else {
        console.warn('No session cookie found before user request!');
      }
    }
    
    // Get fallback auth data from local storage
    const { token, userData } = getStoredAuthData();
    
    // For user requests, check if we have local storage auth as a fallback
    const hasCookieAuth = document.cookie.includes('bricktrax_sid') || document.cookie.includes('connect.sid');
    if (url.includes('/api/user') && !hasCookieAuth && userData) {
      console.log("No cookie auth, but have local storage auth data - using fallback");
    }
    
    // Implement retry logic for user data requests
    let retries = 0;
    const maxRetries = url.includes('/api/user') ? 2 : 0; // Only retry user requests
    
    while (true) {
      try {
        // Prepare headers
        const headers: Record<string, string> = {
          "Accept": "application/json",
          "Cache-Control": "no-cache, no-store", 
          "Pragma": "no-cache"
        };
        
        // Always add JWT auth token to headers if available
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
          if (url.includes('/api/user')) {
            console.log("Adding JWT auth token to request headers");
          }
        }
        
        const init: RequestInit = {
          method: 'GET',
          headers,
          credentials: "include", // Always include credentials
          cache: "no-store",
        };
        
        const res = await fetch(url, init);
        
        // Enhanced debugging for user routes
        if (url.includes('/api/user')) {
          console.log(`User data response status: ${res.status}`);
          
          // Log headers in a safer way to avoid TypeScript errors
          const headers: Record<string, string> = {};
          res.headers.forEach((value, key) => {
            headers[key] = value;
          });
          console.log('Response headers:', headers);
          
          if (res.ok) {
            const userData = await res.json();
            console.log(`User authenticated: ${userData.username}`);
            return userData;
          } else if (res.status === 401) {
            console.log('User not authenticated - clearing any invalid session');
            
            // Force clear cookies on auth failure to reset invalid sessions
            document.cookie = 'connect.sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
            document.cookie = 'bricktrax_sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
            
            if (unauthorizedBehavior === "returnNull") {
              return null;
            }
            throw new Error("Not authenticated");
          }
        }
        
        if (unauthorizedBehavior === "returnNull" && res.status === 401) {
          return null;
        }
        
        // If response is not 5xx or we've reached max retries, process it normally
        if (res.status < 500 || retries >= maxRetries) {
          await throwIfResNotOk(res);
          return await res.json();
        }
        
        // For 5xx errors, retry if we haven't hit max retries
        retries++;
        const delay = Math.min(1000 * Math.pow(2, retries), 5000);
        console.log(`Request to ${url} failed with status ${res.status}, retrying in ${delay}ms (${retries}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } catch (error) {
        console.error(`Error fetching ${url}:`, error);
        
        // Only retry on network errors, not application errors
        if (error instanceof TypeError && retries < maxRetries) {
          retries++;
          const delay = Math.min(1000 * Math.pow(2, retries), 5000);
          console.log(`Network error fetching ${url}, retrying in ${delay}ms (${retries}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        
        if (url.includes('/api/user') && unauthorizedBehavior === "returnNull") {
          console.log('Returning null for user query due to error');
          return null;
        }
        throw error;
      }
    }
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
