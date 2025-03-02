import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { CreditCard, Info } from "lucide-react";

export function PaymentHelpCard() {
  return (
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
  );
}