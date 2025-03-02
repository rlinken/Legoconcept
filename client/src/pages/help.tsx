import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { MessageCircleQuestion, Mail, ArrowRight, Search, ShieldCheck, Package, Banknote, CreditCard, HelpCircle, Truck, RefreshCcw, AlertCircle, CheckCircle } from "lucide-react";
import { StartTourButton } from "@/components/onboarding/app-tour";

export default function HelpCenter() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("faq");
  
  return (
    <div className="container py-8">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-bold">Help Center</h1>
          <p className="text-muted-foreground mt-1">Find answers to common questions and get support</p>
        </div>
        <div className="w-full md:w-auto flex items-center">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search help articles..." 
              className="pl-8"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button className="ml-2 whitespace-nowrap">
            Search
          </Button>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Navigation</CardTitle>
            </CardHeader>
            <CardContent>
              <nav className="flex flex-col space-y-1">
                <Button 
                  variant={activeTab === "faq" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("faq")}
                >
                  <HelpCircle className="mr-2 h-4 w-4" />
                  Frequently Asked Questions
                </Button>
                <Button 
                  variant={activeTab === "buying" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("buying")}
                >
                  <CreditCard className="mr-2 h-4 w-4" />
                  Buying Guide
                </Button>
                <Button 
                  variant={activeTab === "selling" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("selling")}
                >
                  <Banknote className="mr-2 h-4 w-4" />
                  Selling Guide
                </Button>
                <Button 
                  variant={activeTab === "shipping" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("shipping")}
                >
                  <Truck className="mr-2 h-4 w-4" />
                  Shipping Information
                </Button>
                <Button 
                  variant={activeTab === "contact" ? "secondary" : "ghost"} 
                  className="justify-start" 
                  onClick={() => setActiveTab("contact")}
                >
                  <MessageCircleQuestion className="mr-2 h-4 w-4" />
                  Contact Support
                </Button>
              </nav>
            </CardContent>
          </Card>
          
          <Card className="mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center">
                <HelpCircle className="h-4 w-4 mr-2 text-primary" />
                Platform Tour
              </CardTitle>
              <CardDescription>
                New to BrickTrax? Take a guided tour
              </CardDescription>
            </CardHeader>
            <CardContent>
              <StartTourButton />
            </CardContent>
          </Card>
          
          <Card className="mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center">
                <Mail className="h-4 w-4 mr-2 text-primary" />
                Need direct help?
              </CardTitle>
              <CardDescription>
                Our support team is available 7 days a week
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full">
                Contact Support
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </div>
        
        <div className="md:col-span-3">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsContent value="faq" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>Frequently Asked Questions</CardTitle>
                  <CardDescription>
                    Find answers to the most common questions about using BrickTrax
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Accordion type="single" collapsible className="w-full">
                    <AccordionItem value="item-1">
                      <AccordionTrigger className="font-medium">
                        <div className="flex items-center">
                          <ShieldCheck className="h-4 w-4 mr-2 text-green-600" />
                          How is my payment protected?
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="text-neutral-600">
                        <p className="mb-2">BrickTrax uses Stripe as our payment processor to ensure secure transactions. When you purchase, your payment is held securely until:</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>You confirm receipt of your LEGO set in the condition described</li>
                          <li>The 3-day inspection period has passed without any issues reported</li>
                        </ul>
                        <p className="mt-2">All transactions include buyer protection against counterfeit items, missing pieces, or items significantly different from their description.</p>
                      </AccordionContent>
                    </AccordionItem>
                    
                    <AccordionItem value="item-2">
                      <AccordionTrigger className="font-medium">
                        <div className="flex items-center">
                          <Package className="h-4 w-4 mr-2 text-blue-600" />
                          What condition grades do you use for LEGO sets?
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="text-neutral-600">
                        <p className="mb-2">We use the following condition grades for LEGO sets:</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li><span className="font-medium">New/Sealed:</span> Factory sealed, never opened</li>
                          <li><span className="font-medium">Like New:</span> Complete with instructions and box, built once or never built</li>
                          <li><span className="font-medium">Excellent:</span> 99-100% complete, may be missing box or instructions</li>
                          <li><span className="font-medium">Good:</span> 95-98% complete, may have minor wear</li>
                          <li><span className="font-medium">Fair:</span> 90-95% complete, may have noticeable wear</li>
                          <li><span className="font-medium">Used:</span> Less than 90% complete, has visible wear or damage</li>
                        </ul>
                        <p className="mt-2">Sellers must accurately describe the condition of their sets, including any missing pieces or damage to the box or instructions.</p>
                      </AccordionContent>
                    </AccordionItem>
                    
                    <AccordionItem value="item-3">
                      <AccordionTrigger className="font-medium">
                        <div className="flex items-center">
                          <CreditCard className="h-4 w-4 mr-2 text-purple-600" />
                          What payment methods are accepted?
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="text-neutral-600">
                        <p className="mb-2">BrickTrax accepts the following payment methods:</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>Credit and debit cards (Visa, Mastercard, American Express, Discover)</li>
                          <li>Apple Pay (on supported devices)</li>
                          <li>Google Pay (on supported devices)</li>
                          <li>ACH direct debit (US only)</li>
                        </ul>
                        <p className="mt-2">All payments are processed securely through Stripe, a PCI-compliant payment processor.</p>
                      </AccordionContent>
                    </AccordionItem>
                    
                    <AccordionItem value="item-4">
                      <AccordionTrigger className="font-medium">
                        <div className="flex items-center">
                          <Truck className="h-4 w-4 mr-2 text-amber-600" />
                          How does shipping work?
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="text-neutral-600">
                        <p className="mb-2">Shipping on BrickTrax works as follows:</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>Sellers are responsible for shipping items to buyers within 3 business days of purchase</li>
                          <li>Sellers must provide tracking information through the platform</li>
                          <li>Shipping costs are determined by the seller and displayed on the listing</li>
                          <li>International shipping may include additional customs fees or taxes that the buyer is responsible for</li>
                        </ul>
                        <p className="mt-2">We recommend using tracked shipping methods and properly packaging LEGO sets to prevent damage during transit.</p>
                      </AccordionContent>
                    </AccordionItem>
                    
                    <AccordionItem value="item-5">
                      <AccordionTrigger className="font-medium">
                        <div className="flex items-center">
                          <RefreshCcw className="h-4 w-4 mr-2 text-red-600" />
                          What is the return policy?
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="text-neutral-600">
                        <p className="mb-2">Our return policy includes:</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>3-day inspection period after delivery to report any issues</li>
                          <li>Returns accepted for items significantly not as described, missing pieces, or damage</li>
                          <li>The buyer must provide clear photos or video evidence of any issues</li>
                          <li>Return shipping is paid by the seller for items not as described</li>
                          <li>Return shipping is paid by the buyer for buyer's remorse returns (if the seller accepts them)</li>
                        </ul>
                        <p className="mt-2">Individual sellers may have different policies regarding returns for buyer's remorse, but all sellers must accept returns for items not as described.</p>
                      </AccordionContent>
                    </AccordionItem>
                    
                    <AccordionItem value="item-6">
                      <AccordionTrigger className="font-medium">
                        <div className="flex items-center">
                          <AlertCircle className="h-4 w-4 mr-2 text-orange-600" />
                          How do I report counterfeit LEGO products?
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="text-neutral-600">
                        <p className="mb-2">BrickTrax has a zero-tolerance policy for counterfeit items. To report a counterfeit:</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>Use the "Report Item" button on the listing page</li>
                          <li>Select "Suspected Counterfeit" as the reason</li>
                          <li>Provide as much detail as possible about why you believe the item is counterfeit</li>
                          <li>Our moderation team will investigate and take appropriate action</li>
                        </ul>
                        <p className="mt-2">If you've purchased an item you suspect is counterfeit, contact support immediately with photos and we'll help resolve the issue.</p>
                      </AccordionContent>
                    </AccordionItem>
                    
                    <AccordionItem value="item-7">
                      <AccordionTrigger className="font-medium">
                        <div className="flex items-center">
                          <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                          How are LEGO sets authenticated?
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="text-neutral-600">
                        <p className="mb-2">We authenticate LEGO sets through several methods:</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>Sellers must provide clear photos of the set, box, instructions, and any unique identifiers</li>
                          <li>For high-value sets (over $500), we offer an optional authentication service</li>
                          <li>Our team of LEGO experts reviews reported listings and can request additional verification</li>
                          <li>We use the Rebrickable database to verify set information and piece counts</li>
                        </ul>
                        <p className="mt-2">Our buyer protection covers authentication issues, so you can buy with confidence knowing you're protected if an item turns out to be counterfeit.</p>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="buying" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>Buying Guide</CardTitle>
                  <CardDescription>
                    Learn how to safely purchase LEGO sets on BrickTrax
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-medium">Finding the Perfect Set</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Start your buying journey by exploring our marketplace.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Use the search bar to find specific sets by name or set number</li>
                        <li>Browse categories to discover sets by theme or type</li>
                        <li>Filter results by condition, price range, year released, and more</li>
                        <li>Save searches to get notified when new listings match your criteria</li>
                        <li>Add sets to your watchlist to track prices and availability</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">Evaluating Listings</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Ensure you're getting a quality product at a fair price.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Check the condition rating and read the full description</li>
                        <li>Review all photos to verify the set's condition</li>
                        <li>Look at the seller's rating and read past reviews</li>
                        <li>Compare the price to market value data (shown on listing pages)</li>
                        <li>Note the shipping costs and estimated delivery time</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">Completing Your Purchase</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Follow these steps for a secure transaction.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Add the item to your cart or use the "Buy Now" button</li>
                        <li>Enter your shipping address or select from saved addresses</li>
                        <li>Choose your preferred payment method</li>
                        <li>Review your order details before confirming</li>
                        <li>Your payment is held securely until you receive and approve the item</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">After Your Purchase</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Know what to expect after buying.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>The seller has 3 business days to ship your item</li>
                        <li>You'll receive tracking information once the item is shipped</li>
                        <li>Upon delivery, you have 3 days to inspect the item</li>
                        <li>If everything is as described, approve the order (or wait for automatic approval)</li>
                        <li>If there are issues, open a dispute through your order details page</li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="selling" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>Selling Guide</CardTitle>
                  <CardDescription>
                    Learn how to list and sell your LEGO sets successfully
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-medium">Creating a Listing</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Follow these steps to create an attractive, accurate listing.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Enter the set number to automatically import basic information</li>
                        <li>Select the appropriate condition category</li>
                        <li>Take clear photos from multiple angles (box, contents, any damage)</li>
                        <li>Write a detailed description noting any missing pieces or damage</li>
                        <li>Set a competitive price based on market value data</li>
                        <li>Specify shipping options and costs</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">Setting Up Your Seller Account</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Complete these steps to start selling successfully.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Verify your email and phone number</li>
                        <li>Complete your seller profile with a bio and profile picture</li>
                        <li>Connect your Stripe account to receive payments</li>
                        <li>Set up your shipping preferences and return policy</li>
                        <li>Enable notifications to stay updated on orders</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">After You Sell an Item</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Follow this process for smooth order fulfillment.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>You'll receive a notification when your item sells</li>
                        <li>Ship the item within 3 business days</li>
                        <li>Package the item securely to prevent damage</li>
                        <li>Enter tracking information in the order details</li>
                        <li>Funds are held securely until the buyer approves or the inspection period ends</li>
                        <li>Funds will be available in your Stripe account 1-2 business days after release</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">Fees and Payments</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Understand the cost structure when selling on BrickTrax.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>BrickTrax charges a 10% commission on successful sales</li>
                        <li>Stripe payment processing fee is 2.9% + $0.30 per transaction</li>
                        <li>There are no listing fees or monthly charges</li>
                        <li>You receive payouts through your connected Stripe account</li>
                        <li>The payment dashboard shows your earnings, pending payouts, and fees</li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="shipping" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>Shipping Information</CardTitle>
                  <CardDescription>
                    Guidelines for shipping and receiving LEGO sets
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-medium">Shipping Guidelines for Sellers</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Follow these best practices when shipping LEGO sets.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Ship items within 3 business days of receiving payment</li>
                        <li>Use appropriate packaging materials to protect LEGO boxes and pieces</li>
                        <li>For sealed sets, use box-in-box packaging with padding on all sides</li>
                        <li>For used sets, secure all pieces in ziplock bags to prevent loss</li>
                        <li>Include packing slip with order details and your seller information</li>
                        <li>Always use tracked shipping methods (required for seller protection)</li>
                        <li>Update tracking information promptly in the order details</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">Recommended Shipping Carriers</h3>
                      <p className="text-muted-foreground mt-1 mb-3">These carriers offer reliable service for LEGO shipments.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li><span className="font-medium">USPS:</span> Priority Mail for packages under 70 lbs, provides tracking and insurance</li>
                        <li><span className="font-medium">UPS:</span> Good for larger or heavier sets, offers reliable tracking</li>
                        <li><span className="font-medium">FedEx:</span> Offers various service levels and good tracking</li>
                        <li><span className="font-medium">DHL:</span> Recommended for international shipments</li>
                      </ul>
                      <p className="text-neutral-600 mt-3">Compare rates and delivery times to find the best option for each shipment.</p>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">International Shipping</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Important considerations for cross-border transactions.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Clearly state international shipping policies in your listings</li>
                        <li>Be aware of customs regulations for the destination country</li>
                        <li>Complete customs forms accurately to prevent delays</li>
                        <li>Inform buyers that they may be responsible for import duties or taxes</li>
                        <li>Use international tracked services with delivery confirmation</li>
                        <li>Allow extra time for international shipping (typically 1-3 weeks)</li>
                      </ul>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-lg font-medium">Shipping Insurance</h3>
                      <p className="text-muted-foreground mt-1 mb-3">Protect your shipments against loss or damage.</p>
                      <ul className="list-disc pl-5 space-y-2 text-neutral-600">
                        <li>Insurance is strongly recommended for all shipments</li>
                        <li>Many carriers offer basic coverage (typically up to $100) included in shipping cost</li>
                        <li>Purchase additional insurance for high-value sets</li>
                        <li>Keep all shipping receipts and proof of value until delivery is confirmed</li>
                        <li>In case of damage, buyer should take photos before opening the package further</li>
                        <li>File claims promptly if loss or damage occurs</li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="contact" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>Contact Support</CardTitle>
                  <CardDescription>
                    Get in touch with our support team for personalized assistance
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <h3 className="text-lg font-medium">Send us a message</h3>
                      <p className="text-muted-foreground">
                        Fill out the form to get help with your issue. We typically respond within 24 hours.
                      </p>
                      
                      <div className="space-y-3">
                        <div>
                          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                            Name
                          </label>
                          <Input id="name" placeholder="Your name" />
                        </div>
                        <div>
                          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                            Email
                          </label>
                          <Input id="email" type="email" placeholder="your.email@example.com" />
                        </div>
                        <div>
                          <label htmlFor="subject" className="block text-sm font-medium text-gray-700 mb-1">
                            Subject
                          </label>
                          <Input id="subject" placeholder="What is your issue about?" />
                        </div>
                        <div>
                          <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
                            Message
                          </label>
                          <textarea 
                            id="message" 
                            rows={5} 
                            className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                            placeholder="Please describe your issue in detail..."
                          ></textarea>
                        </div>
                        <Button className="w-full md:w-auto">
                          Submit Request
                        </Button>
                      </div>
                    </div>
                    
                    <div className="space-y-6">
                      <div>
                        <h3 className="text-lg font-medium">Support hours</h3>
                        <p className="text-muted-foreground mt-1">
                          Our support team is available to help during these hours:
                        </p>
                        <div className="mt-3 space-y-2">
                          <div className="flex justify-between">
                            <span>Monday - Friday:</span>
                            <span className="font-medium">9:00 AM - 8:00 PM EST</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Saturday - Sunday:</span>
                            <span className="font-medium">10:00 AM - 6:00 PM EST</span>
                          </div>
                        </div>
                      </div>
                      
                      <Separator />
                      
                      <div>
                        <h3 className="text-lg font-medium">Response times</h3>
                        <ul className="list-disc pl-5 mt-3 space-y-2 text-neutral-600">
                          <li>General inquiries: 24-48 hours</li>
                          <li>Order issues: 12-24 hours</li>
                          <li>Payment problems: 4-12 hours</li>
                          <li>Account security: 1-4 hours</li>
                        </ul>
                      </div>
                      
                      <Separator />
                      
                      <div>
                        <h3 className="text-lg font-medium">Emergency support</h3>
                        <p className="text-muted-foreground mt-1">
                          For urgent issues related to payments or account security, please use our emergency support line:
                        </p>
                        <p className="font-medium mt-2">(800) 555-1234</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Please only use emergency support for critical issues that require immediate attention.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}