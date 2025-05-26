/**
 * Direct BrickLink API Test Script with OAuth 1.0a
 * 
 * This script implements OAuth 1.0a exactly according to BrickLink's specifications
 * and uses the credentials directly from the environment variables.
 */
require('dotenv').config();
const crypto = require('crypto');
const axios = require('axios');
const querystring = require('querystring');

// OAuth credentials from environment variables
const consumerKey = process.env.BRICKLINK_CONSUMER_KEY;
const consumerSecret = process.env.BRICKLINK_CONSUMER_SECRET;
const tokenValue = process.env.BRICKLINK_TOKEN_VALUE;
const tokenSecret = process.env.BRICKLINK_TOKEN_SECRET;

/**
 * Generates an OAuth 1.0a signature according to BrickLink's specifications
 * @param {string} method HTTP method (GET, POST, etc.)
 * @param {string} url Full URL for the request
 * @param {Object} params Request parameters
 * @returns {string} The generated OAuth signature
 */
function generateSignature(method, url, params) {
  // Create parameter string
  const parameterString = Object.keys(params)
    .sort()
    .map(key => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join('&');

  // Create signature base string
  const signatureBaseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(parameterString)
  ].join('&');

  // Create signing key
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;

  // Generate signature
  const signature = crypto
    .createHmac('sha1', signingKey)
    .update(signatureBaseString)
    .digest('base64');

  return signature;
}

/**
 * Percent-encodes a string according to RFC 3986
 * @param {string} str The string to encode
 * @returns {string} The encoded string
 */
function percentEncode(str) {
  return encodeURIComponent(str)
    .replace(/!/g, '%21')
    .replace(/\*/g, '%2A')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/%20/g, '+');
}

/**
 * Generates the complete Authorization header for OAuth 1.0a
 * @param {string} method HTTP method
 * @param {string} url Request URL
 * @param {Object} params Additional parameters
 * @returns {string} The Authorization header value
 */
function generateAuthHeader(method, url, params = {}) {
  // Create timestamp and nonce
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');

  // Create OAuth parameters
  const oauthParams = {
    oauth_consumer_key: consumerKey,
    oauth_token: tokenValue,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: '1.0'
  };
  
  // Log the actual values used for debugging
  console.log('Debug OAuth parameters:');
  console.log('oauth_consumer_key:', consumerKey);
  console.log('oauth_token:', tokenValue);

  // Combine all parameters for signature generation
  const allParams = { ...oauthParams, ...params };

  // Generate signature
  const signature = generateSignature(method, url, allParams);
  oauthParams.oauth_signature = signature;

  // Create Authorization header
  const authHeader = 'OAuth ' + Object.keys(oauthParams)
    .map(key => `${percentEncode(key)}="${percentEncode(oauthParams[key])}"`)
    .join(', ');

  return authHeader;
}

/**
 * Makes a request to the BrickLink API
 * @param {string} method HTTP method
 * @param {string} endpoint API endpoint
 * @param {Object} params Query parameters
 * @returns {Promise<Object>} The API response
 */
async function makeApiRequest(method, endpoint, params = {}) {
  const baseUrl = 'https://api.bricklink.com/api/store/v1';
  const url = `${baseUrl}${endpoint}`;

  // Generate the Authorization header
  const authHeader = generateAuthHeader(method, url, params);

  console.log(`Making ${method} request to ${url}`);
  console.log('Authorization header:', authHeader);

  try {
    const response = await axios({
      method,
      url,
      params,
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    });

    console.log('Response status:', response.status);
    return response.data;
  } catch (error) {
    console.error('Error making API request:');
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    } else if (error.request) {
      console.error('No response received:', error.request);
    } else {
      console.error('Error setting up request:', error.message);
    }
    throw error;
  }
}

/**
 * Tests a simple GET request to the BrickLink API
 */
async function testGetRequest() {
  try {
    // Test a simple endpoint - get a list of colors
    const result = await makeApiRequest('GET', '/colors');
    console.log('Success! API response:');
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Test failed.');
  }
}

/**
 * Tests a request to get a price guide for a LEGO set
 * @param {string} setNumber The set number to get prices for
 */
async function testPriceGuide(setNumber) {
  try {
    const endpoint = `/items/set/${setNumber}/price`;
    const params = {
      guide_type: 'sold',
      new_or_used: 'N',
      country_code: 'US',
      currency_code: 'USD'
    };
    
    const result = await makeApiRequest('GET', endpoint, params);
    console.log('Price guide results:');
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Price guide request failed.');
  }
}

/**
 * Main function to run all tests
 */
async function runTests() {
  // Check if credentials are available
  if (!consumerKey || !consumerSecret || !tokenValue || !tokenSecret) {
    console.error('Error: BrickLink API credentials not found in environment variables.');
    console.error('Please make sure BRICKLINK_CONSUMER_KEY, BRICKLINK_CONSUMER_SECRET,');
    console.error('BRICKLINK_TOKEN_VALUE, and BRICKLINK_TOKEN_SECRET are set in .env');
    return;
  }

  console.log('BrickLink API Test Script');
  console.log('------------------------');
  console.log('Using Consumer Key:', consumerKey);
  console.log('Using Consumer Secret:', consumerSecret.substring(0, 5) + '...');
  console.log('Using Token Value:', tokenValue);
  console.log('Using Token Secret:', tokenSecret.substring(0, 5) + '...');

  try {
    console.log('\nTesting basic GET request:');
    await testGetRequest();
    
    console.log('\nTesting price guide for set 75192-1 (UCS Millennium Falcon):');
    await testPriceGuide('75192-1');
  } catch (error) {
    console.error('Tests failed with error:', error.message);
  }
}

// Run the tests
runTests();