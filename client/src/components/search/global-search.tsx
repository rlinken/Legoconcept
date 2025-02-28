import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from '@/hooks/use-debounce';
import { useClickOutside } from '@/hooks/use-click-outside';
import { useLocation } from 'wouter';
import { LegoSet } from '@shared/schema';
import { Badge } from '@/components/ui/badge';
import { formatPrice } from '@/lib/utils';
import { createPortal } from 'react-dom';

type SearchResultItem = LegoSet & {
  source?: 'local' | 'rebrickable';
}

export function GlobalSearch() {
  const [searchTerm, setSearchTerm] = useState('');
  const [open, setOpen] = useState(false);
  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [, navigate] = useLocation();
  
  // Close search results when clicking outside
  useClickOutside(containerRef, () => {
    setOpen(false);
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
  
  // Open dropdown when there's a search term
  useEffect(() => {
    if (debouncedSearchTerm.length >= 2) {
      setOpen(true);
    }
  }, [debouncedSearchTerm]);
  
  // Search query
  const { data, isLoading, error } = useQuery<{ results: SearchResultItem[], total: number }>({
    queryKey: ['/api/search', debouncedSearchTerm],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(debouncedSearchTerm)}`);
        if (!response.ok) {
          throw new Error(`Search failed with status: ${response.status}`);
        }
        const data = await response.json();
        console.log('Search results:', data);
        return data;
      } catch (error) {
        console.error('Search error:', error);
        throw new Error(error instanceof Error ? error.message : 'Failed to search');
      }
    },
    enabled: debouncedSearchTerm.length >= 2,
    staleTime: 60 * 1000, // 1 minute
    retryDelay: 1000, // Wait 1 second before retrying
    retry: 2, // Retry twice
    // Initial data to avoid undefined issues
    initialData: { results: [], total: 0 }
  });
  
  // Handle input change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setOpen(true);
  };
  
  // Handle clearing search
  const handleClear = () => {
    setSearchTerm('');
    inputRef.current?.focus();
  };
  
  // Navigate to set detail page when result is clicked
  const handleResultClick = (set: SearchResultItem) => {
    // If it's a rebrickable source, we need to save to our database first
    if (set.source === 'rebrickable') {
      // In a production app, we'd do this server-side to avoid the redirect
      fetch('/api/sets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(set),
      })
        .then(res => res.json())
        .then(savedSet => {
          // Now navigate to the set with its new ID
          navigate(`/set/${savedSet.id}`);
          setOpen(false);
          setSearchTerm('');
        })
        .catch(err => {
          console.error('Error saving set:', err);
        });
    } else {
      // For local sets, just navigate
      navigate(`/set/${set.id}`);
      setOpen(false);
      setSearchTerm('');
    }
  };
  
  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <div className="flex items-center border rounded-md bg-white px-3 py-2 shadow-sm">
        <Search className="h-4 w-4 text-neutral-400 mr-2 flex-shrink-0" />
        <input
          ref={inputRef}
          value={searchTerm}
          onChange={handleChange}
          placeholder="Search for LEGO sets, minifigures, parts..."
          className="flex-1 border-none outline-none bg-transparent text-sm"
          onClick={() => setOpen(true)}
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
      
      {/* Search Results */}
      {open && searchTerm.length > 0 && (
        <div className="fixed inset-0 bg-transparent pointer-events-none z-[100]" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%' }}>
          <div 
            className="absolute bg-white rounded-md shadow-lg border overflow-hidden pointer-events-auto"
            style={{ 
              width: containerRef.current ? containerRef.current.offsetWidth : 'auto',
              maxWidth: '96vw',
              top: containerRef.current ? containerRef.current.getBoundingClientRect().bottom + 4 : 0,
              left: containerRef.current ? containerRef.current.getBoundingClientRect().left : 0,
            }}
          >
            {/* Loading indicator */}
            {isLoading && (
              <div className="p-4 text-center">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-neutral-400" />
                <p className="text-sm text-neutral-500">Searching...</p>
              </div>
            )}
            
            {/* Error state */}
            {!isLoading && error && (
              <div className="p-4 text-center">
                <p className="text-sm text-red-500">Error occurred while searching</p>
                <p className="text-xs text-neutral-400 mt-1">Please try again later</p>
              </div>
            )}
            
            {/* Empty state */}
            {!isLoading && !error && data?.results.length === 0 && (
              <div className="p-4 text-center">
                <p className="text-sm text-neutral-500">No results found</p>
                <p className="text-xs text-neutral-400 mt-1">Try a different search term</p>
              </div>
            )}
            
            {/* Results list */}
            {!isLoading && !error && data?.results.length > 0 && (
              <div className="max-h-[70vh] overflow-y-auto">
                <div className="p-2 border-b">
                  <p className="text-xs text-neutral-500">
                    Found {data.total} results{data.total > data.results.length ? ` (showing top ${data.results.length})` : ''}
                  </p>
                </div>
                <div className="divide-y">
                  {data.results.map((set) => (
                    <div 
                      key={`${set.source || 'local'}-${set.id || set.setNumber}`}
                      className="p-2 hover:bg-neutral-50 cursor-pointer flex items-center"
                      onClick={() => handleResultClick(set)}
                    >
                      {/* Thumbnail */}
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
                      
                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{set.name}</p>
                        <div className="flex items-center text-xs text-neutral-500 mt-1">
                          <span className="truncate">{set.setNumber}</span>
                          <span className="mx-2">•</span>
                          <span className="truncate">{set.theme}</span>
                        </div>
                      </div>
                      
                      {/* Price and badges */}
                      <div className="ml-3 text-right flex-shrink-0">
                        <p className="font-semibold text-sm">{formatPrice(set.currentValue)}</p>
                        <div className="flex justify-end mt-1 gap-1">
                          {set.isRetired && (
                            <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 bg-amber-50 border-amber-200 text-amber-700">
                              Retired
                            </Badge>
                          )}
                          {set.source === 'rebrickable' && (
                            <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 bg-blue-50 border-blue-200 text-blue-700">
                              External
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Footer with info about external results */}
                {data.results.some(set => set.source === 'rebrickable') && (
                  <div className="p-2 border-t">
                    <p className="text-xs text-neutral-400 text-center">
                      Some results are from Rebrickable and will be added to our database when selected.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}