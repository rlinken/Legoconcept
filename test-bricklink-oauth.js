/**
 * Test script for BrickLink OAuth 1.0a 
 * This uses a more direct approach to test the connection
 */

import axios from 'axios';
import crypto from 'crypto';
import OAuth from 'oauth-1.0a';
import dotenv from 'dotenv';

dotenv.config();

// Get the credentials from environment variables
const CONSUMER_KEY = process.env.BRICKLINK_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.BRICKLINK_CONSUMER_SECRET;
const TOKEN_VALUE = process.env.BRICKLINK_TOKEN_VALUE;
const TOKEN_SECRET = process.env.BRICKLINK_TOKEN_SECRET;

console.log('Credentials loaded:');
console.log('Consumer Key exists:', !!CONSUMER_KEY);
console.log('Consumer Secret exists:', !!CONSUMER_SECRET);  
console.log('Token Value exists:', !!TOKEN_VALUE);
console.log('Token Secret exists:', !!TOKEN_SECRET);

// Initialize OAuth 1.0a
const oauth = new OAuth({
  consumer: {
    key: CONSUMER_KEY || '',
    secret: CONSUMER_SECRET || '',
  },
  signature_method: 'HMAC-SHA1',
  hash_function(baseString, key) {
    return crypto
      .createHmac('sha1', key)
      .update(baseString)
      .digest('base64');
  },
});

async function testOAuth() {
  const url = 'https://api.bricklink.com/api/store/v1/items/SET/75192';
  const method = 'GET';
  
  // For OAuth 1.0a, we create a request object
  const requestData = {
    url,
    method,
  };
  
  // Get the OAuth authorization header
  const authorization = oauth.authorize(requestData, {
    key: TOKEN_VALUE || '',
    secret: TOKEN_SECRET || '',
  });
  
  // Log the signature components for debugging
  console.log('Authorization components:');
  console.log(authorization);
  
  // Convert to headers
  const headers = oauth.toHeader(authorization);
  console.log('Authorization header:');
  console.log(headers);
  
  try {
    console.log('Making request to BrickLink API...');
    const response = await axios({
      url,
      method,
      headers: {
        ...headers,
        'Accept': 'application/json',
      },
      timeout: 10000,
    });
    
    console.log('Response status:', response.status);
    
    if (response.data && response.data.meta && response.data.meta.code === 200) {
      console.log('Successfully connected to BrickLink API!');
      console.log('Response data:');
      console.log(JSON.stringify(response.data.data, null, 2));
      return true;
    } else {
      console.error('BrickLink API error response:', response.data);
      return false;
    }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('Request failed:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data
      });
    } else {
      console.error('Unknown error:', error);
    }
    return false;
  }
}

testOAuth().then(success => {
  console.log('Test completed with status:', success ? 'SUCCESS' : 'FAILURE');
});