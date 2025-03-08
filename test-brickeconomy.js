/**
 * Test script for Brick Economy API integration
 */

import 'dotenv/config';
import axios from 'axios';

// Constants
const API_BASE_URL = 'https://www.brickeconomy.com/api/v1';
const API_KEY = process.env.BRICK_ECONOMY_API_KEY;

// Test the API connection
async function testConnection() {
  if (!API_KEY) {
    console.error('Error: BRICK_ECONOMY_API_KEY environment variable not set');
    return;
  }

  console.log('Testing Brick Economy API connection...');
  console.log('API Key available:', !!API_KEY);
  console.log('API Key starts with:', API_KEY.substring(0, 5) + '...');

  try {
    // Try a simple endpoint to check if the API key works
    const response = await axios.get(`${API_BASE_URL}/sets/75192`, {
      headers: {
        'x-apikey': API_KEY, // Using x-apikey header format as specified in the docs
        'Accept': 'application/json'
      },
      params: {
        include: 'marketData,details'
      },
      timeout: 10000
    });

    console.log('API Response status:', response.status);
    console.log('API Response data:', JSON.stringify(response.data, null, 2));

    console.log('Test succeeded! The API connection is working.');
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
testConnection().catch(err => {
  console.error('Unhandled error during test:', err);
});