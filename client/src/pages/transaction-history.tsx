import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { formatDistance } from 'date-fns';
import { formatPrice } from '@/lib/utils';
import { Loader2, PackageOpen, ArchiveX, DollarSign } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

// Fake bid data - would be replaced with real API data
const fakeBids = [
  {
    id: 1,
    setId: 4,
    setNumber: '71043',
    setName: 'Hogwarts Castle',
    setImage: 'https://rebrickable.com/media/sets/71043-1/86388.jpg',
    bidAmount: 350.99,
    askAmount: 389.99,
    status: 'active',
    isHighestBid: true,
    createdAt: new Date(2025, 2, 1, 9, 30),
    expiresAt: new Date(2025, 2, 8, 9, 30),
    sellerId: 2,
    sellerName: 'LegoMaster'
  },
  {
    id: 2,
    setId: 11,
    setNumber: '21327',
    setName: 'LEGO Ideas Typewriter',
    setImage: 'https://rebrickable.com/media/sets/21327-1/93086.jpg',
    bidAmount: 210.00,
    askAmount: 249.99,
    status: 'outbid',
    isHighestBid: false,
    createdAt: new Date(2025, 1, 25, 14, 15),
    expiresAt: new Date(2025, 2, 4, 14, 15),
    sellerId: 3,
    sellerName: 'BrickCollector'
  },
  {
    id: 3,
    setId: 2,
    setNumber: '75192-1',
    setName: 'UCS Millennium Falcon',
    setImage: 'https://rebrickable.com/media/sets/75192-1/11654.jpg',
    bidAmount: 725.50,
    askAmount: 799.99,
    status: 'accepted',
    isHighestBid: true,
    createdAt: new Date(2025, 1, 10, 16, 45),
    expiresAt: null,
    sellerId: 4,
    sellerName: 'StarWarsLover'
  },
  {
    id: 4,
    setId: 1,
    setNumber: '10276-1',
    setName: 'Colosseum',
    setImage: 'https://rebrickable.com/media/sets/10276-1/72874.jpg',
    bidAmount: 450.00,
    askAmount: 549.99,
    status: 'expired',
    isHighestBid: false,
    createdAt: new Date(2025, 0, 15, 10, 0),
    expiresAt: new Date(2025, 0, 22, 10, 0),
    sellerId: 5,
    sellerName: 'VintageCollector'
  }
];

// Fake purchase data
const fakePurchases = [
  {
    id: 101,
    setId: 3,
    setNumber: '42083-1',
    setName: 'Bugatti Chiron',
    setImage: 'https://rebrickable.com/media/sets/42083-1/16379.jpg',
    price: 349.99,
    purchaseDate: new Date(2025, 2, 1, 15, 30),
    sellerId: 6,
    sellerName: 'TechnicFan',
    status: 'completed'
  },
  {
    id: 102,
    setId: 5,
    setNumber: '71374-1',
    setName: 'Nintendo Entertainment System',
    setImage: 'https://rebrickable.com/media/sets/71374-1/63609.jpg',
    price: 229.99,
    purchaseDate: new Date(2025, 1, 10, 9, 0),
    sellerId: 7,
    sellerName: 'GamerBricks',
    status: 'shipped'
  }
];

// Fake sales data
const fakeSales = [
  {
    id: 201,
    setId: 6,
    setNumber: '10283-1',
    setName: 'NASA Space Shuttle Discovery',
    setImage: 'https://rebrickable.com/media/sets/10283-1/91891.jpg',
    price: 199.99,
    saleDate: new Date(2025, 2, 2, 12, 45),
    buyerId: 8,
    buyerName: 'SpaceExplorer',
    status: 'completed'
  },
  {
    id: 202,
    setId: 7,
    setNumber: '21318-1',
    setName: 'Tree House',
    setImage: 'https://rebrickable.com/media/sets/21318-1/37544.jpg',
    price: 169.99,
    saleDate: new Date(2025, 1, 5, 16, 30),
    buyerId: 9,
    buyerName: 'NatureLover',
    status: 'packaging'
  }
];

const statusColors: Record<string, { color: string, label: string }> = {
  active: { color: 'bg-blue-100 text-blue-800', label: 'Active' },
  outbid: { color: 'bg-orange-100 text-orange-800', label: 'Outbid' },
  accepted: { color: 'bg-green-100 text-green-800', label: 'Accepted' },
  expired: { color: 'bg-gray-100 text-gray-800', label: 'Expired' },
  shipped: { color: 'bg-purple-100 text-purple-800', label: 'Shipped' },
  completed: { color: 'bg-green-100 text-green-800', label: 'Completed' },
  packaging: { color: 'bg-yellow-100 text-yellow-800', label: 'Packaging' }
};

export default function TransactionHistory() {
  const [activeTab, setActiveTab] = useState('bids');
  const { user } = useAuth();
  
  // Define types for our transaction data
  type Bid = typeof fakeBids[0];
  type Purchase = typeof fakePurchases[0];
  type Sale = typeof fakeSales[0];
  
  // In a real implementation, these would be API calls
  const { data: bids, isLoading: isLoadingBids } = useQuery<Bid[]>({
    queryKey: ['/api/bids/user', user?.id],
    queryFn: async () => {
      // For new users, return empty array
      if (!user) return [];
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // For demo purposes, return empty array for new users
      return []; // Show no transactions for any user (remove demo data)
    },
    enabled: !!user
  });
  
  const { data: purchases, isLoading: isLoadingPurchases } = useQuery<Purchase[]>({
    queryKey: ['/api/purchases/user', user?.id],
    queryFn: async () => {
      if (!user) return [];
      await new Promise(resolve => setTimeout(resolve, 500));
      return []; // Show no transactions for any user (remove demo data)
    },
    enabled: !!user && activeTab === 'purchases'
  });
  
  const { data: sales, isLoading: isLoadingSales } = useQuery<Sale[]>({
    queryKey: ['/api/sales/user', user?.id],
    queryFn: async () => {
      if (!user) return [];
      await new Promise(resolve => setTimeout(resolve, 500));
      return []; // Show no transactions for any user (remove demo data)
    },
    enabled: !!user && activeTab === 'sales'
  });

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <h1 className="text-3xl font-bold mb-6">Transaction History</h1>
      
      <Tabs defaultValue="bids" onValueChange={setActiveTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="bids">Bids</TabsTrigger>
          <TabsTrigger value="purchases">Purchases</TabsTrigger>
          <TabsTrigger value="sales">Sales</TabsTrigger>
        </TabsList>
        
        {/* Bids Tab */}
        <TabsContent value="bids">
          <Card>
            <CardHeader>
              <CardTitle>Your Bids</CardTitle>
              <CardDescription>
                View and manage your active, outbid, and completed bids
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingBids ? (
                <div className="text-center py-10">
                  <Loader2 className="h-10 w-10 animate-spin mx-auto text-muted-foreground" />
                  <p className="mt-4 text-muted-foreground">Loading your bids...</p>
                </div>
              ) : bids && bids.length > 0 ? (
                <div className="space-y-4">
                  {bids.map((bid) => (
                    <div key={bid.id} className="border rounded-lg overflow-hidden">
                      <div className="flex flex-col sm:flex-row p-4">
                        <div className="w-full sm:w-24 h-24 flex-shrink-0 mr-4 mb-4 sm:mb-0">
                          <img 
                            src={bid.setImage} 
                            alt={bid.setName}
                            className="w-full h-full object-contain" 
                          />
                        </div>
                        <div className="flex-grow">
                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-2">
                            <h3 className="font-semibold text-lg mb-1 sm:mb-0">{bid.setName}</h3>
                            <Badge 
                              className={statusColors[bid.status].color}
                            >
                              {statusColors[bid.status].label}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">Set #{bid.setNumber}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm">Your bid: <span className="font-semibold">{formatPrice(bid.bidAmount)}</span></p>
                              <p className="text-sm">Ask price: <span className="font-semibold">{formatPrice(bid.askAmount)}</span></p>
                              {bid.status === 'active' && bid.isHighestBid && (
                                <p className="text-sm text-green-600 font-medium mt-1">You have the highest bid!</p>
                              )}
                              {bid.status === 'outbid' && (
                                <p className="text-sm text-orange-600 font-medium mt-1">You've been outbid</p>
                              )}
                            </div>
                            <div>
                              <p className="text-sm">
                                Placed {formatDistance(bid.createdAt, new Date(), { addSuffix: true })}
                              </p>
                              {bid.expiresAt && (
                                <p className="text-sm">
                                  {new Date() > bid.expiresAt 
                                    ? 'Expired ' 
                                    : 'Expires '}{formatDistance(bid.expiresAt, new Date(), { addSuffix: true })}
                                </p>
                              )}
                              <p className="text-sm">Seller: {bid.sellerName}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="bg-muted/50 p-3 flex justify-end space-x-2">
                        {bid.status === 'active' && (
                          <>
                            <Button variant="outline" size="sm">Update Bid</Button>
                            <Button variant="destructive" size="sm">Cancel Bid</Button>
                          </>
                        )}
                        {bid.status === 'outbid' && (
                          <Button variant="outline" size="sm">Place New Bid</Button>
                        )}
                        {bid.status === 'accepted' && (
                          <Button variant="outline" size="sm">View Details</Button>
                        )}
                        <Button variant="ghost" size="sm">
                          Contact {bid.status === 'accepted' ? 'Seller' : bid.sellerName}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10">
                  <div className="mx-auto w-16 h-16 mb-4 text-muted-foreground">
                    <ArchiveX className="h-16 w-16" />
                  </div>
                  <h3 className="text-lg font-medium mb-2">No bids yet</h3>
                  <p className="text-muted-foreground mb-6">You haven't placed any bids yet.</p>
                  <Button variant="outline" onClick={() => window.location.href = '/marketplace'}>
                    Browse Marketplace
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Purchases Tab */}
        <TabsContent value="purchases">
          <Card>
            <CardHeader>
              <CardTitle>Your Purchases</CardTitle>
              <CardDescription>
                Track your purchases and their delivery status
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingPurchases ? (
                <div className="text-center py-10">
                  <Loader2 className="h-10 w-10 animate-spin mx-auto text-muted-foreground" />
                  <p className="mt-4 text-muted-foreground">Loading your purchases...</p>
                </div>
              ) : purchases && purchases.length > 0 ? (
                <div className="space-y-4">
                  {purchases.map((purchase) => (
                    <div key={purchase.id} className="border rounded-lg overflow-hidden">
                      <div className="flex flex-col sm:flex-row p-4">
                        <div className="w-full sm:w-24 h-24 flex-shrink-0 mr-4 mb-4 sm:mb-0">
                          <img 
                            src={purchase.setImage} 
                            alt={purchase.setName}
                            className="w-full h-full object-contain" 
                          />
                        </div>
                        <div className="flex-grow">
                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-2">
                            <h3 className="font-semibold text-lg mb-1 sm:mb-0">{purchase.setName}</h3>
                            <Badge 
                              className={statusColors[purchase.status].color}
                            >
                              {statusColors[purchase.status].label}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">Set #{purchase.setNumber}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm">Purchase price: <span className="font-semibold">{formatPrice(purchase.price)}</span></p>
                              <p className="text-sm">
                                Purchased {formatDistance(purchase.purchaseDate, new Date(), { addSuffix: true })}
                              </p>
                            </div>
                            <div>
                              <p className="text-sm">Seller: {purchase.sellerName}</p>
                              {purchase.status === 'shipped' && (
                                <p className="text-sm text-purple-600">Tracking: <span className="underline cursor-pointer">USP1234567890</span></p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="bg-muted/50 p-3 flex justify-end space-x-2">
                        <Button variant="outline" size="sm">View Details</Button>
                        {purchase.status === 'shipped' && (
                          <Button variant="outline" size="sm">Track Package</Button>
                        )}
                        <Button variant="ghost" size="sm">
                          Contact Seller
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10">
                  <div className="mx-auto w-16 h-16 mb-4 text-muted-foreground">
                    <PackageOpen className="h-16 w-16" />
                  </div>
                  <h3 className="text-lg font-medium mb-2">No purchases yet</h3>
                  <p className="text-muted-foreground mb-6">You haven't made any purchases yet.</p>
                  <Button variant="outline" onClick={() => window.location.href = '/marketplace'}>
                    Browse Marketplace
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Sales Tab */}
        <TabsContent value="sales">
          <Card>
            <CardHeader>
              <CardTitle>Your Sales</CardTitle>
              <CardDescription>
                Track your sales and manage shipments
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingSales ? (
                <div className="text-center py-10">
                  <Loader2 className="h-10 w-10 animate-spin mx-auto text-muted-foreground" />
                  <p className="mt-4 text-muted-foreground">Loading your sales...</p>
                </div>
              ) : sales && sales.length > 0 ? (
                <div className="space-y-4">
                  {sales.map((sale) => (
                    <div key={sale.id} className="border rounded-lg overflow-hidden">
                      <div className="flex flex-col sm:flex-row p-4">
                        <div className="w-full sm:w-24 h-24 flex-shrink-0 mr-4 mb-4 sm:mb-0">
                          <img 
                            src={sale.setImage} 
                            alt={sale.setName}
                            className="w-full h-full object-contain" 
                          />
                        </div>
                        <div className="flex-grow">
                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-2">
                            <h3 className="font-semibold text-lg mb-1 sm:mb-0">{sale.setName}</h3>
                            <Badge 
                              className={statusColors[sale.status].color}
                            >
                              {statusColors[sale.status].label}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">Set #{sale.setNumber}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm">Sale price: <span className="font-semibold">{formatPrice(sale.price)}</span></p>
                              <p className="text-sm">
                                Sold {formatDistance(sale.saleDate, new Date(), { addSuffix: true })}
                              </p>
                            </div>
                            <div>
                              <p className="text-sm">Buyer: {sale.buyerName}</p>
                              {sale.status === 'completed' && (
                                <p className="text-sm text-green-600">Payment received</p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="bg-muted/50 p-3 flex justify-end space-x-2">
                        <Button variant="outline" size="sm">View Details</Button>
                        {sale.status === 'packaging' && (
                          <Button variant="outline" size="sm">Print Label</Button>
                        )}
                        <Button variant="ghost" size="sm">
                          Contact Buyer
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10">
                  <div className="mx-auto w-16 h-16 mb-4 text-muted-foreground">
                    <DollarSign className="h-16 w-16" />
                  </div>
                  <h3 className="text-lg font-medium mb-2">No sales yet</h3>
                  <p className="text-muted-foreground mb-6">You haven't made any sales yet.</p>
                  <Button variant="outline" onClick={() => window.location.href = '/marketplace'}>
                    Create Listing
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}