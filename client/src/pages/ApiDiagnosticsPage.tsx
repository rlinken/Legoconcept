import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw, CheckCircle, XCircle, AlertTriangle, Info, ExternalLink } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface ApiStatus {
  dataAccuracy: {
    overall: 'excellent' | 'good' | 'poor' | 'critical';
    qualityDescription: string;
    recommendations: string[];
  };
  brickEconomy: {
    connected: boolean;
    message: string;
    apiKey: string;
    reliability: string;
  };
  brickLink: {
    connected: boolean;
    message: string;
    consumerKey: string;
    consumerSecret: string;
    tokenValue: string;
    tokenSecret: string;
    reliability: string;
  };
}

interface TestResult {
  endpoint: string;
  status: 'success' | 'error' | 'testing';
  message: string;
  responseTime?: number;
  sampleData?: any;
}

export default function ApiDiagnosticsPage() {
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const queryClient = useQueryClient();

  // Get API status
  const { data: apiStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery<ApiStatus>({
    queryKey: ['/api/pricing/status'],
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  // Test individual APIs
  const testBrickEconomyMutation = useMutation({
    mutationFn: () => apiRequest('/api/pricing/test-brick-economy'),
    onSuccess: (data) => {
      setTestResults(prev => [
        ...prev.filter(r => r.endpoint !== 'Brick Economy'),
        {
          endpoint: 'Brick Economy',
          status: 'success',
          message: 'Connection successful',
          sampleData: data.setData
        }
      ]);
    },
    onError: (error: any) => {
      setTestResults(prev => [
        ...prev.filter(r => r.endpoint !== 'Brick Economy'),
        {
          endpoint: 'Brick Economy',
          status: 'error',
          message: error.message || 'Connection failed'
        }
      ]);
    }
  });

  const testBrickLinkMutation = useMutation({
    mutationFn: () => apiRequest('/api/pricing/test-bricklink'),
    onSuccess: (data) => {
      setTestResults(prev => [
        ...prev.filter(r => r.endpoint !== 'BrickLink'),
        {
          endpoint: 'BrickLink',
          status: 'success',
          message: 'Connection successful',
          sampleData: data.priceData
        }
      ]);
    },
    onError: (error: any) => {
      setTestResults(prev => [
        ...prev.filter(r => r.endpoint !== 'BrickLink'),
        {
          endpoint: 'BrickLink',
          status: 'error',
          message: error.message || 'Connection failed'
        }
      ]);
    }
  });

  // Test specific set pricing
  const [testSetNumber, setTestSetNumber] = useState('75192');
  const testSetPricingMutation = useMutation({
    mutationFn: (setNumber: string) => apiRequest(`/api/pricing/sets/${setNumber}`),
    onSuccess: (data) => {
      setTestResults(prev => [
        ...prev.filter(r => r.endpoint !== `Set ${testSetNumber}`),
        {
          endpoint: `Set ${testSetNumber}`,
          status: 'success',
          message: `Pricing data retrieved successfully`,
          sampleData: {
            currentValue: data.currentValue,
            source: data.source,
            quality: data.quality
          }
        }
      ]);
    },
    onError: (error: any) => {
      setTestResults(prev => [
        ...prev.filter(r => r.endpoint !== `Set ${testSetNumber}`),
        {
          endpoint: `Set ${testSetNumber}`,
          status: 'error',
          message: error.message || 'Failed to get pricing data'
        }
      ]);
    }
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'excellent': return 'bg-green-500';
      case 'good': return 'bg-blue-500';
      case 'poor': return 'bg-yellow-500';
      case 'critical': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusIcon = (connected: boolean) => {
    return connected ? (
      <CheckCircle className="h-5 w-5 text-green-500" />
    ) : (
      <XCircle className="h-5 w-5 text-red-500" />
    );
  };

  const getQualityScore = (status: string) => {
    switch (status) {
      case 'excellent': return 100;
      case 'good': return 75;
      case 'poor': return 40;
      case 'critical': return 10;
      default: return 0;
    }
  };

  const runAllTests = async () => {
    setTestResults([]);
    testBrickEconomyMutation.mutate();
    testBrickLinkMutation.mutate();
    testSetPricingMutation.mutate(testSetNumber);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">API Connection Diagnostics</h1>
          <p className="text-muted-foreground">
            Monitor data accuracy and API connection health in real-time
          </p>
        </div>
        <Button
          onClick={() => {
            refetchStatus();
            queryClient.invalidateQueries({ queryKey: ['/api/pricing'] });
          }}
          disabled={statusLoading}
          className="flex items-center gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${statusLoading ? 'animate-spin' : ''}`} />
          Refresh Status
        </Button>
      </div>

      {apiStatus && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Overall Data Quality */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${getStatusColor(apiStatus.dataAccuracy.overall)}`} />
                Data Quality
              </CardTitle>
              <CardDescription>Overall data accuracy assessment</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Quality Score</span>
                    <span>{getQualityScore(apiStatus.dataAccuracy.overall)}%</span>
                  </div>
                  <Progress value={getQualityScore(apiStatus.dataAccuracy.overall)} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {apiStatus.dataAccuracy.qualityDescription}
                </p>
                {apiStatus.dataAccuracy.recommendations.length > 0 && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Recommendations</AlertTitle>
                    <AlertDescription>
                      <ul className="list-disc list-inside space-y-1 mt-2">
                        {apiStatus.dataAccuracy.recommendations.map((rec, index) => (
                          <li key={index} className="text-sm">{rec}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </CardContent>
          </Card>

          {/* BrickLink Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {getStatusIcon(apiStatus.brickLink.connected)}
                BrickLink API
              </CardTitle>
              <CardDescription>{apiStatus.brickLink.reliability}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm">Status:</span>
                  <Badge variant={apiStatus.brickLink.connected ? 'default' : 'destructive'}>
                    {apiStatus.brickLink.connected ? 'Connected' : 'Disconnected'}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>Consumer Key: {apiStatus.brickLink.consumerKey}</div>
                  <div>Consumer Secret: {apiStatus.brickLink.consumerSecret}</div>
                  <div>Token Value: {apiStatus.brickLink.tokenValue}</div>
                  <div>Token Secret: {apiStatus.brickLink.tokenSecret}</div>
                </div>
                {!apiStatus.brickLink.connected && (
                  <Alert variant="destructive">
                    <XCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      {apiStatus.brickLink.message}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Brick Economy Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {getStatusIcon(apiStatus.brickEconomy.connected)}
                Brick Economy API
              </CardTitle>
              <CardDescription>{apiStatus.brickEconomy.reliability}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm">Status:</span>
                  <Badge variant={apiStatus.brickEconomy.connected ? 'default' : 'destructive'}>
                    {apiStatus.brickEconomy.connected ? 'Connected' : 'Disconnected'}
                  </Badge>
                </div>
                <div className="text-xs">
                  API Key: {apiStatus.brickEconomy.apiKey}
                </div>
                {!apiStatus.brickEconomy.connected && (
                  <Alert variant="destructive">
                    <XCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      {apiStatus.brickEconomy.message}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="live-tests" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="live-tests">Live Tests</TabsTrigger>
          <TabsTrigger value="sample-data">Sample Data</TabsTrigger>
          <TabsTrigger value="troubleshooting">Troubleshooting</TabsTrigger>
        </TabsList>

        <TabsContent value="live-tests" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Run Live API Tests</CardTitle>
              <CardDescription>
                Test your API connections with real data to verify accuracy
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button
                  onClick={() => testBrickEconomyMutation.mutate()}
                  disabled={testBrickEconomyMutation.isPending}
                  variant="outline"
                >
                  Test Brick Economy
                </Button>
                <Button
                  onClick={() => testBrickLinkMutation.mutate()}
                  disabled={testBrickLinkMutation.isPending}
                  variant="outline"
                >
                  Test BrickLink
                </Button>
                <Button
                  onClick={runAllTests}
                  disabled={testBrickEconomyMutation.isPending || testBrickLinkMutation.isPending}
                >
                  Run All Tests
                </Button>
              </div>

              <div className="flex gap-2 items-center">
                <input
                  type="text"
                  value={testSetNumber}
                  onChange={(e) => setTestSetNumber(e.target.value)}
                  placeholder="Set number (e.g., 75192)"
                  className="px-3 py-2 border rounded-md text-sm"
                />
                <Button
                  onClick={() => testSetPricingMutation.mutate(testSetNumber)}
                  disabled={testSetPricingMutation.isPending}
                  size="sm"
                >
                  Test Set Pricing
                </Button>
              </div>

              {testResults.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium">Test Results:</h4>
                  {testResults.map((result, index) => (
                    <Alert key={index} variant={result.status === 'error' ? 'destructive' : 'default'}>
                      <div className="flex items-start gap-2">
                        {result.status === 'success' ? (
                          <CheckCircle className="h-4 w-4 text-green-500 mt-0.5" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-500 mt-0.5" />
                        )}
                        <div className="flex-1">
                          <AlertTitle className="text-sm">{result.endpoint}</AlertTitle>
                          <AlertDescription className="text-xs">
                            {result.message}
                            {result.sampleData && (
                              <details className="mt-2">
                                <summary className="cursor-pointer text-blue-600">View Sample Data</summary>
                                <pre className="mt-1 text-xs bg-gray-100 p-2 rounded overflow-auto">
                                  {JSON.stringify(result.sampleData, null, 2)}
                                </pre>
                              </details>
                            )}
                          </AlertDescription>
                        </div>
                      </div>
                    </Alert>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sample-data" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Sample Pricing Data</CardTitle>
              <CardDescription>
                View authentic pricing data from connected sources
              </CardDescription>
            </CardHeader>
            <CardContent>
              {testResults.find(r => r.sampleData) ? (
                <div className="space-y-4">
                  {testResults
                    .filter(r => r.sampleData)
                    .map((result, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <h4 className="font-medium mb-2">{result.endpoint}</h4>
                        <pre className="text-xs bg-gray-100 p-3 rounded overflow-auto">
                          {JSON.stringify(result.sampleData, null, 2)}
                        </pre>
                      </div>
                    ))}
                </div>
              ) : (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    Run API tests to see sample data from your connected sources.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="troubleshooting" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Troubleshooting Guide</CardTitle>
              <CardDescription>
                Common issues and solutions for API connections
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="border-l-4 border-red-500 pl-4">
                  <h4 className="font-medium text-red-700">BrickLink OAuth Signature Issues</h4>
                  <p className="text-sm text-gray-600 mt-1">
                    If you're getting "SIGNATURE_INVALID" errors:
                  </p>
                  <ul className="text-sm text-gray-600 list-disc list-inside mt-2 space-y-1">
                    <li>Verify your IP address is in BrickLink's allowed IPs</li>
                    <li>Check that all 4 OAuth credentials are correctly configured</li>
                    <li>Ensure token values haven't been swapped</li>
                    <li>Try regenerating your BrickLink tokens</li>
                  </ul>
                </div>

                <div className="border-l-4 border-yellow-500 pl-4">
                  <h4 className="font-medium text-yellow-700">Missing API Keys</h4>
                  <p className="text-sm text-gray-600 mt-1">
                    If APIs show as "Not Configured":
                  </p>
                  <ul className="text-sm text-gray-600 list-disc list-inside mt-2 space-y-1">
                    <li>Check environment variables are properly set</li>
                    <li>Restart the application after adding new keys</li>
                    <li>Verify API key format and permissions</li>
                  </ul>
                </div>

                <div className="border-l-4 border-blue-500 pl-4">
                  <h4 className="font-medium text-blue-700">Data Quality Concerns</h4>
                  <p className="text-sm text-gray-600 mt-1">
                    For best pricing accuracy:
                  </p>
                  <ul className="text-sm text-gray-600 list-disc list-inside mt-2 space-y-1">
                    <li>BrickLink provides the most accurate buy/sell prices</li>
                    <li>Brick Economy offers good supplementary data</li>
                    <li>Always check data quality scores before making investment decisions</li>
                    <li>Use multiple sources when available for verification</li>
                  </ul>
                </div>
              </div>

              <Alert>
                <ExternalLink className="h-4 w-4" />
                <AlertTitle>Need Help?</AlertTitle>
                <AlertDescription>
                  If you continue having issues, consider consulting the API documentation or contacting support for your specific use case.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}