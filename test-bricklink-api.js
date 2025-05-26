/**
 * Simplified test script for BrickLink API with fixed OAuth implementation
 */

import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Get credentials from environment variables
const CONSUMER_KEY = process.env.BRICKLINK_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.BRICKLINK_CONSUMER_SECRET;
// NOTE: BrickLink has a non-standard OAuth implementation that requires swapping token value and secret
const TOKEN_VALUE = process.env.BRICKLINK_TOKEN_SECRET; // Using TOKEN_SECRET as the value
const TOKEN_SECRET = process.env.BRICKLINK_TOKEN_VALUE; // Using TOKEN_VALUE as the secret

console.log('BrickLink API Test');
console.log('Credentials available:', !!CONSUMER_KEY, !!CONSUMER_SECRET, !!TOKEN_VALUE, !!TOKEN_SECRET);

/**
 * Generate OAuth signature for BrickLink API
 */
function generateOAuthSignature(method, url, params) {
  // Step 1: Create parameter string
  const parameterString = Object.keys(params)
    .sort()
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key].toString())}`)
    .join('&');

  // Step 2: Create signature base string
  const signatureBaseString = [
    method.toUpperCase(),
    encodeURIComponent(url),
    encodeURIComponent(parameterString)
  ].join('&');

  console.log('Signature Base String:', signatureBaseString);

  // Step 3: Create signing key
  const signingKey = `${encodeURIComponent(CONSUMER_SECRET || '')}&${encodeURIComponent(TOKEN_SECRET || '')}`;
  
  // Step 4: Generate signature
  const signature = crypto
    .createHmac('sha1', signingKey)
    .update(signatureBaseString)
    .digest('base64');

  console.log('Generated Signature:', signature);
  
  return signature;
}

/**
 * Make an authenticated request to the BrickLink API
 */
async function apiRequest(endpoint, params = {}, method = 'GET') {
  const baseUrl = 'https://api.bricklink.com/api/store/v1';
  const url = `${baseUrl}${endpoint}`;

  // Generate OAuth parameters
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  
  const oauthParams = {
    oauth_consumer_key: CONSUMER_KEY,
    oauth_token: TOKEN_VALUE,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: '1.0'
  };
  
  // Combine all parameters for signature generation
  const allParams = method === 'GET' 
    ? { ...oauthParams, ...params } 
    : oauthParams;
    
  // Generate signature
  const signature = generateOAuthSignature(method, url, allParams);
  
  // Add signature to OAuth params
  oauthParams.oauth_signature = signature;
  
  // Build Authorization header
  const authHeader = 'OAuth ' + Object.keys(oauthParams)
    .map(key => `${encodeURIComponent(key)}="${encodeURIComponent(oauthParams[key])}"`)
    .join(', ');
  
  console.log('Authorization Header:', authHeader);

  try {
    console.log(`Making API request: ${method} ${url}`);
    
    const response = await axios({
      method,
      url,
      params: method === 'GET' ? params : undefined,
      data: method === 'POST' ? params : undefined,
      headers: {
        'Authorization': authHeader,
        'Accept': 'application/json'
      }
    });
    
    return response.data;
  } catch (error) {
    if (error.response) {
      console.error('API Error Response:', error.response.data);
      throw new Error(`API Error: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
    }
    throw error;
  }
}

/**
 * Test the API with a simple request
 */
async function testApi() {
  try {
    // Test with a colors endpoint (simple endpoint that doesn't require specific permissions)
    const response = await apiRequest('/colors');
    
    console.log('API Response:');
    console.log(JSON.stringify(response, null, 2));
    
    return true;
  } catch (error) {
    console.error('Test failed:', error.message);
    return false;
  }
}

// Run the test
testApi().then(success => {
  console.log('Test result:', success ? 'SUCCESS' : 'FAILURE');
});