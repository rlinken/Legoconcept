import { apiRequest } from "./queryClient";
import type { LegoSet } from "@shared/schema";

/**
 * Search for LEGO sets via the Rebrickable API
 * @param query The search query term
 * @param limit Optional limit for the number of results
 * @returns The search results
 */
export async function searchRebrickableSets(query: string, limit: number = 20) {
  const res = await apiRequest("GET", `/api/rebrickable/sets/search?q=${encodeURIComponent(query)}&limit=${limit}`);
  const data = await res.json();
  return data;
}

/**
 * Get full details for a LEGO set from Rebrickable
 * @param setNumber The LEGO set number (e.g., "75192-1")
 * @returns The set details
 */
export async function getSetByNumber(setNumber: string) {
  const res = await apiRequest("GET", `/api/rebrickable/sets/${encodeURIComponent(setNumber)}`);
  const data = await res.json();
  return data;
}

/**
 * Get parts list for a LEGO set
 * @param setNumber The LEGO set number
 * @returns The parts list
 */
export async function getSetParts(setNumber: string) {
  const res = await apiRequest("GET", `/api/rebrickable/sets/${encodeURIComponent(setNumber)}/parts`);
  const data = await res.json();
  return data;
}

/**
 * Get minifigures included in a LEGO set
 * @param setNumber The LEGO set number
 * @returns The minifigures list
 */
export async function getSetMinifigures(setNumber: string) {
  const res = await apiRequest("GET", `/api/rebrickable/sets/${encodeURIComponent(setNumber)}/minifigures`);
  const data = await res.json();
  return data;
}

/**
 * Add a set from Rebrickable to the user's collection
 * @param setNumber The LEGO set number to add
 * @param purchasePrice The price the user paid for the set
 * @param purchaseDate The date the user purchased the set
 * @param condition The condition of the set
 * @returns The newly created collection item
 */
export async function addSetFromRebrickable(
  setNumber: string, 
  purchasePrice: number, 
  purchaseDate: string,
  condition: string = "new"
) {
  const res = await apiRequest("POST", "/api/collections/add-from-rebrickable", {
    setNumber,
    purchasePrice,
    purchaseDate,
    condition
  });
  const data = await res.json();
  return data;
}

/**
 * Get theme information from Rebrickable
 * @param themeId The theme ID
 * @returns The theme details
 */
export async function getThemeById(themeId: number) {
  const res = await apiRequest("GET", `/api/rebrickable/themes/${themeId}`);
  const data = await res.json();
  return data;
}