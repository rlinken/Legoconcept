import { QueryClient, QueryFunction } from "@tanstack/react-query";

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
  options?: { on401?: "returnNull" | "throw" }
): Promise<Response> {
  const on401 = options?.on401 || "throw";
  
  // Add debug logging for authentication requests
  if (url.includes('/api/login') || url.includes('/api/register')) {
    console.log(`Making ${method} request to ${url}`);
  }
  
  try {
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Cache-Control": "no-cache, no-store",
        "Pragma": "no-cache"
      },
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",
      cache: "no-store",
      mode: "same-origin"
    });
  
    // Add response debugging for auth routes
    if (url.includes('/api/login') || url.includes('/api/register')) {
      console.log(`Auth response status: ${res.status}`);
      
      // If login was successful, log cookie presence
      if (res.ok) {
        console.log('Login successful:', res.status);
        
        // Get the session cookie from document if available
        const cookies = document.cookie;
        if (cookies.includes('bricktrax_sid')) {
          console.log('Session cookie is present after login');
        } else {
          console.warn('Session cookie not found after login');
        }
      }
      
      if (!res.ok) {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const clonedRes = res.clone();
          const errorData = await clonedRes.json();
          console.error('Auth error response:', errorData);
        }
      }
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
    
    // Add debug logging for user data requests
    if (url.includes('/api/user')) {
      console.log(`Making GET request to ${url}`);
    }
    
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          "Accept": "application/json",
          "Cache-Control": "no-cache, no-store",
          "Pragma": "no-cache"
        },
        credentials: "include",
        cache: "no-store",
      });
      
      // Add response debugging for user routes
      if (url.includes('/api/user')) {
        console.log(`User data response status: ${res.status}`);
        
        if (res.ok) {
          const userData = await res.json();
          console.log(`User authenticated: ${userData.username}`);
          return userData;
        } else if (res.status === 401) {
          console.log('User not authenticated');
          if (unauthorizedBehavior === "returnNull") {
            return null;
          }
          throw new Error("Not authenticated");
        }
      }
  
      if (unauthorizedBehavior === "returnNull" && res.status === 401) {
        return null;
      }
  
      await throwIfResNotOk(res);
      return await res.json();
    } catch (error) {
      console.error(`Error fetching ${url}:`, error);
      if (url.includes('/api/user') && unauthorizedBehavior === "returnNull") {
        console.log('Returning null for user query due to error');
        return null;
      }
      throw error;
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
