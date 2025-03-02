import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { CreditCard, Info, MessageCircle, Shield, ShieldCheck, HelpCircle, Truck, RefreshCcw, AlertCircle } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export function PaymentHelpCard() {
  return (
    <div className="space-y-6">
      {/* Test Payment Card */}
      <Card className="mt-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center text-primary">
            <CreditCard className="h-4 w-4 mr-2" />
            Test Payment Information
          </CardTitle>
          <CardDescription>
            Use these details to test the payment functionality
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm space-y-4">
          <div className="space-y-2">
            <h4 className="font-medium flex items-center">
              <Info className="h-3 w-3 mr-1 text-blue-600" />
              Test Card Numbers
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-neutral-700">
              <div className="flex justify-between border p-2 rounded-md">
                <span>Visa (Success):</span>
                <code className="font-mono bg-neutral-100 px-1">4242 4242 4242 4242</code>
              </div>
              <div className="flex justify-between border p-2 rounded-md">
                <span>Visa (Decline):</span>
                <code className="font-mono bg-neutral-100 px-1">4000 0000 0000 0002</code>
              </div>
              <div className="flex justify-between border p-2 rounded-md">
                <span>Mastercard:</span>
                <code className="font-mono bg-neutral-100 px-1">5555 5555 5555 4444</code>
              </div>
              <div className="flex justify-between border p-2 rounded-md">
                <span>Amex:</span>
                <code className="font-mono bg-neutral-100 px-1">3782 822463 10005</code>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium">Other Test Details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-neutral-700">
              <div className="flex justify-between border p-2 rounded-md">
                <span>Expiry Date:</span>
                <span className="font-mono">Any future date</span>
              </div>
              <div className="flex justify-between border p-2 rounded-md">
                <span>CVC:</span>
                <span className="font-mono">Any 3 digits</span>
              </div>
              <div className="flex justify-between border p-2 rounded-md">
                <span>ZIP:</span>
                <span className="font-mono">Any 5 digits</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Help Center Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center text-primary">
            <HelpCircle className="h-4 w-4 mr-2" />
            Help Center
          </CardTitle>
          <CardDescription>
            Frequently asked questions about buying and selling LEGO sets
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm">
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
                  <Truck className="h-4 w-4 mr-2 text-blue-600" />
                  How does shipping work?
                </div>
              </AccordionTrigger>
              <AccordionContent className="text-neutral-600">
                <p className="mb-2">Sellers are responsible for shipping the item to you. Here's how it works:</p>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>After purchase, the seller has 2 business days to ship the item</li>
                  <li>You'll receive tracking information once the item is shipped</li>
                  <li>Most items arrive within 5-7 business days within the US</li>
                  <li>International shipping typically takes 10-21 days</li>
                </ol>
                <p className="mt-2">Shipping costs are included in the listing price unless otherwise specified.</p>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="item-3">
              <AccordionTrigger className="font-medium">
                <div className="flex items-center">
                  <RefreshCcw className="h-4 w-4 mr-2 text-amber-600" />
                  What is the return policy?
                </div>
              </AccordionTrigger>
              <AccordionContent className="text-neutral-600">
                <p className="mb-2">Our return policy is designed to be fair to both buyers and sellers:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>You have 3 days after delivery to inspect your item</li>
                  <li>Returns are accepted if the item doesn't match the description</li>
                  <li>All returns must be in the same condition as received</li>
                  <li>Return shipping is covered by the buyer unless the item was misrepresented</li>
                </ul>
                <p className="mt-2 text-neutral-500 italic">Note: Opened LEGO sets cannot be returned unless they were significantly misrepresented or are missing critical components.</p>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="item-4">
              <AccordionTrigger className="font-medium">
                <div className="flex items-center">
                  <AlertCircle className="h-4 w-4 mr-2 text-red-600" />
                  How do I report a problem?
                </div>
              </AccordionTrigger>
              <AccordionContent className="text-neutral-600">
                <p className="mb-2">If you encounter an issue with your purchase:</p>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>First, try to resolve it directly with the seller via our messaging system</li>
                  <li>If you can't reach a resolution, open a case within 3 days of delivery</li>
                  <li>Provide photos and a detailed description of the issue</li>
                  <li>Our support team will review the case within 24-48 hours</li>
                </ol>
                <p className="mt-2">BrickTrax will mediate and can issue a refund if the item doesn't match the description or has undisclosed issues.</p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
        <CardFooter className="flex justify-center pt-2 border-t">
          <Button variant="outline" size="sm" className="text-primary">
            <MessageCircle className="h-4 w-4 mr-2" />
            Contact Support
          </Button>
        </CardFooter>
      </Card>

      {/* Seller Verification Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center text-primary">
            <Shield className="h-4 w-4 mr-2" />
            Seller Verification Program
          </CardTitle>
          <CardDescription>
            Understanding seller badges and protection levels
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm space-y-4">
          <div className="space-y-3">
            <div className="flex items-center">
              <div className="h-6 w-6 rounded-full bg-green-600 text-white flex items-center justify-center mr-3 text-xs font-bold">A+</div>
              <div>
                <h4 className="font-medium">Verified Expert Seller</h4>
                <p className="text-xs text-neutral-500">Top-tier sellers with 50+ completed transactions and 4.8+ star rating</p>
              </div>
            </div>
            <Separator />
            <div className="flex items-center">
              <div className="h-6 w-6 rounded-full bg-blue-600 text-white flex items-center justify-center mr-3 text-xs font-bold">A</div>
              <div>
                <h4 className="font-medium">Trusted Seller</h4>
                <p className="text-xs text-neutral-500">Established sellers with 20+ completed transactions and 4.5+ star rating</p>
              </div>
            </div>
            <Separator />
            <div className="flex items-center">
              <div className="h-6 w-6 rounded-full bg-amber-500 text-white flex items-center justify-center mr-3 text-xs font-bold">B</div>
              <div>
                <h4 className="font-medium">Verified Seller</h4>
                <p className="text-xs text-neutral-500">ID-verified sellers with 5+ completed transactions</p>
              </div>
            </div>
            <Separator />
            <div className="flex items-center">
              <div className="h-6 w-6 rounded-full bg-neutral-400 text-white flex items-center justify-center mr-3 text-xs font-bold">C</div>
              <div>
                <h4 className="font-medium">New Seller</h4>
                <p className="text-xs text-neutral-500">New to the platform with fewer than 5 completed sales</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}