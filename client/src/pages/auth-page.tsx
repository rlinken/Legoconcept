import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { Redirect } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Lock, User, Building2 } from "lucide-react";
import { LegoLoadingAnimation } from "@/components/lego-loading-animation";

// Login form schema
const loginSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

// Registration form schema with additional fields
const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain at least one uppercase letter, one lowercase letter, and one number"
    ),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

export default function AuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [formError, setFormError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<boolean>(false);

  // Login form configuration with test user pre-filled
  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "test", // Pre-fill with test user credentials for easier testing
      password: "test123",
    },
  });

  // Register form configuration
  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  // Clear form error when switching tabs
  const handleTabChange = (value: string) => {
    setFormError(null);
    setActiveTab(value as "login" | "register");
  };

  // Reset form error when user changes input
  const resetFormError = () => {
    if (formError) {
      setFormError(null);
    }
  };

  // If user is already logged in, redirect to home page
  if (user) {
    return <Redirect to="/" />;
  }

  // Login form submission handler with improved error handling and UX
  const onLoginSubmit = async (data: LoginFormValues) => {
    try {
      // Clear any previous errors
      setFormError(null);
      loginForm.clearErrors();
      
      // Normalize the username (trim whitespace)
      const normalizedData = {
        ...data,
        username: data.username.trim()
      };
      
      console.log("Login attempt with username:", normalizedData.username);
      
      // Add helpful information for test users
      if (normalizedData.username.toLowerCase() === 'test' && normalizedData.password !== 'test123') {
        console.log("Incorrect test user password - should be 'test123'");
      }
      
      // Show loading state
      setAuthSuccess(false);
      
      // Use the loginMutation
      await loginMutation.mutateAsync(normalizedData);
      
      console.log("Login successful, redirecting...");
      
      // Show success animation
      setAuthSuccess(true);
      
      // Clear form after successful login
      loginForm.reset();
      
      // Force a page reload to ensure session is properly recognized
      // This is a temporary fix for session persistence issues
      setTimeout(() => {
        window.location.href = '/';
      }, 1000);
      
    } catch (error: any) {
      console.error("Login error:", error.message);
      setAuthSuccess(false);
      
      // Handle specific error cases with user-friendly messages
      if (error.message.includes("Invalid username or password")) {
        if (normalizedData.username.toLowerCase() === 'test') {
          setFormError("Invalid password for test user. The correct password is 'test123'");
        } else {
          setFormError("Invalid username or password. Try using our test account: username 'test' with password 'test123'");
        }
      } else if (error.message.includes("required")) {
        // Field validation errors
        setFormError("Please fill in all required fields");
      } else if (error.message.includes("server")) {
        // Server connection issues
        setFormError("Connection error. Please try again in a moment.");
      } else {
        // Default error case
        setFormError(error.message);
      }
    }
  };

  // Register form submission handler with improved error handling
  const onRegisterSubmit = (data: RegisterFormValues) => {
    // Clear any previous errors
    setFormError(null);
    registerForm.clearErrors();
    
    // Normalize form data
    const normalizedData = {
      ...data,
      username: data.username.trim(),
      email: data.email.trim(),
      name: data.name.trim()
    };
    
    // Validation before submission
    if (normalizedData.password !== normalizedData.confirmPassword) {
      registerForm.setError("confirmPassword", {
        type: "manual",
        message: "Passwords do not match"
      });
      return;
    }
    
    if (normalizedData.password.length < 6) {
      registerForm.setError("password", {
        type: "manual",
        message: "Password must be at least 6 characters"
      });
      return;
    }
    
    console.log("Registration attempt for:", normalizedData.username);
    
    // Extract the confirmPassword field before submitting
    const { confirmPassword, ...registrationData } = normalizedData;
    
    registerMutation.mutate(registrationData, {
      onSuccess: (user) => {
        console.log("Registration successful for:", user.username);
        
        // Show success animation
        setAuthSuccess(true);
        
        // Set a session storage flag to indicate this is a new user
        // This will be used to automatically show the profile setup dialog
        sessionStorage.setItem('newUser', 'true');
        
        // Clear form
        registerForm.reset();
        
        // The auth context will automatically redirect to "/" after successful registration
      },
      onError: (error) => {
        console.error("Registration error:", error.message);
        
        // Handle specific error cases
        if (error.message.includes("Username already exists")) {
          registerForm.setError("username", {
            type: "manual",
            message: "Username already exists, please choose another one"
          });
        } else if (error.message.includes("Username must be between")) {
          registerForm.setError("username", {
            type: "manual",
            message: "Username must be between 3 and 30 characters"
          });
        } else if (error.message.includes("Password must be")) {
          registerForm.setError("password", {
            type: "manual",
            message: "Password must be at least 6 characters"
          });
        } else if (error.message.includes("Email")) {
          registerForm.setError("email", {
            type: "manual",
            message: "Please enter a valid email address"
          });
        } else {
          // Only set form error for errors that aren't field-specific
          setFormError(error.message);
        }
      }
    });
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-blue-50 via-gray-50 to-blue-100 bg-lego-pattern">
      {/* Full-screen success animation */}
      {authSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white bg-opacity-90">
          <div className="text-center">
            <LegoLoadingAnimation size="lg" text="Building your LEGO world..." />
            <p className="mt-4 text-lg font-medium text-primary">Connecting to BrickTrax...</p>
          </div>
        </div>
      )}
      
      {/* Centered Form Section */}
      <div className="w-full mx-auto max-w-md flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full bg-white p-8 rounded-lg shadow-md">
          <div className="flex items-center justify-center mb-8">
            <Building2 className="h-10 w-10 text-primary mr-2" />
            <h1 className="text-3xl font-bold">BrickTrax</h1>
          </div>

          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
            </TabsList>
            
            {formError && (
              <div className="mt-4 p-3 bg-destructive/15 border border-destructive/30 text-destructive rounded-md text-sm">
                Error: {formError}
              </div>
            )}

            {/* Login Form */}
            <TabsContent value="login">
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold">Welcome back</h2>
                  <p className="text-muted-foreground mt-2">
                    Sign in to your account to continue
                  </p>
                </div>

                <Form {...loginForm}>
                  <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                    <FormField
                      control={loginForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Username</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <User className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground/60" />
                              <Input 
                                placeholder="Enter your username" 
                                className="pl-10 border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-200" 
                                {...field} 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={loginForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground/60" />
                              <Input 
                                type="password" 
                                placeholder="Enter your password" 
                                className="pl-10 border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-200" 
                                {...field} 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      className="w-full bg-primary hover:bg-primary/90 text-white font-medium py-2 h-11"
                      disabled={loginMutation.isPending}
                    >
                      {loginMutation.isPending ? (
                        <div className="w-full flex justify-center items-center space-x-2">
                          <LegoLoadingAnimation size="sm" />
                          <span>Connecting...</span>
                        </div>
                      ) : (
                        "Sign In"
                      )}
                    </Button>
                  </form>
                </Form>
              </div>
            </TabsContent>

            {/* Register Form */}
            <TabsContent value="register">
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold">Create your account</h2>
                  <p className="text-muted-foreground mt-2">
                    Join BrickTrax to track your LEGO collection
                  </p>
                </div>

                <Form {...registerForm}>
                  <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
                    <FormField
                      control={registerForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <User className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground/60" />
                              <Input 
                                placeholder="Enter your full name" 
                                className="pl-10 border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-200" 
                                {...field} 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={registerForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Username</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <User className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground/60" />
                              <Input 
                                placeholder="Choose a username" 
                                className="pl-10 border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-200" 
                                onChange={(e) => {
                                  resetFormError();
                                  field.onChange(e);
                                }}
                                value={field.value}
                                name={field.name}
                                onBlur={field.onBlur}
                                ref={field.ref}
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={registerForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input 
                              type="email" 
                              placeholder="Enter your email" 
                              className="border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-200"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={registerForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground/60" />
                              <Input 
                                type="password" 
                                placeholder="Create a password" 
                                className="pl-10 border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-200" 
                                {...field} 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={registerForm.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Confirm Password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground/60" />
                              <Input 
                                type="password" 
                                placeholder="Confirm your password" 
                                className="pl-10 border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-200" 
                                {...field} 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      className="w-full bg-primary hover:bg-primary/90 text-white font-medium py-2 h-11"
                      disabled={registerMutation.isPending}
                    >
                      {registerMutation.isPending ? (
                        <div className="w-full flex justify-center items-center space-x-2">
                          <LegoLoadingAnimation size="sm" />
                          <span>Building your account...</span>
                        </div>
                      ) : (
                        "Create Account"
                      )}
                    </Button>
                  </form>
                </Form>
              </div>
            </TabsContent>
          </Tabs>
        </div>
        {/* App Description */}
        <div className="mt-6 text-center text-sm text-muted-foreground">
          <p>BrickTrax helps LEGO collectors track, manage, and maximize the value of their collection.</p>
        </div>
      </div>
    </div>
  );
}