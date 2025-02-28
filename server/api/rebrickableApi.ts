import axios from 'axios';

// In a real implementation, these would be environment variables
// Rebrickable API key would be stored securely
const REBRICKABLE_API_KEY = 'mock_api_key';
const REBRICKABLE_API_BASE = 'https://rebrickable.com/api/v3';

// Cache for theme data to reduce API calls
const themeCache = new Map<number, string>();

interface RebrickableSet {
  set_num: string;
  name: string;
  year: number;
  theme_id: number;
  num_parts: number;
  set_img_url: string;
  last_modified_dt: string;
}

interface RebrickableTheme {
  id: number;
  name: string;
  parent_id: number;
}

/**
 * Fetches LEGO set data from Rebrickable API
 * @param setNumber The LEGO set number
 * @returns Detailed information about the set
 */
export async function getRebrickableSetData(setNumber: string): Promise<RebrickableSet | null> {
  // In production, this would make a real API call to Rebrickable
  // For development, we'll simulate a response
  
  // Simulate API request delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Parse the set number to generate consistent mock data
  const lastDigits = parseInt(setNumber.substring(setNumber.length - 2));
  const year = 2010 + (lastDigits % 10);
  
  // Generate theme ID based on first digit
  const themeId = 100 + (parseInt(setNumber.substring(0, 1)) * 10);
  
  // Create a mock Rebrickable set
  const set: RebrickableSet = {
    set_num: `${setNumber}-1`,
    name: `Rebrickable LEGO Set ${setNumber}`,
    year,
    theme_id: themeId,
    num_parts: 500 + (lastDigits * 25),
    set_img_url: `https://img.bricklink.com/ItemImage/SN/0/${setNumber}.png`,
    last_modified_dt: new Date().toISOString()
  };
  
  return set;
}

/**
 * Gets theme name from Rebrickable by theme ID
 * @param themeId The Rebrickable theme ID
 * @returns The theme name
 */
export async function getThemeName(themeId: number): Promise<string> {
  // Check cache first
  if (themeCache.has(themeId)) {
    return themeCache.get(themeId)!;
  }
  
  // In production, this would call the Rebrickable API
  // For now, we'll simulate a response
  
  // Simulate API request delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  // Define mock themes
  const themes: Record<number, RebrickableTheme> = {
    110: { id: 110, name: 'Star Wars', parent_id: 0 },
    120: { id: 120, name: 'City', parent_id: 0 },
    130: { id: 130, name: 'Creator Expert', parent_id: 0 },
    140: { id: 140, name: 'Technic', parent_id: 0 },
    150: { id: 150, name: 'Ideas', parent_id: 0 },
    160: { id: 160, name: 'Architecture', parent_id: 0 }
  };
  
  // Find the theme in our mock database or use a default
  const theme = themes[themeId] || { id: themeId, name: `Theme ${themeId}`, parent_id: 0 };
  
  // Store in cache
  themeCache.set(themeId, theme.name);
  
  return theme.name;
}

/**
 * Checks if a LEGO set is retired based on availability data
 * @param setNumber The LEGO set number
 * @returns Boolean indicating if the set is retired
 */
export async function isSetRetired(setNumber: string): Promise<boolean> {
  // In production, this would check against the LEGO Shop API or other sources
  // For now, we'll use a simple rule - sets older than 2018 are retired
  
  try {
    const setData = await getRebrickableSetData(setNumber);
    return setData ? setData.year < 2018 : false;
  } catch (error) {
    console.error(`Error checking retirement status for set ${setNumber}:`, error);
    // Default to not retired if we can't determine
    return false;
  }
}