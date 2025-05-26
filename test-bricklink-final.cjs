/**
 * BrickLink API Final Test
 * Using the third approach that got us to an IP error (not signature error)
 */
require('dotenv').config();
const crypto = require('crypto');
const axios = require('axios');
const fs = require('fs');

// Directly read the .env file to ensure we have the right values
let envVars = {};
const envContent = fs.readFileSync('.env', 'utf8');
envContent.split('\n').forEach(line => {
  if (line.trim() && !line.startsWith('#')) {
    const [key, value] = line.split('=');
    if (key && value) {
      envVars[key.trim()] = value.trim();
    }
  }
});

// Print all environment variables related to BrickLink
console.log('Environment Variables:');
Object.keys(envVars).forEach(key => {
  if (key.includes('BRICKLINK')) {
    console.log(`${key}: ${envVars[key]}`);
  }
});

// Important: SWAP the token value and secret to see if this works
// This is the approach that previously got us to the IP error
const consumerKey = envVars.BRICKLINK_CONSUMER_KEY;
const consumerSecret = envVars.BRICKLINK_CONSUMER_SECRET;
// Swap these
const tokenValue = envVars.BRICKLINK_TOKEN_SECRET;
const tokenSecret = envVars.BRICKLINK_TOKEN_VALUE;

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
  // Create parameter string
  const paramString = Object.keys(params)
    .sort()
    .map(key => `${percentEncode(key)}=${percentEncode(params[key].toString())}`)
    .join('&');

  // Create signature base string
  const signatureBaseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(paramString)
  ].join('&');

  console.log('Signature Base String:', signatureBaseString);

  // Create signing key
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  console.log('Signing Key (first 10 chars):', signingKey.substring(0, 10) + '...');

  // Calculate signature
  const signature = crypto
    .createHmac('sha1', signingKey)
    .update(signatureBaseString)
    .digest('base64');

  console.log('Calculated Signature:', signature);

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
  
  // Generate signature
  const signature = generateSignature(method, url, allParams);
  
  // Add signature to OAuth params
  const oauthParamsWithSignature = {
    ...oauthParams,
    oauth_signature: signature
  };
  
  // Build Authorization header
  const authHeader = 'OAuth ' + Object.keys(oauthParamsWithSignature)
    .map(key => `${percentEncode(key)}="${percentEncode(oauthParamsWithSignature[key])}"`)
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
    
    console.log(`Response Status: ${response.status}`);
    return {
      success: true,
      status: response.status,
      data: response.data
    };
  } catch (error) {
    console.log(`Error Status: ${error.response?.status || 'No status'}`);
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

async function testBrickLinkConnection() {
  console.log('BrickLink API Test (Token Value/Secret SWAPPED)');
  console.log('-------------------------------------------');
  console.log('Consumer Key:', consumerKey);
  console.log('Consumer Secret:', consumerSecret.substring(0, 7) + '...');
  console.log('Token Value (using SECRET):', tokenValue.substring(0, 7) + '...');
  console.log('Token Secret (using VALUE):', tokenSecret.substring(0, 7) + '...');
  console.log('\nTesting GET /colors endpoint:');
  
  const colorsResult = await callBrickLinkApi('GET', '/colors');
  console.log('Result:', JSON.stringify(colorsResult.data, null, 2));
  
  if (colorsResult.success && colorsResult.data.meta && colorsResult.data.meta.code === 200) {
    console.log('\nConnection successful! Testing set details endpoint:');
    
    // Test the set details endpoint with a specific set number
    console.log('\nTesting GET set details for 75192-1 (UCS Millennium Falcon):');
    const setResult = await callBrickLinkApi('GET', '/items/set/75192-1');
    console.log('Result:', JSON.stringify(setResult.data, null, 2));
    
    // Test the price guide endpoint
    console.log('\nTesting GET price guide for 75192-1:');
    const priceResult = await callBrickLinkApi('GET', '/items/set/75192-1/price', {
      guide_type: 'sold',
      new_or_used: 'N'
    });
    console.log('Result:', JSON.stringify(priceResult.data, null, 2));
  }
}

testBrickLinkConnection().catch(console.error);