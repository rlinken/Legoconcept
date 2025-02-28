import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, AlertCircle, ExternalLink, Database } from "lucide-react";
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface ApiStatus {
  connected: boolean;
  lastChecked: Date | null;
  loading: boolean;
}

type ApiName = 'bricklink' | 'rebrickable' | 'ebay' | 'brickset';

export function ApiIntegrationInfo() {
  const { toast } = useToast();
  
  // State to track API statuses
  const [apiStatuses, setApiStatuses] = useState<Record<ApiName, ApiStatus>>({
    bricklink: { connected: false, lastChecked: null, loading: false },
    rebrickable: { connected: false, lastChecked: null, loading: false },
    ebay: { connected: false, lastChecked: null, loading: false },
    brickset: { connected: false, lastChecked: null, loading: false },
  });
  
  // Function to test an API connection
  const testApiConnection = async (apiName: ApiName) => {
    try {
      // Update status to loading
      setApiStatuses(prev => ({
        ...prev,
        [apiName]: { ...prev[apiName], loading: true }
      }));
      
      // Call the API test endpoint
      const response = await apiRequest('GET', `/api/integrations/${apiName}/test`);
      const data = await response.json();
      
      // Update the status based on response
      setApiStatuses(prev => ({
        ...prev,
        [apiName]: { 
          connected: data.success, 
          lastChecked: new Date(), 
          loading: false 
        }
      }));
      
      // Show toast with success message
      toast({
        title: `${apiName.charAt(0).toUpperCase() + apiName.slice(1)} API Test`,
        description: data.success ? 'Connection successful' : 'Connection failed',
        variant: data.success ? 'default' : 'destructive',
      });
      
      return data;
    } catch (error) {
      // Update status on error
      setApiStatuses(prev => ({
        ...prev,
        [apiName]: { 
          connected: false, 
          lastChecked: new Date(), 
          loading: false 
        }
      }));
      
      // Show error toast
      toast({
        title: `${apiName.charAt(0).toUpperCase() + apiName.slice(1)} API Test Failed`,
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
      
      throw error;
    }
  };
  
  // API test mutations for each service
  const bricklinkMutation = useMutation({
    mutationFn: () => testApiConnection('bricklink'),
  });
  
  const rebrickableMutation = useMutation({
    mutationFn: () => testApiConnection('rebrickable'),
  });
  
  const ebayMutation = useMutation({
    mutationFn: () => testApiConnection('ebay'),
  });
  
  const bricksetMutation = useMutation({
    mutationFn: () => testApiConnection('brickset'),
  });
  
  // Information about each API service
  const apiInfo = [
    {
      name: 'bricklink',
      title: 'BrickLink',
      description: 'Primary source for current market values and historical price trends.',
      icon: <div className="flex h-5 w-5 items-center justify-center bg-blue-500 text-white text-xs font-bold rounded">BL</div>,
      url: 'https://www.bricklink.com/',
      testMutation: bricklinkMutation,
    },
    {
      name: 'rebrickable',
      title: 'Rebrickable',
      description: 'Used for set data, piece counts, themes, and part information.',
      icon: <div className="flex h-5 w-5 items-center justify-center bg-green-500 text-white text-xs font-bold rounded">R</div>,
      url: 'https://rebrickable.com/',
      testMutation: rebrickableMutation,
    },
    {
      name: 'ebay',
      title: 'eBay',
      description: 'Secondary market price data and recent sales information.',
      icon: <div className="flex h-5 w-5 items-center justify-center bg-[#e53238] text-white text-xs font-bold rounded">eB</div>,
      url: 'https://www.ebay.com/',
      testMutation: ebayMutation,
    },
    {
      name: 'brickset',
      title: 'Brickset',
      description: 'Additional set details and retirement status tracking.',
      icon: <div className="flex h-5 w-5 items-center justify-center bg-orange-500 text-white text-xs font-bold rounded">BS</div>,
      url: 'https://brickset.com/',
      testMutation: bricksetMutation,
    },
  ];
  
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span>Marketplace API Integrations</span>
          <Badge variant="outline" className="ml-2">BETA</Badge>
        </CardTitle>
        <CardDescription>
          Our platform integrates with multiple services to provide accurate price data and set information
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        {apiInfo.map((api) => (
          <div key={api.name} className="flex items-start gap-3 p-3 rounded-lg border">
            <div>
              {api.icon}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">{api.title}</h4>
                {apiStatuses[api.name as ApiName].connected ? (
                  <Badge className="bg-green-500">Connected</Badge>
                ) : (
                  <Badge variant="outline">Not Verified</Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-1">{api.description}</p>
              
              <div className="flex items-center justify-between mt-3">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => api.testMutation.mutate()}
                  disabled={api.testMutation.isPending}
                >
                  {api.testMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                      Testing...
                    </>
                  ) : apiStatuses[api.name as ApiName].connected ? (
                    <>
                      <CheckCircle className="mr-2 h-3 w-3" />
                      Verify Again
                    </>
                  ) : (
                    <>
                      <AlertCircle className="mr-2 h-3 w-3" />
                      Test Connection
                    </>
                  )}
                </Button>
                
                <a 
                  href={api.url} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-xs flex items-center text-blue-500 hover:underline"
                >
                  Visit site
                  <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
      <CardFooter className="border-t pt-3 text-xs text-muted-foreground">
        <div>
          Price data is aggregated from multiple sources to ensure accuracy. Updates occur hourly.
        </div>
      </CardFooter>
    </Card>
  );
}