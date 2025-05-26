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
// IMPORTANT: BrickLink requires swapping token value and secret for correct OAuth
const TOKEN_VALUE = process.env.BRICKLINK_TOKEN_SECRET; // Using TOKEN_SECRET as value
const TOKEN_SECRET = process.env.BRICKLINK_TOKEN_VALUE; // Using TOKEN_VALUE as secret

// Print the first few characters of each credential (for debugging)
console.log('CONSUMER_KEY starts with:', CONSUMER_KEY ? CONSUMER_KEY.substring(0, 4) + '...' : 'undefined');
console.log('CONSUMER_SECRET starts with:', CONSUMER_SECRET ? CONSUMER_SECRET.substring(0, 4) + '...' : 'undefined');
console.log('TOKEN_VALUE starts with:', TOKEN_VALUE ? TOKEN_VALUE.substring(0, 4) + '...' : 'undefined');
console.log('TOKEN_SECRET starts with:', TOKEN_SECRET ? TOKEN_SECRET.substring(0, 4) + '...' : 'undefined');

console.log('Credentials loaded:');
console.log('Consumer Key exists:', !!CONSUMER_KEY);
console.log('Consumer Secret exists:', !!CONSUMER_SECRET);  
console.log('Token Value exists:', !!TOKEN_VALUE);
console.log('Token Secret exists:', !!TOKEN_SECRET);

// Custom OAuth implementation specifically for BrickLink
function generateOAuthSignature(method, url, params, consumerSecret, tokenSecret) {
  // Step 1: Create parameter string
  const sortedParams = Object.keys(params).sort().map(key => {
    return `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`;
  }).join('&');
  
  // Step 2: Create signature base string
  const baseString = [
    method.toUpperCase(),
    encodeURIComponent(url),
    encodeURIComponent(sortedParams)
  ].join('&');
  
  console.log('Base string:', baseString);
  
  // Step 3: Create signing key - raw, without encoding
  const signingKey = `${consumerSecret}&${tokenSecret}`;
  console.log('Signing key (format only):', 'Using raw secrets without encoding');
  
  // Step 4: Calculate signature
  const signature = crypto
    .createHmac('sha1', signingKey)
    .update(baseString)
    .digest('base64');
    
  console.log('Generated signature:', signature);
  return signature;
}

// Initialize standard OAuth 1.0a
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
  // Parse the URL to ensure proper signature calculation
  const baseUrl = 'https://api.bricklink.com/api/store/v1/items/SET/75192';
  const method = 'GET';
  
  // Current timestamp and nonce
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = crypto.randomBytes(16).toString('hex');
  
  // Create OAuth parameters
  const oauthParams = {
    oauth_consumer_key: CONSUMER_KEY || '',
    oauth_token: TOKEN_VALUE || '',
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp.toString(),
    oauth_nonce: nonce,
    oauth_version: '1.0'
  };
  
  // Generate signature using our custom function
  const signature = generateOAuthSignature(
    method, 
    baseUrl, 
    oauthParams, 
    CONSUMER_SECRET || '', 
    TOKEN_SECRET || ''
  );
  
  // Add signature to parameters
  oauthParams.oauth_signature = signature;
  
  // Create authorization header string
  const authHeaderParts = Object.keys(oauthParams).map(key => {
    return `${encodeURIComponent(key)}="${encodeURIComponent(oauthParams[key])}"`;
  }).join(', ');
  
  const authHeader = `OAuth ${authHeaderParts}`;
  
  console.log('Authorization header:');
  console.log(authHeader);
  
  try {
    console.log('Making request to BrickLink API...');
    const response = await axios({
      url: baseUrl, // Use the same URL that was used for signature generation
      method,
      headers: {
        'Authorization': authHeader,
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