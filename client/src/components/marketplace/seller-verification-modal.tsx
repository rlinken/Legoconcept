import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Check, ShieldCheck, Info, AlertCircle } from "lucide-react";

// Validation schema for seller verification form
const verificationFormSchema = z.object({
  // Personal information
  fullName: z.string().min(3, "Full name must be at least 3 characters"),
  dateOfBirth: z.string().refine((val) => {
    const date = new Date(val);
    const eighteenYearsAgo = new Date();
    eighteenYearsAgo.setFullYear(eighteenYearsAgo.getFullYear() - 18);
    return date <= eighteenYearsAgo;
  }, "You must be at least 18 years old"),
  
  // ID document
  documentType: z.enum(["passport", "drivers_license", "national_id"]),
  documentId: z.string().optional(),
  documentExpiry: z.string().optional(),
  identityDocumentUrl: z.string().min(1, "Please upload an identity document"),
  
  // Address information
  addressLine1: z.string().min(3, "Address must be at least 3 characters"),
  addressLine2: z.string().optional(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State/province is required"),
  postalCode: z.string().min(3, "Postal code is required"),
  country: z.string().min(2, "Country is required"),
  phone: z.string().optional(),
  addressDocumentUrl: z.string().min(1, "Please upload an address document"),
  
  // Inventory verification
  inventoryPhotoUrl: z.string().min(1, "Please upload an inventory photo"),
  
  // Agreement
  notes: z.string().optional(),
  agreeToTerms: z.boolean().refine((val) => val === true, {
    message: "You must agree to the terms and conditions",
  }),
});

type VerificationFormValues = z.infer<typeof verificationFormSchema>;

// Seller verification steps
const verificationSteps = [
  { id: "identity", title: "Identity", description: "Verify your identity" },
  { id: "address", title: "Address", description: "Confirm your address" },
  { id: "inventory", title: "Inventory", description: "Verify your inventory" },
  { id: "review", title: "Review", description: "Review and submit" },
];

export function SellerVerificationModal({ isOpen, onClose, onSuccess }: { 
  isOpen: boolean, 
  onClose: () => void,
  onSuccess?: () => void
}) {
  const [currentStep, setCurrentStep] = useState("identity");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();

  // Create form
  const form = useForm<VerificationFormValues>({
    resolver: zodResolver(verificationFormSchema),
    defaultValues: {
      fullName: "",
      dateOfBirth: "",
      documentType: "passport",
      documentId: "",
      documentExpiry: "",
      identityDocumentUrl: "",
      addressLine1: "",
      addressLine2: "",
      city: "",
      state: "",
      postalCode: "",
      country: "",
      phone: "",
      addressDocumentUrl: "",
      inventoryPhotoUrl: "",
      notes: "",
      agreeToTerms: false,
    },
  });

  // Handle file uploads (would normally connect to file storage)
  const handleFileUpload = (
    fieldName: keyof VerificationFormValues,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // In a real app, this would upload to cloud storage
    // and return a URL. For now, we'll use a fake URL.
    const fakeUrl = `https://storage.bricktrax.com/uploads/${fieldName}_${Date.now()}_${file.name}`;
    form.setValue(fieldName, fakeUrl);
    
    toast({
      title: "File uploaded",
      description: `${file.name} has been uploaded successfully.`,
    });
  };

  // Navigate to next step
  const goToNextStep = async () => {
    const currentIndex = verificationSteps.findIndex((step) => step.id === currentStep);
    if (currentIndex < verificationSteps.length - 1) {
      // Validate current step before proceeding
      let fieldsToValidate: (keyof VerificationFormValues)[] = [];
      
      switch (currentStep) {
        case "identity":
          fieldsToValidate = ["fullName", "dateOfBirth", "documentType", "identityDocumentUrl"];
          break;
        case "address":
          fieldsToValidate = ["addressLine1", "city", "state", "postalCode", "country", "addressDocumentUrl"];
          break;
        case "inventory":
          fieldsToValidate = ["inventoryPhotoUrl"];
          break;
      }
      
      const result = await form.trigger(fieldsToValidate as any);
      if (!result) return;
      
      setCurrentStep(verificationSteps[currentIndex + 1].id);
    }
  };

  // Navigate to previous step
  const goToPreviousStep = () => {
    const currentIndex = verificationSteps.findIndex((step) => step.id === currentStep);
    if (currentIndex > 0) {
      setCurrentStep(verificationSteps[currentIndex - 1].id);
    }
  };

  // Submit the verification form
  const onSubmit = async (data: VerificationFormValues) => {
    setIsSubmitting(true);
    
    try {
      // Format the data for the API
      const formattedData = {
        fullName: data.fullName,
        dateOfBirth: data.dateOfBirth,
        documentType: data.documentType,
        documentId: data.documentId,
        documentExpiry: data.documentExpiry,
        identityDocumentUrl: data.identityDocumentUrl,
        inventoryPhotoUrl: data.inventoryPhotoUrl,
        notes: data.notes,
        address: {
          line1: data.addressLine1,
          line2: data.addressLine2,
          city: data.city,
          state: data.state,
          postalCode: data.postalCode,
          country: data.country,
          phone: data.phone,
        },
      };
      
      // Submit to the API
      await apiRequest(
        "POST",
        "/api/verification",
        formattedData
      );
      
      toast({
        title: "Verification submitted",
        description: "Your seller verification has been submitted for review. You'll be notified once it's approved.",
      });
      
      // Invalidate queries to refresh the data
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      
      // Close the modal
      if (onSuccess) onSuccess();
      onClose();
      
    } catch (error) {
      console.error("Error submitting verification:", error);
      toast({
        title: "Error",
        description: "There was an error submitting your verification. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Become a Verified Seller
          </DialogTitle>
          <DialogDescription>
            Complete the verification process to list your LEGO sets in the marketplace.
          </DialogDescription>
        </DialogHeader>
        
        {/* Step indicator */}
        <div className="flex justify-between mb-4 px-1 flex-shrink-0">
          {verificationSteps.map((step, i) => (
            <div key={step.id} className="flex flex-col items-center">
              <div 
                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 mb-1
                  ${currentStep === step.id 
                    ? "border-primary bg-primary text-white" 
                    : "border-slate-300 text-slate-500"}`}
              >
                {i + 1}
              </div>
              <div className="text-xs font-medium">{step.title}</div>
            </div>
          ))}
        </div>
        
        <ScrollArea className="flex-1 px-1 h-[60vh] md:h-[60vh]">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Identity Verification Step */}
              {currentStep === "identity" && (
                <div className="space-y-4 pb-6">
                  <div className="flex items-center gap-2 text-amber-600 bg-amber-50 p-3 rounded-md">
                    <Info className="h-5 w-5" />
                    <p className="text-sm">We need to verify your identity to ensure the safety and trust of our marketplace. Your information is stored securely.</p>
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="fullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Legal Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Smith" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="dateOfBirth"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date of Birth</FormLabel>
                        <FormControl>
                          <Input 
                            type="date" 
                            max={format(new Date(new Date().setFullYear(new Date().getFullYear() - 18)), "yyyy-MM-dd")}
                            {...field} 
                          />
                        </FormControl>
                        <FormDescription>You must be at least 18 years old to sell on our platform</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="documentType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>ID Document Type</FormLabel>
                          <Select 
                            onValueChange={field.onChange} 
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select ID type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="passport">Passport</SelectItem>
                              <SelectItem value="drivers_license">Driver's License</SelectItem>
                              <SelectItem value="national_id">National ID</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="documentId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Document Number (Optional)</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Leave empty if submitting photo ID" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="documentExpiry"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Document Expiry Date (Optional)</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} placeholder="Leave empty if not applicable" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="identityDocumentUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Upload ID Document</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-2">
                            <Input 
                              type="file" 
                              accept="image/*,.pdf" 
                              onChange={(e) => handleFileUpload("identityDocumentUrl", e)}
                            />
                            {field.value && <Check className="h-5 w-5 text-green-500" />}
                          </div>
                        </FormControl>
                        <FormDescription>
                          Upload a clear photo of your ID document. We accept .jpg, .png, or .pdf files.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
              
              {/* Address Verification Step */}
              {currentStep === "address" && (
                <div className="space-y-4 pb-6">
                  <div className="flex items-center gap-2 text-amber-600 bg-amber-50 p-3 rounded-md">
                    <Info className="h-5 w-5" />
                    <p className="text-sm">Please provide your current residential address. This should match the address on your proof of address document.</p>
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="addressLine1"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address Line 1</FormLabel>
                        <FormControl>
                          <Input placeholder="123 Main St" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="addressLine2"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address Line 2 (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Apt 4B" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State/Province</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="postalCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Postal/ZIP Code</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number (Optional)</FormLabel>
                        <FormControl>
                          <Input type="tel" placeholder="+1 (123) 456-7890" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="addressDocumentUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Proof of Address Document</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-2">
                            <Input 
                              type="file" 
                              accept="image/*,.pdf" 
                              onChange={(e) => handleFileUpload("addressDocumentUrl", e)}
                            />
                            {field.value && <Check className="h-5 w-5 text-green-500" />}
                          </div>
                        </FormControl>
                        <FormDescription>
                          Upload a utility bill, bank statement, or government document that shows your name and address. 
                          Document should be less than 3 months old.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
              
              {/* Inventory Verification Step */}
              {currentStep === "inventory" && (
                <div className="space-y-4 pb-6">
                  <div className="flex items-center gap-2 text-amber-600 bg-amber-50 p-3 rounded-md">
                    <Info className="h-5 w-5" />
                    <p className="text-sm">Please provide a photo of your LEGO inventory that you plan to sell. This helps us verify that you have the items you'll be listing.</p>
                  </div>
                  
                  <Card>
                    <CardHeader>
                      <CardTitle>Inventory Verification</CardTitle>
                      <CardDescription>
                        Upload a photo that clearly shows your LEGO collection or the specific sets you plan to sell.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <FormField
                        control={form.control}
                        name="inventoryPhotoUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <div className="flex items-center gap-2">
                                <Input 
                                  type="file" 
                                  accept="image/*" 
                                  onChange={(e) => handleFileUpload("inventoryPhotoUrl", e)}
                                />
                                {field.value && <Check className="h-5 w-5 text-green-500" />}
                              </div>
                            </FormControl>
                            <FormDescription>
                              For best results, take the photo in good lighting and make sure all sets are clearly visible.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </CardContent>
                    <CardFooter className="bg-slate-50 p-4">
                      <div className="text-sm text-slate-600">
                        <p className="font-medium mb-1">Tips for a good inventory photo:</p>
                        <ul className="list-disc list-inside space-y-1">
                          <li>Include set boxes or assembled sets in the frame</li>
                          <li>If possible, include a handwritten note with your username and the date</li>
                          <li>Ensure the photo is clear and well-lit</li>
                          <li>For multiple sets, arrange them so each one is visible</li>
                        </ul>
                      </div>
                    </CardFooter>
                  </Card>
                  
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Additional Notes (Optional)</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Any additional information about your inventory or special circumstances" 
                            className="min-h-[100px]"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
              
              {/* Review & Submit Step */}
              {currentStep === "review" && (
                <div className="space-y-4 pb-6">
                  <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-md">
                    <Info className="h-5 w-5" />
                    <p className="text-sm">Please review your information before submitting. Once submitted, it will be reviewed by our team within 1-3 business days.</p>
                  </div>
                  
                  <Tabs defaultValue="identity" className="w-full">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="identity">Identity</TabsTrigger>
                      <TabsTrigger value="address">Address</TabsTrigger>
                      <TabsTrigger value="inventory">Inventory</TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="identity" className="p-4 border rounded-md">
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <p className="text-sm font-medium text-slate-500">Full Name</p>
                            <p>{form.getValues("fullName")}</p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-500">Date of Birth</p>
                            <p>{form.getValues("dateOfBirth")}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <p className="text-sm font-medium text-slate-500">Document Type</p>
                            <p className="capitalize">{form.getValues("documentType")?.replace("_", " ")}</p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-500">Document Number</p>
                            <p>{form.getValues("documentId")}</p>
                          </div>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-500">Document Uploaded</p>
                          <p>{form.getValues("identityDocumentUrl") ? "✓ Document uploaded" : "No document uploaded"}</p>
                        </div>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="address" className="p-4 border rounded-md">
                      <div className="space-y-2">
                        <div>
                          <p className="text-sm font-medium text-slate-500">Address</p>
                          <p>{form.getValues("addressLine1")}</p>
                          {form.getValues("addressLine2") && <p>{form.getValues("addressLine2")}</p>}
                          <p>
                            {form.getValues("city")}, {form.getValues("state")} {form.getValues("postalCode")}
                          </p>
                          <p>{form.getValues("country")}</p>
                        </div>
                        {form.getValues("phone") && (
                          <div>
                            <p className="text-sm font-medium text-slate-500">Phone</p>
                            <p>{form.getValues("phone")}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-slate-500">Proof of Address Document</p>
                          <p>{form.getValues("addressDocumentUrl") ? "✓ Document uploaded" : "No document uploaded"}</p>
                        </div>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="inventory" className="p-4 border rounded-md">
                      <div className="space-y-2">
                        <div>
                          <p className="text-sm font-medium text-slate-500">Inventory Photo</p>
                          <p>{form.getValues("inventoryPhotoUrl") ? "✓ Photo uploaded" : "No photo uploaded"}</p>
                        </div>
                        {form.getValues("notes") && (
                          <div>
                            <p className="text-sm font-medium text-slate-500">Additional Notes</p>
                            <p className="whitespace-pre-line">{form.getValues("notes")}</p>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>
                  
                  <FormField
                    control={form.control}
                    name="agreeToTerms"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                          <input
                            type="checkbox"
                            checked={field.value}
                            onChange={field.onChange}
                            className="h-4 w-4 mt-1"
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>I agree to the Terms and Conditions</FormLabel>
                          <FormDescription>
                            By checking this box, I confirm that all the information provided is accurate
                            and authentic. I understand that false information may result in account
                            suspension. I also agree to BrickTrax's Terms of Service and Seller Guidelines.
                          </FormDescription>
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </form>
          </Form>
        </ScrollArea>
        
        <DialogFooter className="flex flex-row justify-between mt-4 pt-4 border-t flex-shrink-0">
          {currentStep !== "identity" ? (
            <Button 
              type="button" 
              variant="outline" 
              onClick={goToPreviousStep}
              disabled={isSubmitting}
            >
              Back
            </Button>
          ) : (
            <div></div> // Empty div to maintain layout
          )}
          
          {currentStep !== "review" ? (
            <Button type="button" onClick={goToNextStep}>
              Continue
            </Button>
          ) : (
            <Button 
              type="button" 
              onClick={form.handleSubmit(onSubmit)}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Verification"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}