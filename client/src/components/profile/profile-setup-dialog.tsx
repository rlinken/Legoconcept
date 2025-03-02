import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { User } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Camera } from "lucide-react";

// Profile update schema
const profileSchema = z.object({
  name: z.string().min(1, "Name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  bio: z.string().max(500, "Bio cannot exceed 500 characters").optional(),
  firstLego: z.string().max(100, "Cannot exceed 100 characters").optional(),
  dreamLego: z.string().max(100, "Cannot exceed 100 characters").optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface ProfileSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isNewUser?: boolean;
}

export function ProfileSetupDialog({
  open,
  onOpenChange,
  isNewUser = false,
}: ProfileSetupDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [imageUrl, setImageUrl] = useState<string>("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || "",
      username: user?.username || "",
      bio: user?.bio || "",
      firstLego: user?.firstLego || "",
      dreamLego: user?.dreamLego || "",
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormValues) => {
      // We're temporarily disabling image upload until database support is added
      if (imageFile) {
        setUploading(true);
        try {
          // Just simulate a delay for UI feedback
          await new Promise(resolve => setTimeout(resolve, 500));
          
          // Show a toast explaining that this feature is disabled
          toast({
            title: "Image upload disabled",
            description: "Profile images are temporarily disabled while we upgrade our storage system.",
          });
        } catch (error) {
          console.error("Error handling image:", error);
          toast({
            title: "Processing failed",
            description: "Failed to process image. This feature is temporarily disabled.",
            variant: "destructive",
          });
        } finally {
          setUploading(false);
        }
      }

      // Update user profile
      const response = await apiRequest("PATCH", `/api/user/${user?.id}`, data);
      const updatedUser = await response.json();
      return updatedUser;
    },
    onSuccess: (updatedUser: User) => {
      queryClient.setQueryData(["/api/user"], updatedUser);
      toast({
        title: "Profile updated",
        description: "Your profile has been successfully updated.",
      });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update profile.",
        variant: "destructive",
      });
    },
  });

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setImageFile(file);
      const imageUrl = URL.createObjectURL(file);
      setImageUrl(imageUrl);
    }
  };

  const onSubmit = (data: ProfileFormValues) => {
    updateProfileMutation.mutate(data);
  };

  // Generate avatar initials from name or username
  const getInitials = () => {
    if (form.watch("name")) {
      return form.watch("name").split(" ")[0].charAt(0).toUpperCase();
    }
    return form.watch("username").charAt(0).toUpperCase();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isNewUser ? "Complete Your Profile" : "Edit Profile"}
          </DialogTitle>
          <DialogDescription>
            {isNewUser
              ? "Welcome to BrickTrax! Let's set up your profile to get started."
              : "Make changes to your profile here."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-6 py-4"
          >
            {/* Profile Image */}
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="relative">
                <Avatar className="h-24 w-24">
                  <AvatarImage
                    src={imageUrl || ""}
                    alt="Profile"
                  />
                  <AvatarFallback className="text-2xl">
                    {getInitials()}
                  </AvatarFallback>
                </Avatar>
                <label
                  htmlFor="profileImage"
                  className="absolute bottom-0 right-0 rounded-full bg-primary p-1.5 text-white cursor-pointer hover:bg-primary/90 transition-colors"
                >
                  <Camera className="h-4 w-4" />
                  <input
                    id="profileImage"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageChange}
                  />
                </label>
              </div>
              <FormDescription>
                {imageFile ? imageFile.name : "Click the camera to upload a profile picture"}
              </FormDescription>
            </div>

            {/* Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="John Doe" {...field} />
                  </FormControl>
                  <FormDescription>
                    This is your display name.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Username - Disabled after initial setup */}
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="johndoe" 
                      disabled={user?.username ? true : false}
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    {user?.username 
                      ? "Username cannot be changed after initial setup." 
                      : "This is your unique username on BrickTrack."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Bio */}
            <FormField
              control={form.control}
              name="bio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>About Me</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Tell us about yourself and your LEGO passion..." 
                      className="min-h-[100px]" 
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    Share your LEGO journey with the community.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* First LEGO Set */}
            <FormField
              control={form.control}
              name="firstLego"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>My First LEGO Set</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="What was your first LEGO set?" 
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    Everyone remembers their first LEGO set!
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Dream LEGO Set */}
            <FormField
              control={form.control}
              name="dreamLego"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dream LEGO Set</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="What's your dream LEGO set to own?" 
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    Which set are you saving up for or hoping to find?
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              {!isNewUser && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="mr-2"
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                disabled={updateProfileMutation.isPending || uploading}
              >
                {updateProfileMutation.isPending || uploading
                  ? "Saving..."
                  : isNewUser
                  ? "Complete Setup"
                  : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}