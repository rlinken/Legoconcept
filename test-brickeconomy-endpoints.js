/**
 * Test script for various Brick Economy API endpoints
 */
import axios from 'axios';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

const API_KEY = process.env.BRICK_ECONOMY_API_KEY || '7ce983ec-a65f-4e56-a778-dfd1a2f57020';
const API_BASE_URL = 'https://www.brickeconomy.com/api/v1';

async function testPriceHistoryEndpoint() {
  console.log('===== Testing Brick Economy Price History API =====');
  console.log('API Key available:', !!API_KEY);
  console.log('API Key starts with:', API_KEY.substring(0, 5) + '...');

  try {
    // Try the price history endpoint with period parameter
    const response = await axios.get(`${API_BASE_URL}/set/75192/price-history`, {
      params: {
        period: '1year'
      },
      headers: {
        'x-apikey': API_KEY,
        'Accept': 'application/json'
      },
      timeout: 10000
    });

    console.log('API Response status:', response.status);
    console.log('API Response structure:', Object.keys(response.data));
    
    if (response.data.data && Array.isArray(response.data.data)) {
      console.log(`Found ${response.data.data.length} price history points`);
      console.log('Sample (first 2 items):', JSON.stringify(response.data.data.slice(0, 2), null, 2));
    } else {
      console.log('Response is not in expected array format');
      console.log('Data preview:', JSON.stringify(response.data, null, 2).substring(0, 500) + '...');
    }

    console.log('Price history API test succeeded!');
  } catch (error) {
    console.error('Price history API test failed:');
    logError(error);
  }
}

async function testSearchEndpoint() {
  console.log('\n===== Testing Brick Economy Search API =====');

  try {
    // Try the search endpoint
    const response = await axios.get(`${API_BASE_URL}/search/sets`, {
      params: {
        query: 'millennium falcon',
        limit: 5
      },
      headers: {
        'x-apikey': API_KEY,
        'Accept': 'application/json'
      },
      timeout: 10000
    });

    console.log('API Response status:', response.status);
    console.log('API Response structure:', Object.keys(response.data));
    
    if (response.data.data && Array.isArray(response.data.data)) {
      console.log(`Found ${response.data.data.length} search results`);
      console.log('Sample results:', JSON.stringify(response.data.data.slice(0, 2), null, 2));
    } else {
      console.log('Response is not in expected array format');
      console.log('Data preview:', JSON.stringify(response.data, null, 2).substring(0, 500) + '...');
    }

    console.log('Search API test succeeded!');
  } catch (error) {
    console.error('Search API test failed:');
    logError(error);
  }
}

function logError(error) {
  if (error.response) {
    // The request was made and the server responded with a status code outside 2xx
    console.error('Status:', error.response.status);
    console.error('Data:', error.response.data);
    console.error('Headers:', error.response.headers);
  } else if (error.request) {
    // The request was made but no response was received
    console.error('No response received from the server');
  } else {
    // Something happened in setting up the request that triggered an Error
    console.error('Error setting up the request:', error.message);
  }
}

// Run the tests
async function runAllTests() {
  try {
    await testPriceHistoryEndpoint();
    await testSearchEndpoint();
    console.log('\n===== All tests completed =====');
  } catch (err) {
    console.error('\n===== Test suite failed =====', err);
  }
}

runAllTests();