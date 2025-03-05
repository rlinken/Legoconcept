import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { CollectionTable } from "@/components/collection/collection-table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { format } from "date-fns";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ChevronLeft, 
  AlertTriangle, 
  TrendingUp, 
  Package, 
  Clock, 
  DollarSign 
} from "lucide-react";
import { User } from "@/lib/types";
import { CollectionItemWithDetails } from "@/lib/types";

interface SharedCollectionResponse {
  collection: CollectionItemWithDetails[];
  user: User;
  stats: {
    totalSets: number;
    totalCurrentValue: number;
    roi: number;
  };
  share: {
    createdAt: string;
    expiresAt: string;
    token: string;
  };
}

export default function SharedCollection() {
  const { shareToken } = useParams();
  
  const { 
    data, 
    isLoading, 
    error 
  } = useQuery<SharedCollectionResponse | null>({
    queryKey: ["shared-collection", shareToken],
    queryFn: async () => {
      if (!shareToken) return null;
      const response = await apiRequest<SharedCollectionResponse>({
        url: `/api/shares/view/${shareToken}`,
        method: "GET",
        on401: "returnNull",
      });
      return response;
    }
  });
  
  const collection = data?.collection || [];
  const user = data?.user;
  const stats = data?.stats;
  const share = data?.share;
  
  if (isLoading) {
    return <SharedCollectionLoading />;
  }
  
  if (error || !data) {
    return (
      <div className="container max-w-6xl py-12">
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="flex items-center">
              <AlertTriangle className="h-5 w-5 mr-2 text-destructive" />
              Collection Not Found
            </CardTitle>
            <CardDescription>
              This shared collection is not available.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="mb-6">
              The link may have expired, been revoked, or the collection no longer exists.
            </p>
            <Button asChild>
              <Link href="/marketplace">Browse Marketplace</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  return (
    <div className="container max-w-7xl py-8">
      <Button variant="ghost" className="mb-4" asChild>
        <Link href="/marketplace">
          <ChevronLeft className="h-4 w-4 mr-2" />
          Back to Marketplace
        </Link>
      </Button>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                Shared by
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-4 mb-6">
                <Avatar className="h-14 w-14">
                  <AvatarImage src={user?.avatarUrl || ''} alt={user?.name || user?.username} />
                  <AvatarFallback>
                    {user?.name ? user.name.charAt(0) : user?.username.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-lg font-semibold">{user?.name || user?.username}</h3>
                  <p className="text-sm text-muted-foreground">@{user?.username}</p>
                </div>
              </div>
              
              <Separator className="my-4" />
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm flex items-center">
                    <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                    Shared on
                  </span>
                  <span className="text-sm font-medium">
                    {share?.createdAt ? format(new Date(share.createdAt), 'PP') : 'Unknown'}
                  </span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-sm flex items-center">
                    <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                    Expires on
                  </span>
                  <span className="text-sm font-medium">
                    {share?.expiresAt ? format(new Date(share.expiresAt), 'PP') : 'Unknown'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Collection Stats</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm flex items-center">
                    <Package className="h-4 w-4 mr-2 text-muted-foreground" />
                    Total Sets
                  </span>
                  <Badge variant="secondary">{stats?.totalSets || 0}</Badge>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-sm flex items-center">
                    <DollarSign className="h-4 w-4 mr-2 text-muted-foreground" />
                    Total Value
                  </span>
                  <Badge variant="secondary">{formatPrice(stats?.totalCurrentValue || 0)}</Badge>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-sm flex items-center">
                    <TrendingUp className="h-4 w-4 mr-2 text-muted-foreground" />
                    ROI
                  </span>
                  <Badge variant={stats?.roi > 0 ? "default" : "destructive"}>
                    {stats?.roi > 0 ? '+' : ''}{Math.round(stats?.roi || 0)}%
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{user?.name || user?.username}'s Collection</CardTitle>
              <CardDescription>
                Shared snapshot of {collection.length} LEGO sets
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CollectionTable 
                data={collection} 
                loading={isLoading} 
                pagination={true}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SharedCollectionLoading() {
  return (
    <div className="container max-w-7xl py-8">
      <Button variant="ghost" className="mb-4" disabled>
        <ChevronLeft className="h-4 w-4 mr-2" />
        Back to Marketplace
      </Button>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                Shared by
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-4 mb-6">
                <Skeleton className="h-14 w-14 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
              
              <Separator className="my-4" />
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-24" />
                </div>
                
                <div className="flex justify-between items-center">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Collection Stats</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-6 w-12" />
                </div>
                
                <div className="flex justify-between items-center">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-6 w-16" />
                </div>
                
                <div className="flex justify-between items-center">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-6 w-12" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle><Skeleton className="h-6 w-48" /></CardTitle>
              <CardDescription>
                <Skeleton className="h-4 w-64" />
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-96 w-full" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}