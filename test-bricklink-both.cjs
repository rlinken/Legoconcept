/**
 * BrickLink API Test Script with OAuth 1.0a
 * Testing with both sets of credentials to determine which is correct
 */
require('dotenv').config();
const crypto = require('crypto');
const axios = require('axios');

// Attempt 1: Using the values as defined in screenshot
const credentials1 = {
  consumerKey: process.env.BRICKLINK_CONSUMER_KEY,
  consumerSecret: process.env.BRICKLINK_CONSUMER_SECRET,
  tokenValue: process.env.BRICKLINK_TOKEN_VALUE,
  tokenSecret: process.env.BRICKLINK_TOKEN_SECRET
};

// Attempt 2: Using the values as currently loaded in environment
const credentials2 = {
  consumerKey: process.env.BRICKLINK_CONSUMER_KEY,
  consumerSecret: process.env.BRICKLINK_CONSUMER_SECRET,
  tokenValue: process.env.BRICKLINK_ENV_TOKEN_VALUE,
  tokenSecret: process.env.BRICKLINK_ENV_TOKEN_SECRET
};

// Attempt 3: Swap token value and secret from the screenshot values
const credentials3 = {
  consumerKey: process.env.BRICKLINK_CONSUMER_KEY,
  consumerSecret: process.env.BRICKLINK_CONSUMER_SECRET,
  tokenValue: process.env.BRICKLINK_TOKEN_SECRET,
  tokenSecret: process.env.BRICKLINK_TOKEN_VALUE
};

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
 * Generate OAuth 1.0a signature
 */
function generateSignature(method, url, params, credentials) {
  // Step 1: Create parameter string
  const paramString = Object.keys(params)
    .sort()
    .map(key => `${percentEncode(key)}=${percentEncode(params[key].toString())}`)
    .join('&');

  // Step 2: Create signature base string
  const signatureBaseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(paramString)
  ].join('&');

  // Step 3: Create signing key
  const signingKey = `${percentEncode(credentials.consumerSecret)}&${percentEncode(credentials.tokenSecret)}`;

  // Step 4: Calculate signature
  const signature = crypto
    .createHmac('sha1', signingKey)
    .update(signatureBaseString)
    .digest('base64');

  return signature;
}

/**
 * Make an authenticated request to the BrickLink API
 */
async function callBrickLinkApi(method, endpoint, credentials, queryParams = {}) {
  const baseUrl = 'https://api.bricklink.com/api/store/v1';
  const url = `${baseUrl}${endpoint}`;
  
  // Generate OAuth parameters
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  
  const oauthParams = {
    oauth_consumer_key: credentials.consumerKey,
    oauth_token: credentials.tokenValue,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: '1.0'
  };
  
  // Combine OAuth params and query params for signature calculation
  const allParams = { ...oauthParams, ...queryParams };
  
  // Generate signature and add to OAuth params
  const signature = generateSignature(method, url, allParams, credentials);
  oauthParams.oauth_signature = signature;
  
  // Build Authorization header
  const authHeader = 'OAuth ' + Object.keys(oauthParams)
    .map(key => `${percentEncode(key)}="${percentEncode(oauthParams[key])}"`)
    .join(', ');
  
  try {
    // Make the API request
    const response = await axios({
      method,
      url,
      params: queryParams,
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    });
    
    return {
      success: true,
      status: response.status,
      data: response.data
    };
  } catch (error) {
    if (error.response) {
      return {
        success: false,
        status: error.response.status,
        data: error.response.data
      };
    }
    return {
      success: false,
      error: error.message
    };
  }
}

// Test with all credential sets
async function testAllCredentials() {
  const endpoint = '/colors';
  
  console.log('BrickLink API Test - Testing Multiple Credential Sets');
  console.log('---------------------------------------------------');
  
  // Test with credentials from screenshot
  console.log('\nAttempt 1: Using credentials as seen in screenshot');
  console.log('Consumer Key:', credentials1.consumerKey);
  console.log('Token Value:', credentials1.tokenValue.substring(0, 6) + '...');
  console.log('Token Secret:', credentials1.tokenSecret.substring(0, 6) + '...');
  
  const result1 = await callBrickLinkApi('GET', endpoint, credentials1);
  console.log('Result:', result1.status, result1.success ? 'SUCCESS' : 'FAILED');
  console.log(JSON.stringify(result1.data, null, 2));
  
  // Test with environment values
  console.log('\nAttempt 2: Using current environment values');
  console.log('Consumer Key:', credentials2.consumerKey);
  console.log('Token Value:', credentials2.tokenValue.substring(0, 6) + '...');
  console.log('Token Secret:', credentials2.tokenSecret.substring(0, 6) + '...');
  
  const result2 = await callBrickLinkApi('GET', endpoint, credentials2);
  console.log('Result:', result2.status, result2.success ? 'SUCCESS' : 'FAILED');
  console.log(JSON.stringify(result2.data, null, 2));
  
  // Test with swapped token value/secret from screenshot
  console.log('\nAttempt 3: Using swapped token value/secret from screenshot');
  console.log('Consumer Key:', credentials3.consumerKey);
  console.log('Token Value:', credentials3.tokenValue.substring(0, 6) + '...');
  console.log('Token Secret:', credentials3.tokenSecret.substring(0, 6) + '...');
  
  const result3 = await callBrickLinkApi('GET', endpoint, credentials3);
  console.log('Result:', result3.status, result3.success ? 'SUCCESS' : 'FAILED');
  console.log(JSON.stringify(result3.data, null, 2));
}

// Run tests
testAllCredentials().catch(console.error);