import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { User } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle, Loader2, Upload, Eye, EyeOff, Shield } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";

// Form schema
const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50, "Name must be less than 50 characters"),
  username: z.string().min(3, "Username must be at least 3 characters").max(30, "Username must be less than 30 characters"),
  email: z.string().email("Please enter a valid email address"),
  bio: z.string().max(500, "Bio must be less than 500 characters").optional(),
  dreamLego: z.string().max(100, "Dream LEGO must be less than 100 characters").optional(),
  firstLego: z.string().max(100, "First LEGO must be less than 100 characters").optional(),
  avatarUrl: z.string().url("Must be a valid URL").optional(),
  // Privacy settings
  isPublicProfile: z.boolean().default(true),
  showCollection: z.boolean().default(true),
  showWatchlist: z.boolean().default(false),
  showBio: z.boolean().default(true),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfileEditor() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  
  // Fetch the current user data
  const { data: userData, isLoading: isLoadingUser, error: userError } = useQuery<User>({
    queryKey: ["/api/user"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/user");
      if (!res.ok) throw new Error("Failed to load user profile");
      return res.json();
    },
  });

  // Initialize avatar URL state from user data when it loads
  useEffect(() => {
    if (userData?.avatarUrl) {
      setAvatarUrl(userData.avatarUrl);
    }
  }, [userData]);

  // Prepare the form
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: userData?.name || "",
      username: userData?.username || "",
      email: userData?.email || "",
      bio: userData?.bio || "",
      dreamLego: userData?.dreamLego || "",
      firstLego: userData?.firstLego || "",
      avatarUrl: userData?.avatarUrl || "",
      // Privacy settings with defaults
      isPublicProfile: userData?.isPublicProfile ?? true,
      showCollection: userData?.showCollection ?? true,
      showWatchlist: userData?.showWatchlist ?? false,
      showBio: userData?.showBio ?? true,
    },
    // Update form values when user data is loaded
    values: userData ? {
      name: userData.name || "",
      username: userData.username || "",
      email: userData.email || "",
      bio: userData.bio || "",
      dreamLego: userData.dreamLego || "",
      firstLego: userData.firstLego || "",
      avatarUrl: userData.avatarUrl || "",
      // Privacy settings
      isPublicProfile: userData.isPublicProfile,
      showCollection: userData.showCollection,
      showWatchlist: userData.showWatchlist,
      showBio: userData.showBio,
    } : undefined,
  });

  // Check if user has admin privileges
  const isAdmin = userData?.isAdmin || false;
  
  // Username is no longer editable by anyone after initial setup
  const isUsernameEditable = false;

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormValues) => {
      const res = await apiRequest("PATCH", `/api/users/${userData?.id}`, data);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to update profile");
      }
      return res.json();
    },
    onSuccess: () => {
      // Invalidate queries to update the UI
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({
        title: "Profile updated",
        description: "Your profile has been updated successfully.",
      });
      setError(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update profile",
        description: error.message,
        variant: "destructive",
      });
      setError(error.message);
    },
  });

  // Handle form submission
  const onSubmit = (data: ProfileFormValues) => {
    // Prevent username changes from any user (including admins)
    if (data.username !== userData?.username) {
      setError("Username cannot be changed after initial setup.");
      toast({
        title: "Username change not allowed",
        description: "For security and consistency, usernames cannot be changed after account creation.",
        variant: "destructive",
      });
      return;
    }
    
    // Always use the existing username value
    updateProfileMutation.mutate({
      ...data,
      username: userData?.username || "" // Ensure we use the existing username
    });
  };

  if (isLoadingUser) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (userError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>
          Failed to load profile information. Please try again later.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Edit Profile</CardTitle>
        <CardDescription>
          Update your personal information and profile details.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Avatar upload */}
            <div className="flex flex-col items-center space-y-4 mb-4">
              <Avatar className="w-24 h-24">
                <AvatarImage src={avatarUrl || undefined} alt={userData?.name || "User"} />
                <AvatarFallback>{userData?.name ? userData.name.charAt(0).toUpperCase() : "U"}</AvatarFallback>
              </Avatar>
              
              <FormField
                control={form.control}
                name="avatarUrl"
                render={({ field }) => (
                  <FormItem className="w-full">
                    <FormLabel>Profile Picture</FormLabel>
                    <FormControl>
                      <div className="flex space-x-2">
                        <Input
                          placeholder="Enter image URL"
                          {...field}
                          value={field.value || ""}
                          onChange={(e) => {
                            field.onChange(e);
                            setAvatarUrl(e.target.value);
                          }}
                        />
                      </div>
                    </FormControl>
                    <FormDescription>
                      Enter a URL for your profile picture.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Your full name" {...field} />
                  </FormControl>
                  <FormDescription>
                    This is your display name visible to other users.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Your username" 
                      {...field} 
                      disabled={!isUsernameEditable}
                    />
                  </FormControl>
                  <FormDescription>
                    Username cannot be changed after initial account setup for security and consistency.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input 
                      type="email" 
                      placeholder="Your email address" 
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    Your email address is used for notifications and account recovery.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="bio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bio</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Tell us about yourself..." 
                      {...field} 
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormDescription>
                    A brief description about yourself and your LEGO interests.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="dreamLego"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dream LEGO Set</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Your dream LEGO set" 
                      {...field} 
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormDescription>
                    The LEGO set you dream of owning one day.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="firstLego"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>First LEGO Set</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Your first LEGO set" 
                      {...field} 
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormDescription>
                    The first LEGO set you ever owned.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Privacy Settings Section */}
            <div className="mt-8">
              <Separator />
              <div className="my-6">
                <h3 className="text-lg font-medium flex items-center mb-4">
                  <Shield className="mr-2 h-5 w-5" />
                  Privacy Settings
                </h3>
                <p className="text-sm text-muted-foreground mb-6">
                  Control who can see your profile information and collection details.
                </p>
                
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="isPublicProfile"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">
                            Public Profile
                          </FormLabel>
                          <FormDescription>
                            Make your profile visible to other BrickTrax users
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="showCollection"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">
                            Show Collection
                          </FormLabel>
                          <FormDescription>
                            Allow other users to view your LEGO collection
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            disabled={!form.watch("isPublicProfile")}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="showWatchlist"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">
                            Show Watchlist
                          </FormLabel>
                          <FormDescription>
                            Allow other users to see sets you're watching
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            disabled={!form.watch("isPublicProfile")}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="showBio"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">
                            Show Bio Information
                          </FormLabel>
                          <FormDescription>
                            Share your bio and personal details with others
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            disabled={!form.watch("isPublicProfile")}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>
            
            <Button 
              type="submit" 
              className="w-full" 
              disabled={updateProfileMutation.isPending}
            >
              {updateProfileMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
      <CardFooter className="flex justify-between text-sm text-muted-foreground">
        <p>Last updated: {new Date().toLocaleDateString()}</p>
      </CardFooter>
    </Card>
  );
}