import React from 'react';
import { 
  Alert,
  AlertTitle,
  AlertDescription
} from "@/components/ui/alert";
import { InfoIcon } from "lucide-react";

export function ApiIntegrationInfo() {
  return (
    <Alert className="bg-background border-border">
      <InfoIcon className="h-4 w-4 mt-1" />
      <AlertTitle className="font-medium">API Integrations</AlertTitle>
      <AlertDescription className="text-sm mt-2">
        <p className="mb-2">
          The following external APIs are being integrated to provide 
          real-time price tracking and marketplace data:
        </p>
        
        <ul className="space-y-1 list-disc pl-5 mb-2">
          <li><strong>BrickLink API:</strong> Primary source for current market values and historical price trends</li>
          <li><strong>Rebrickable API:</strong> Comprehensive set data, relationship between sets and parts</li>
          <li><strong>eBay API:</strong> Secondary source for current prices and sales volume</li>
          <li><strong>StockX API:</strong> Market structure model for bidding and asking prices</li>
          <li><strong>Brickset API:</strong> Additional set information and retirement status</li>
        </ul>
        
        <p className="text-xs text-muted-foreground">
          The platform automatically updates set values daily and tracks market trends to provide
          the most accurate investment insights.
        </p>
      </AlertDescription>
    </Alert>
  );
}