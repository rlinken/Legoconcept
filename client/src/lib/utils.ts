import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number | null | undefined): string {
  if (price === null || price === undefined) return '$0.00';
  
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(price);
}

export function calculateGrowthPercentage(purchasePrice: number, currentPrice: number): number {
  if (purchasePrice === 0) return 0;
  return ((currentPrice - purchasePrice) / purchasePrice) * 100;
}

export function formatGrowthPercentage(percentage: number): string {
  return `${percentage >= 0 ? '+' : ''}${percentage.toFixed(1)}%`;
}

export function getRandomStatusBadge(): 'New' | 'Trending' | 'Retired' | 'Hot Deal' {
  const statuses: Array<'New' | 'Trending' | 'Retired' | 'Hot Deal'> = [
    'New', 'Trending', 'Retired', 'Hot Deal'
  ];
  return statuses[Math.floor(Math.random() * statuses.length)];
}

export function getStatusColor(status: string): { bg: string; text: string } {
  switch (status) {
    case 'New':
      return { bg: 'bg-green-100', text: 'text-green-800' };
    case 'Trending':
      return { bg: 'bg-amber-100', text: 'text-amber-800' };
    case 'Retired':
      return { bg: 'bg-amber-100', text: 'text-amber-800' };
    case 'Hot Deal':
      return { bg: 'bg-blue-100', text: 'text-blue-800' };
    case 'For Sale':
      return { bg: 'bg-green-100', text: 'text-green-800' };
    case 'Not For Sale':
      return { bg: 'bg-blue-100', text: 'text-blue-800' };
    default:
      return { bg: 'bg-neutral-100', text: 'text-neutral-800' };
  }
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

export function formatDate(date: string | Date): string {
  if (!date) return '';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  // Check if date is valid
  if (isNaN(d.getTime())) return '';
  
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Creates a fallback image URL chain for LEGO sets
 * Will try BrickLink first, then fall back to our custom SVG
 * @param setNumber LEGO set number (e.g. "71043")
 * @returns An object with the BrickLink URL and default fallback URL
 */
export function createLegoImageFallbackChain(setNumber: string): {
  bricklinkUrl: string;
  defaultUrl: string;
} {
  // Remove any suffix (e.g., "71043-1" becomes "71043")
  const cleanSetNumber = setNumber.split('-')[0];
  
  return {
    bricklinkUrl: `https://img.bricklink.com/ItemImage/SN/0/${cleanSetNumber}.png`,
    defaultUrl: "/static/default-lego-image.svg"
  };
}
