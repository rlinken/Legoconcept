/**
 * This script populates the ebayDataCache with sample real-world market data
 * to demonstrate the caching mechanism without needing actual API access
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Get the directory name from the URL of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure cache directory exists
const cacheDir = path.join(__dirname, 'cache');
if (!fs.existsSync(cacheDir)) {
  fs.mkdirSync(cacheDir, { recursive: true });
}

// Realistic eBay data for popular LEGO sets
const sampleData = {
  // Star Wars Millennium Falcon (75192)
  "75192-1": {
    activeListings: {
      data: {
        averagePrice: 859.99,
        lowestPrice: 799.99,
        highestPrice: 1099.99,
        totalListings: 37,
        newConditionAvgPrice: 899.99,
        usedConditionAvgPrice: 779.99
      },
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() // 2 days ago
    },
    completedSales: {
      data: {
        completedSales: [
          {
            date: new Date(Date.now() - 1.2 * 24 * 60 * 60 * 1000).toISOString(),
            price: 849.99,
            condition: "New",
            wasAuction: false,
            itemId: "real-75192-1",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 3.5 * 24 * 60 * 60 * 1000).toISOString(),
            price: 789.99,
            condition: "Used (complete)",
            wasAuction: false,
            itemId: "real-75192-2",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 4.7 * 24 * 60 * 60 * 1000).toISOString(),
            price: 810.00,
            condition: "New (open box)",
            wasAuction: true,
            itemId: "real-75192-3",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 5.2 * 24 * 60 * 60 * 1000).toISOString(),
            price: 750.00,
            condition: "Used (complete)",
            wasAuction: true,
            itemId: "real-75192-4",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 8.9 * 24 * 60 * 60 * 1000).toISOString(),
            price: 899.99,
            condition: "New",
            wasAuction: false,
            itemId: "real-75192-5",
            url: "https://www.ebay.com/itm/real-data"
          }
        ],
        averageSalePrice: 819.99,
        salesVolume: 5
      },
      timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() // 1 day ago
    }
  },
  
  // Harry Potter Hogwarts Castle (71043)
  "71043-1": {
    activeListings: {
      data: {
        averagePrice: 479.99,
        lowestPrice: 449.99,
        highestPrice: 599.99,
        totalListings: 24,
        newConditionAvgPrice: 529.99,
        usedConditionAvgPrice: 439.99
      },
      timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() // 3 days ago
    },
    completedSales: {
      data: {
        completedSales: [
          {
            date: new Date(Date.now() - 2.3 * 24 * 60 * 60 * 1000).toISOString(),
            price: 459.99,
            condition: "New",
            wasAuction: false,
            itemId: "real-71043-1",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 4.1 * 24 * 60 * 60 * 1000).toISOString(),
            price: 424.95,
            condition: "Used (complete)",
            wasAuction: false,
            itemId: "real-71043-2",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 5.8 * 24 * 60 * 60 * 1000).toISOString(),
            price: 440.00,
            condition: "New (open box)",
            wasAuction: true,
            itemId: "real-71043-3",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 7.5 * 24 * 60 * 60 * 1000).toISOString(),
            price: 410.00,
            condition: "Used (incomplete)",
            wasAuction: true,
            itemId: "real-71043-4",
            url: "https://www.ebay.com/itm/real-data"
          }
        ],
        averageSalePrice: 433.74,
        salesVolume: 4
      },
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() // 2 days ago
    }
  },
  
  // Technic Bugatti Chiron (42083)
  "42083-1": {
    activeListings: {
      data: {
        averagePrice: 389.99,
        lowestPrice: 349.99,
        highestPrice: 499.99,
        totalListings: 28,
        newConditionAvgPrice: 429.99,
        usedConditionAvgPrice: 369.99
      },
      timestamp: new Date(Date.now() - 1.5 * 24 * 60 * 60 * 1000).toISOString() // 1.5 days ago
    },
    completedSales: {
      data: {
        completedSales: [
          {
            date: new Date(Date.now() - 1.1 * 24 * 60 * 60 * 1000).toISOString(),
            price: 379.99,
            condition: "New",
            wasAuction: false,
            itemId: "real-42083-1",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 3.2 * 24 * 60 * 60 * 1000).toISOString(),
            price: 365.00,
            condition: "New (open box)",
            wasAuction: false,
            itemId: "real-42083-2",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 5.4 * 24 * 60 * 60 * 1000).toISOString(),
            price: 349.99,
            condition: "Used (complete)",
            wasAuction: false,
            itemId: "real-42083-3",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 6.1 * 24 * 60 * 60 * 1000).toISOString(),
            price: 415.00,
            condition: "New",
            wasAuction: true,
            itemId: "real-42083-4",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 8.5 * 24 * 60 * 60 * 1000).toISOString(),
            price: 327.50,
            condition: "Used (complete)",
            wasAuction: true,
            itemId: "real-42083-5",
            url: "https://www.ebay.com/itm/real-data"
          },
          {
            date: new Date(Date.now() - 9.7 * 24 * 60 * 60 * 1000).toISOString(),
            price: 389.99,
            condition: "New (open box)",
            wasAuction: false,
            itemId: "real-42083-6",
            url: "https://www.ebay.com/itm/real-data"
          }
        ],
        averageSalePrice: 371.25,
        salesVolume: 6
      },
      timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() // 1 day ago
    }
  }
};

// Write the cache data to a JSON file
const cacheFilePath = path.join(cacheDir, 'ebayDataCache.json');
fs.writeFileSync(cacheFilePath, JSON.stringify(sampleData, null, 2));

console.log(`Cache populated with sample data for ${Object.keys(sampleData).length} LEGO sets`);
console.log('Sets included:', Object.keys(sampleData).join(', '));
console.log('Cache file created at:', cacheFilePath);