import axios from 'axios';

// Interface for Rebrickable API responses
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

// For caching theme data to reduce API calls
const themeCache = new Map<number, string>();

/**
 * Fetches LEGO set data from Rebrickable API
 * @param setNumber The LEGO set number
 * @returns Detailed information about the set
 */
export async function getRebrickableSetData(setNumber: string): Promise<RebrickableSet | null> {
  try {
    // This would be actual API call with your API key
    // const response = await axios.get(
    //   `https://rebrickable.com/api/v3/lego/sets/${setNumber}/`,
    //   { headers: { 'Authorization': `key ${process.env.REBRICKABLE_API_KEY}` } }
    // );
    // return response.data;
    
    // Mock response for development
    return {
      set_num: setNumber,
      name: "NASA Space Shuttle Discovery",
      year: 2021,
      theme_id: 576,
      num_parts: 2354,
      set_img_url: "https://cdn.rebrickable.com/media/sets/10283-1/47621.jpg",
      last_modified_dt: "2021-03-23T17:30:00.315Z"
    };
  } catch (error) {
    console.error(`Error fetching Rebrickable data for set ${setNumber}:`, error);
    return null;
  }
}

/**
 * Gets theme name from Rebrickable by theme ID
 * @param themeId The Rebrickable theme ID
 * @returns The theme name
 */
export async function getThemeName(themeId: number): Promise<string> {
  // Check cache first
  if (themeCache.has(themeId)) {
    return themeCache.get(themeId) as string;
  }
  
  try {
    // This would be actual API call with your API key
    // const response = await axios.get(
    //   `https://rebrickable.com/api/v3/lego/themes/${themeId}/`,
    //   { headers: { 'Authorization': `key ${process.env.REBRICKABLE_API_KEY}` } }
    // );
    // const theme = response.data as RebrickableTheme;
    
    // Mock response for development
    const theme: RebrickableTheme = {
      id: themeId,
      name: themeId === 576 ? "Creator Expert" : "Unknown Theme",
      parent_id: 576
    };
    
    // Cache the result
    themeCache.set(themeId, theme.name);
    return theme.name;
  } catch (error) {
    console.error(`Error fetching theme data for ID ${themeId}:`, error);
    return "Unknown Theme";
  }
}

/**
 * Checks if a LEGO set is retired based on availability data
 * @param setNumber The LEGO set number
 * @returns Boolean indicating if the set is retired
 */
export async function isSetRetired(setNumber: string): Promise<boolean> {
  try {
    // In a real implementation, you'd check:
    // 1. LEGO Shop API for "retired product" status
    // 2. Cross-reference with Brickset "EOL" (End of Life) status
    // 3. Check if it's been over 2 years since release and no longer available at retail
    
    // Mock implementation
    const setData = await getRebrickableSetData(setNumber);
    if (!setData) return false;
    
    const currentYear = new Date().getFullYear();
    // Sets over 3 years old are likely retired
    return currentYear - setData.year >= 3;
  } catch (error) {
    console.error(`Error checking retirement status for set ${setNumber}:`, error);
    return false;
  }
}