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
  
  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  // Add response debugging for auth routes
  if (url.includes('/api/login') || url.includes('/api/register')) {
    console.log(`Auth response status: ${res.status}`);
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
    
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        "Accept": "application/json"
      },
      credentials: "include",
    });
    
    // Add response debugging for user routes
    if (url.includes('/api/user')) {
      console.log(`User data response status: ${res.status}`);
    }

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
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
