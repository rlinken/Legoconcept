/**
 * BrickLink API Test Script with OAuth 1.0a
 * This version fixes the previous token value issues and strictly follows BrickLink's specs
 */
require('dotenv').config();
const crypto = require('crypto');
const axios = require('axios');

// BrickLink API credentials
const consumerKey = process.env.BRICKLINK_CONSUMER_KEY;
const consumerSecret = process.env.BRICKLINK_CONSUMER_SECRET;
const tokenValue = process.env.BRICKLINK_TOKEN_VALUE;
const tokenSecret = process.env.BRICKLINK_TOKEN_SECRET;

// Debug environment variables
console.log('Raw ENV values:');
console.log('BRICKLINK_TOKEN_VALUE:', process.env.BRICKLINK_TOKEN_VALUE);
console.log('BRICKLINK_TOKEN_SECRET:', process.env.BRICKLINK_TOKEN_SECRET);

// Log the credentials for debugging
console.log('BrickLink API Test');
console.log('-----------------');
console.log('Consumer Key:', consumerKey);
console.log('Consumer Secret:', consumerSecret.substring(0, 5) + '...');
console.log('Token Value:', tokenValue);
console.log('Token Secret:', tokenSecret.substring(0, 5) + '...');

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
function generateSignature(method, url, params) {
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
  
  console.log('Signature Base String:', signatureBaseString);

  // Step 3: Create signing key
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  console.log('Signing Key (first 10 chars):', signingKey.substring(0, 10) + '...');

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
async function callBrickLinkApi(method, endpoint, queryParams = {}) {
  const baseUrl = 'https://api.bricklink.com/api/store/v1';
  const url = `${baseUrl}${endpoint}`;
  
  // Generate OAuth parameters
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  
  const oauthParams = {
    oauth_consumer_key: consumerKey,
    oauth_token: tokenValue,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: '1.0'
  };
  
  // Combine OAuth params and query params for signature calculation
  const allParams = { ...oauthParams, ...queryParams };
  
  // Generate signature and add to OAuth params
  const signature = generateSignature(method, url, allParams);
  oauthParams.oauth_signature = signature;
  
  console.log('Calculated Signature:', signature);
  
  // Build Authorization header
  const authHeader = 'OAuth ' + Object.keys(oauthParams)
    .map(key => `${percentEncode(key)}="${percentEncode(oauthParams[key])}"`)
    .join(', ');
  
  console.log('Auth Header:', authHeader);
  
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
    
    console.log('Response Status:', response.status);
    return response.data;
  } catch (error) {
    console.error('API Request Error:');
    if (error.response) {
      console.error(`Status: ${error.response.status}`);
      console.error('Response Data:', error.response.data);
    } else {
      console.error(error.message);
    }
    throw error;
  }
}

// Test functions
async function testGetColors() {
  console.log('\nTesting GET /colors endpoint:');
  try {
    const result = await callBrickLinkApi('GET', '/colors');
    console.log('Result:', JSON.stringify(result, null, 2));
    return result;
  } catch (error) {
    console.error('Test failed');
    return null;
  }
}

async function testGetSetPrices(setNumber) {
  console.log(`\nTesting GET price guide for set ${setNumber}:`);
  try {
    const result = await callBrickLinkApi('GET', `/items/set/${setNumber}/price`, {
      guide_type: 'sold',
      new_or_used: 'N'
    });
    console.log('Result:', JSON.stringify(result, null, 2));
    return result;
  } catch (error) {
    console.error('Test failed');
    return null;
  }
}

// Run tests
async function runAllTests() {
  await testGetColors();
  await testGetSetPrices('75192-1');
}

runAllTests().catch(console.error);