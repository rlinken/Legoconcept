import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Link } from 'wouter';

interface LegoSet {
  setNumber: string;
  name: string;
  currentValue: number;
  retailPrice: number | null;
  imageUrl?: string;
  theme?: string | null;
  releaseYear?: number | null;
  isRetired?: boolean;
}

export function LegoSearch() {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const { toast } = useToast();

  // Debounce search term
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    clearTimeout(window.searchTimeout);
    window.searchTimeout = setTimeout(() => {
      setDebouncedTerm(e.target.value);
    }, 500);
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ['/api/lego/search', debouncedTerm],
    queryFn: async () => {
      if (!debouncedTerm || debouncedTerm.length < 2) return [];
      const response = await fetch(`/api/lego/search?query=${encodeURIComponent(debouncedTerm)}`);
      if (!response.ok) {
        throw new Error('Failed to search for LEGO sets');
      }
      return response.json();
    },
    enabled: debouncedTerm.length >= 2,
  });

  if (error) {
    toast({
      title: 'Error',
      description: 'Failed to search for LEGO sets. Please try again later.',
      variant: 'destructive',
    });
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="flex flex-col space-y-4">
        <div className="flex space-x-2">
          <Input
            type="text"
            placeholder="Search for LEGO sets..."
            value={searchTerm}
            onChange={handleSearchChange}
            className="flex-1"
          />
          <Button disabled={isLoading || searchTerm.length < 2}>
            {isLoading ? <Spinner className="mr-2" /> : null}
            Search
          </Button>
        </div>

        {isLoading && debouncedTerm.length >= 2 ? (
          <div className="flex justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : null}

        {!isLoading && data && data.length === 0 && debouncedTerm.length >= 2 ? (
          <div className="text-center py-8 text-muted-foreground">
            No results found for "{debouncedTerm}". Try a different search term.
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data && data.map((set: LegoSet) => (
            <Card key={set.setNumber} className="overflow-hidden hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg font-bold">{set.name}</CardTitle>
                  {set.isRetired && (
                    <Badge variant="outline" className="bg-amber-100 text-amber-800">
                      Retired
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  {set.setNumber}
                  {set.theme && ` • ${set.theme}`}
                  {set.releaseYear && ` • ${set.releaseYear}`}
                </CardDescription>
              </CardHeader>
              <CardContent className="pb-2">
                <div className="flex flex-col space-y-1">
                  <div className="text-lg font-bold">${set.currentValue.toFixed(2)}</div>
                  {set.retailPrice && (
                    <div className="text-sm text-muted-foreground">
                      Retail: ${set.retailPrice.toFixed(2)}
                    </div>
                  )}
                </div>
              </CardContent>
              <CardFooter className="pt-2 flex justify-between">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/sets/${set.setNumber}`}>View Details</Link>
                </Button>
                <Button variant="outline" size="sm">Add to Collection</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

// Add this to appease TypeScript for the timeout
declare global {
  interface Window {
    searchTimeout: any;
  }
}