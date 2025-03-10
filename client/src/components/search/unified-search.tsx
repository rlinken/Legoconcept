import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from '@/hooks/use-debounce';
import { useClickOutside } from '@/hooks/use-click-outside';
import { useLocation } from 'wouter';
import { LegoSet } from '@shared/schema';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { formatPrice } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

type SearchResultItem = LegoSet & {
  source?: 'local' | 'rebrickable';
}

interface UnifiedSearchProps {
  variant?: 'dropdown' | 'fullpage';
  onResultClick?: (set: SearchResultItem) => void;
  className?: string;
}

export function UnifiedSearch({ 
  variant = 'dropdown',
  onResultClick,
  className = ''
}: UnifiedSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [open, setOpen] = useState(false);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  // Close search results when clicking outside (only for dropdown variant)
  useClickOutside(containerRef, () => {
    if (variant === 'dropdown') {
      setOpen(false);
    }
  });
  
  // Close search on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);
  
  // Focus on input when search is opened
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);
  
  // Search query - use the unified API endpoint
  const { data, isLoading, error } = useQuery<{ results: SearchResultItem[], total: number }>({
    queryKey: ['/api/search', debouncedSearchTerm],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(debouncedSearchTerm)}`);
        if (!response.ok) {
          throw new Error(`Search failed with status: ${response.status}`);
        }
        return await response.json();
      } catch (error) {
        console.error('Search error:', error);
        throw new Error(error instanceof Error ? error.message : 'Failed to search');
      }
    },
    enabled: debouncedSearchTerm.length >= 2,
    staleTime: 60 * 1000, // 1 minute
  });
  
  // Handle input change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    if (e.target.value.length >= 2) {
      setOpen(true);
    } else {
      setOpen(false);
    }
  };
  
  // Handle clearing search
  const handleClear = () => {
    setSearchTerm('');
    setOpen(false);
    inputRef.current?.focus();
  };
  
  // Navigate to set detail page when result is clicked
  const handleResultClick = (set: SearchResultItem) => {
    if (onResultClick) {
      onResultClick(set);
      return;
    }

    // If the set doesn't have an ID but has a setNumber, we need to save it first
    if (!set.id || set.id === 0) {
      const setData = {
        ...set,
        // Make sure required fields are present
        setNumber: set.setNumber,
        name: set.name,
        theme: set.theme || "Various",
        retailPrice: set.retailPrice || 0,
        currentValue: set.currentValue || 0,
        releaseYear: set.releaseYear || new Date().getFullYear(),
        pieceCount: set.pieceCount || 0,
        imageUrl: set.imageUrl || '',
        isRetired: set.isRetired || false
      };
      
      console.log("Saving set before navigation:", setData);
      
      fetch('/api/sets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(setData),
      })
        .then(res => {
          if (!res.ok) {
            throw new Error(`HTTP error ${res.status}`);
          }
          return res.json();
        })
        .then(savedSet => {
          console.log("Successfully saved set:", savedSet);
          navigate(`/set/${savedSet.id}`);
          setOpen(false);
          setSearchTerm('');
        })
        .catch(err => {
          console.error('Error saving set:', err);
          toast({
            title: "Error",
            description: "There was a problem loading this set. Please try again.",
            variant: "destructive"
          });
        });
    } else {
      // Set already has an ID, just navigate to it
      console.log("Navigating to existing set:", set.id);
      navigate(`/set/${set.id}`);
      setOpen(false);
      setSearchTerm('');
    }
  };

  if (variant === 'dropdown') {
    return (
      <div ref={containerRef} className={`relative w-full max-w-xl ${className}`}>
        <div className="flex items-center border rounded-md bg-white px-3 py-2 shadow-sm">
          <Search className="h-4 w-4 text-neutral-400 mr-3 flex-shrink-0" />
          <input
            ref={inputRef}
            value={searchTerm}
            onChange={handleChange}
            placeholder="Search LEGO sets..."
            className="flex-1 border-none outline-none bg-transparent text-sm w-full pl-1"
            onClick={() => {
              if (searchTerm.length >= 2) {
                setOpen(true);
              }
            }}
          />
          {searchTerm && (
            <button 
              onClick={handleClear}
              className="text-neutral-400 hover:text-neutral-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        
        {open && searchTerm.length >= 2 && (
          <div className="absolute top-full left-0 w-full mt-1 bg-white rounded-md shadow-lg border overflow-hidden z-[9999] md:max-w-xl">
            {isLoading && (
              <div className="p-4 text-center">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-neutral-400" />
                <p className="text-sm text-neutral-500">Searching...</p>
              </div>
            )}
            
            {!isLoading && error && (
              <div className="p-4 text-center">
                <p className="text-sm text-red-500">Error occurred while searching</p>
                <p className="text-xs text-neutral-400 mt-1">Please try again later</p>
              </div>
            )}
            
            {!isLoading && !error && data?.results?.length === 0 && (
              <div className="p-4 text-center">
                <p className="text-sm text-neutral-500">No results found</p>
                <p className="text-xs text-neutral-400 mt-1">Try a different search term</p>
              </div>
            )}
            
            {!isLoading && !error && data?.results && data.results.length > 0 && (
              <div className="max-h-[60vh] md:max-h-[400px] overflow-y-auto">
                <div className="px-3 py-2 border-b">
                  <p className="text-xs text-neutral-500">
                    Found {data.total} results
                  </p>
                </div>
                <div className="divide-y">
                  {data.results.map((set) => (
                    <div 
                      key={`${set.source || 'local'}-${set.id || set.setNumber}`}
                      className="px-3 py-2 hover:bg-neutral-50 active:bg-neutral-100 cursor-pointer flex items-center"
                      onClick={() => handleResultClick(set)}
                    >
                      <div className="w-12 h-12 bg-neutral-100 rounded flex-shrink-0 mr-3 overflow-hidden">
                        {set.imageUrl && (
                          <img 
                            src={set.imageUrl} 
                            alt={set.name}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              // Fallback image if the main one fails to load
                              const target = e.target as HTMLImageElement;
                              target.src = `https://img.bricklink.com/ItemImage/SN/0/${set.setNumber.split('-')[0]}.png`;
                              target.onerror = () => {
                                target.src = 'https://placehold.co/100x100/f1f5f9/94a3b8?text=Set';
                                target.onerror = null; // Prevent infinite loop
                              };
                            }}
                          />
                        )}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{set.name}</p>
                        <div className="flex items-center text-xs text-neutral-500 mt-1">
                          <span className="truncate">{set.setNumber}</span>
                          <span className="mx-1 md:mx-2">•</span>
                          <span className="truncate">{set.theme}</span>
                        </div>
                      </div>
                      
                      <div className="ml-2 md:ml-3 text-right flex-shrink-0">
                        <p className="font-semibold text-sm">{formatPrice(set.currentValue)}</p>
                        <div className="flex justify-end mt-1 gap-1">
                          {set.isRetired && (
                            <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 bg-amber-50 border-amber-200 text-amber-700">
                              Retired
                            </Badge>
                          )}
                          {set.source === 'rebrickable' && (
                            <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 bg-blue-50 border-blue-200 text-blue-700">
                              Ext
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
  
  // Full page search variant
  return (
    <div className={`w-full ${className}`}>
      <div className="flex flex-col space-y-4">
        <div className="flex space-x-2">
          <Input
            ref={inputRef}
            type="text"
            placeholder="Search for LEGO sets..."
            value={searchTerm}
            onChange={handleChange}
            className="flex-1"
          />
          <Button 
            disabled={isLoading || searchTerm.length < 2}
            onClick={() => setSearchTerm(searchTerm)} // Force re-search
          >
            {isLoading ? <Spinner className="mr-2" /> : <Search className="mr-2 h-4 w-4" />}
            Search
          </Button>
        </div>

        {isLoading && searchTerm.length >= 2 ? (
          <div className="flex justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : null}

        {!isLoading && data && data.results.length === 0 && searchTerm.length >= 2 ? (
          <div className="text-center py-8 text-muted-foreground">
            No results found for "{searchTerm}". Try a different search term.
          </div>
        ) : null}

        {error && (
          <div className="text-center py-4 text-red-500">
            Error searching for LEGO sets. Please try again later.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {!isLoading && data && data.results.map((set) => (
            <Card key={`${set.source || 'local'}-${set.id || set.setNumber}`} className="overflow-hidden hover:shadow-md transition-shadow">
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
                <div className="flex gap-3 items-center">
                  <div className="w-16 h-16 bg-neutral-100 rounded overflow-hidden">
                    {set.imageUrl && (
                      <img 
                        src={set.imageUrl} 
                        alt={set.name}
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          // Fallback image if the main one fails to load
                          const target = e.target as HTMLImageElement;
                          target.src = `https://img.bricklink.com/ItemImage/SN/0/${set.setNumber.split('-')[0]}.png`;
                          target.onerror = () => {
                            target.src = 'https://placehold.co/100x100/f1f5f9/94a3b8?text=Set';
                            target.onerror = null; // Prevent infinite loop
                          };
                        }}
                      />
                    )}
                  </div>
                  <div className="flex flex-col space-y-1">
                    <div className="text-lg font-bold">{formatPrice(set.currentValue)}</div>
                    {set.retailPrice && (
                      <div className="text-sm text-muted-foreground">
                        Retail: {formatPrice(set.retailPrice)}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
              <CardFooter className="pt-2 flex justify-between">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleResultClick(set)}
                >
                  View Details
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