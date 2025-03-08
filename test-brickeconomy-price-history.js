/**
 * Test script for Brick Economy price history API integration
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

async function testPriceHistoryAPI() {
  console.log('Testing Brick Economy price history API...');
  console.log('API Key available:', !!API_KEY);
  console.log('API Key starts with:', API_KEY.substring(0, 5) + '...');

  try {
    // Try the price history endpoint 
    const response = await axios.get(`${API_BASE_URL}/set/75192/price-history`, {
      headers: {
        'x-apikey': API_KEY,
        'Accept': 'application/json'
      },
      timeout: 10000
    });

    console.log('API Response status:', response.status);
    console.log('API Response structure:', Object.keys(response.data));
    
    if (response.data.data && Array.isArray(response.data.data)) {
      console.log('Data sample (first 2 items):', JSON.stringify(response.data.data.slice(0, 2), null, 2));
    } else {
      console.log('Full response data:', JSON.stringify(response.data, null, 2));
    }

    console.log('Test succeeded! The price history API connection is working.');
  } catch (error) {
    console.error('API connection test failed:');

    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
      console.error('Headers:', error.response.headers);
    } else if (error.request) {
      // The request was made but no response was received
      console.error('No response received from the server');
      console.error('Request:', error.request);
    } else {
      // Something happened in setting up the request that triggered an Error
      console.error('Error setting up the request:', error.message);
    }
  }
}

// Run the test
testPriceHistoryAPI().catch(err => {
  console.error('Unhandled error during test:', err);
});