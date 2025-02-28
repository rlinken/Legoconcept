import { Request, Response } from 'express';
import { log } from '../vite';
import { storage } from '../storage';
import * as rebrickableApi from './rebrickableApi';
import { InsertLegoSet } from '@shared/schema';

/**
 * Search for LEGO sets by query term
 * @param req Request with search query
 * @param res Response object
 */
export async function searchSets(req: Request, res: Response) {
  try {
    const { query, page = '1', pageSize = '20' } = req.query;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Search query is required' });
    }
    
    const results = await rebrickableApi.searchSets(
      query, 
      parseInt(page as string), 
      parseInt(pageSize as string)
    );
    
    res.json(results);
  } catch (error) {
    log(`Error searching sets: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to search sets' });
  }
}

/**
 * Fetch set details by set number
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetByNumber(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    // First check if the set exists in our database
    const existingSet = await storage.getLegoSetByNumber(setNumber);
    if (existingSet) {
      return res.json(existingSet);
    }
    
    // If not found in DB, fetch from Rebrickable
    const rebrickableSet = await rebrickableApi.getSetByNumber(setNumber);
    if (!rebrickableSet) {
      return res.status(404).json({ error: 'Set not found' });
    }
    
    // Convert to our app's format
    const legoSet = await rebrickableApi.convertToLegoSet(rebrickableSet);
    
    // Store in our database for future requests
    const savedSet = await storage.createLegoSet(legoSet);
    
    res.json(savedSet);
  } catch (error) {
    log(`Error fetching set: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to fetch set' });
  }
}

/**
 * Get parts list for a LEGO set
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetParts(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    const partsData = await rebrickableApi.getSetParts(setNumber);
    
    // Enhance the parts data with more useful information for our UI
    const enhancedParts = partsData.results.map(part => {
      // Categorize parts based on part_cat_id or name patterns
      let category = 'other';
      
      // Simple categorization logic - would be more sophisticated in a real app
      if (part.name.toLowerCase().includes('brick')) {
        category = 'bricks';
      } else if (part.name.toLowerCase().includes('plate')) {
        category = 'plates';
      } else if (part.name.toLowerCase().includes('tile')) {
        category = 'tiles';
      } else if (part.name.toLowerCase().includes('technic')) {
        category = 'technic';
      } else if (part.name.toLowerCase().includes('minifig')) {
        category = 'minifig';
      } else if (
        part.name.toLowerCase().includes('slope') || 
        part.name.toLowerCase().includes('window') || 
        part.name.toLowerCase().includes('door')
      ) {
        category = 'special';
      }
      
      // Estimate part value based on rarity and size
      // Real implementation would use BrickLink price data
      const partSize = part.name.length; // Just a proxy for size/complexity
      const basePrice = 0.05 + (partSize * 0.002);
      const estimatedValue = parseFloat((basePrice * part.quantity).toFixed(2));
      
      return {
        ...part,
        category,
        estimatedValue,
        unitPrice: parseFloat(basePrice.toFixed(2)),
      };
    });
    
    res.json({
      count: partsData.count,
      parts: enhancedParts,
      categories: {
        bricks: enhancedParts.filter(p => p.category === 'bricks'),
        plates: enhancedParts.filter(p => p.category === 'plates'),
        tiles: enhancedParts.filter(p => p.category === 'tiles'),
        technic: enhancedParts.filter(p => p.category === 'technic'),
        minifig: enhancedParts.filter(p => p.category === 'minifig'),
        special: enhancedParts.filter(p => p.category === 'special'),
        other: enhancedParts.filter(p => p.category === 'other'),
      }
    });
  } catch (error) {
    log(`Error fetching set parts: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to fetch set parts' });
  }
}

/**
 * Get minifigures included in a LEGO set
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetMinifigures(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    const minifigData = await rebrickableApi.getSetMinifigures(setNumber);
    
    // Enhance minifig data with value estimates
    const enhancedMinifigs = minifigData.results.map((minifig, index) => {
      // Determine if the minifig is rare based on piece count
      // Higher piece count usually means more detailed/valuable
      const isRare = minifig.num_parts > 5 || index % 3 === 0; // For demo, make some randomly rare
      
      // Calculate estimated value
      // In reality, this would be based on actual market data
      let baseValue = 4.99;
      if (isRare) baseValue = 8.99;
      if (minifig.name.toLowerCase().includes('exclusive')) baseValue = 14.99;
      
      return {
        ...minifig,
        isRare,
        estimatedValue: baseValue,
      };
    });
    
    res.json({
      count: minifigData.count,
      minifigures: enhancedMinifigs,
      totalValue: enhancedMinifigs.reduce((sum, minifig) => sum + minifig.estimatedValue, 0),
      rareCount: enhancedMinifigs.filter(minifig => minifig.isRare).length,
    });
  } catch (error) {
    log(`Error fetching set minifigures: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to fetch set minifigures' });
  }
}

/**
 * Get price history for a LEGO set combining data from multiple sources
 * @param req Request with set number
 * @param res Response object
 */
export async function getSetPriceHistory(req: Request, res: Response) {
  try {
    const { setNumber } = req.params;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    // Get set data first
    const rebrickableSet = await rebrickableApi.getSetByNumber(setNumber);
    if (!rebrickableSet) {
      return res.status(404).json({ error: 'Set not found' });
    }
    
    // In a real implementation, we would fetch price data from multiple sources:
    // 1. BrickLink for historical sales data
    // 2. eBay for current auction prices
    // 3. StockX for marketplace trends
    // 4. Amazon for retail prices
    
    // For now, let's simulate price history
    const releaseYear = rebrickableSet.year;
    const pricePoints = generatePriceHistory(rebrickableSet, releaseYear);
    
    res.json(pricePoints);
  } catch (error) {
    log(`Error fetching price history: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to fetch price history' });
  }
}

/**
 * Add a LEGO set to the database from external API
 * @param req Request with set number to add
 * @param res Response object
 */
export async function addSetFromRebrickable(req: Request, res: Response) {
  try {
    const { setNumber } = req.body;
    
    if (!setNumber) {
      return res.status(400).json({ error: 'Set number is required' });
    }
    
    // Check if set already exists
    const existingSet = await storage.getLegoSetByNumber(setNumber);
    if (existingSet) {
      return res.status(409).json({ error: 'Set already exists', set: existingSet });
    }
    
    // Fetch from Rebrickable
    const rebrickableSet = await rebrickableApi.getSetByNumber(setNumber);
    if (!rebrickableSet) {
      return res.status(404).json({ error: 'Set not found on Rebrickable' });
    }
    
    // Convert to our app's format
    const legoSet = await rebrickableApi.convertToLegoSet(rebrickableSet);
    
    // Store in our database
    const savedSet = await storage.createLegoSet(legoSet);
    
    res.status(201).json(savedSet);
  } catch (error) {
    log(`Error adding set from Rebrickable: ${error}`, 'api');
    res.status(500).json({ error: 'Failed to add set' });
  }
}

/**
 * Generate simulated price history for a LEGO set
 * @param set The Rebrickable set data
 * @param releaseYear The year the set was released
 * @returns Array of price points
 */
function generatePriceHistory(set: rebrickableApi.RebrickableSet, releaseYear: number) {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  
  // Base retail price estimate
  const basePrice = set.num_parts * 0.10;
  
  // Array to hold price points
  const pricePoints = [];
  
  // Generate price points for each month from release to now
  // Assume 1st of month for simplicity
  let currentDate = new Date(releaseYear, 0, 1); // Jan 1st of release year
  const endDate = new Date(currentYear, currentMonth, 1);
  
  // If the set is very old, only generate points for the last 3 years
  if (releaseYear < currentYear - 3) {
    currentDate = new Date(currentYear - 3, 0, 1);
  }
  
  let lastPrice = basePrice;
  const sources = ['BrickLink', 'eBay', 'Amazon', 'BrickOwl', 'StockX'];
  
  // Generate price points at monthly intervals
  while (currentDate <= endDate) {
    const source = sources[Math.floor(Math.random() * sources.length)];
    
    // Calculate price change factors
    const ageInYears = (currentDate.getFullYear() - releaseYear) + (currentDate.getMonth() / 12);
    const isRetired = ageInYears > 2; // Assume sets retire after 2 years
    
    // Price appreciation factors
    let marketFactor = 1.0;
    if (isRetired) {
      // Retired sets typically increase in value
      marketFactor = 1 + (ageInYears - 2) * 0.05; // 5% increase per year after retirement
    } else {
      // Active sets may have discounts or promotions
      marketFactor = 0.95 + (Math.random() * 0.15); // 0.95 to 1.10
    }
    
    // Add seasonal variations
    const month = currentDate.getMonth();
    if (month === 10 || month === 11) { // Nov-Dec holiday season
      marketFactor *= 1.05; // Higher prices during holidays
    } else if (month >= 5 && month <= 7) { // Summer months
      marketFactor *= 0.98; // Slight discount during summer
    }
    
    // Randomize slightly for realism
    const randomFactor = 0.98 + (Math.random() * 0.04); // 0.98 to 1.02
    
    // Calculate new price with all factors
    let newPrice = basePrice * marketFactor * randomFactor;
    
    // Ensure some continuity with last price
    newPrice = lastPrice * 0.9 + newPrice * 0.1;
    
    // Round to two decimal places
    newPrice = Math.round(newPrice * 100) / 100;
    
    // Create price point
    pricePoints.push({
      date: currentDate.toISOString().split('T')[0],
      price: newPrice,
      source,
      condition: Math.random() > 0.7 ? 'Used' : 'New',
      url: `https://example.com/listing/${set.set_num}${Math.floor(Math.random() * 1000)}`
    });
    
    // Save last price for continuity
    lastPrice = newPrice;
    
    // Move to next month
    currentDate.setMonth(currentDate.getMonth() + 1);
  }
  
  return pricePoints;
}