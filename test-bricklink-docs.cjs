/**
 * BrickLink API Test Script
 * Using the exact approach from BrickLink documentation
 * https://www.bricklink.com/v3/api.page
 */
require('dotenv').config();
const crypto = require('crypto');
const axios = require('axios');
const fs = require('fs');

// Load from environment
const envVars = {
  consumerKey: process.env.BRICKLINK_CONSUMER_KEY,
  consumerSecret: process.env.BRICKLINK_CONSUMER_SECRET,
  tokenValue: process.env.BRICKLINK_TOKEN_VALUE,
  tokenSecret: process.env.BRICKLINK_TOKEN_SECRET
};

console.log('Environment variables:');
console.log('Consumer Key:', envVars.consumerKey);
console.log('Consumer Secret:', envVars.consumerSecret?.substring(0, 10) + '...');
console.log('Token Value:', envVars.tokenValue?.substring(0, 10) + '...');
console.log('Token Secret:', envVars.tokenSecret?.substring(0, 10) + '...');

/**
 * RFC 3986 compliant percent encoding function
 */
function percentEncode(str) {
  return encodeURIComponent(str)
    .replace(/!/g, '%21')
    .replace(/\*/g, '%2A')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

/**
 * Function to generate OAuth 1.0a signature following BrickLink's exact specs
 */
function generateSignature(method, baseUrl, endpoint, params, consumerSecret, tokenSecret) {
  // Step 1: Get list of parameters and sort them
  const allParams = { ...params };
  
  // Convert parameter list to a string
  const paramString = Object.keys(allParams)
    .sort() // Ensure parameter names are in ascending order
    .map(key => `${percentEncode(key)}=${percentEncode(allParams[key])}`)
    .join('&');
  
  // Step 2: Create signature base string
  const url = baseUrl + endpoint;
  const signatureBaseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(paramString)
  ].join('&');
  
  console.log('Signature Base String:', signatureBaseString);
  
  // Step 3: Create signing key
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  console.log('Signing Key:', signingKey.substring(0, 10) + '...');
  
  // Step 4: Calculate HMAC-SHA1 signature
  const hmac = crypto.createHmac('sha1', signingKey);
  const signature = hmac.update(signatureBaseString).digest('base64');
  
  console.log('Calculated Signature:', signature);
  
  return signature;
}

/**
 * Make a direct API request to BrickLink following their documentation
 */
async function makeApiRequest(endpoint) {
  const baseUrl = 'https://api.bricklink.com/api/store/v1';
  const method = 'GET';

  // Create required OAuth parameters
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  
  const oauthParams = {
    oauth_consumer_key: envVars.consumerKey,
    oauth_token: envVars.tokenValue,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: '1.0'
  };
  
  // Generate signature
  const signature = generateSignature(
    method, 
    baseUrl, 
    endpoint, 
    oauthParams, 
    envVars.consumerSecret, 
    envVars.tokenSecret
  );
  
  // Add signature to parameters
  oauthParams.oauth_signature = signature;
  
  // Build Authorization header
  const authHeader = 'OAuth ' + Object.keys(oauthParams)
    .map(key => `${key}="${percentEncode(oauthParams[key])}"`)
    .join(', ');
  
  console.log('Authorization Header:', authHeader);
  
  // Make API request
  try {
    const response = await axios({
      method: method,
      url: baseUrl + endpoint,
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`Response Status: ${response.status}`);
    return response.data;
  } catch (error) {
    console.error(`Error Status: ${error.response?.status || 'Unknown'}`);
    if (error.response && error.response.data) {
      return error.response.data;
    }
    throw error;
  }
}

/**
 * Main test function
 */
async function testBrickLinkApi() {
  console.log('Testing BrickLink API (Following Documentation Precisely)');
  console.log('-----------------------------------------------------');
  
  try {
    // Test the colors endpoint
    console.log('\nTesting GET /colors endpoint:');
    const colorsResult = await makeApiRequest('/colors');
    console.log('Result:', JSON.stringify(colorsResult, null, 2));
    
    // Only continue if first request was successful
    if (colorsResult.meta && colorsResult.meta.code === 200) {
      // Test getting a specific LEGO set
      console.log('\nTesting GET /items/set/75192-1 endpoint:');
      const setResult = await makeApiRequest('/items/set/75192-1');
      console.log('Result:', JSON.stringify(setResult, null, 2));
    }
  } catch (error) {
    console.error('API test failed:', error.message);
  }
}

// Run the test
testBrickLinkApi();