/**
 * BrickLink OAuth 1.0a Test Script
 * Following the exact specifications from BrickLink's API documentation:
 * https://www.bricklink.com/v3/api.page
 */

import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Get credentials from environment variables
const consumerKey = process.env.BRICKLINK_CONSUMER_KEY;
const consumerSecret = process.env.BRICKLINK_CONSUMER_SECRET;
const tokenValue = process.env.BRICKLINK_TOKEN_VALUE;
const tokenSecret = process.env.BRICKLINK_TOKEN_SECRET;

console.log('BrickLink API Test Using Official OAuth Implementation Guide');
console.log('Credential check:', !!consumerKey, !!consumerSecret, !!tokenValue, !!tokenSecret);

// Function to generate OAuth signature according to BrickLink specifications
function generateSignature(method, url, params, consumerSecret, tokenSecret) {
  // Step 1: Create parameter string (sorted by key)
  const paramString = Object.keys(params)
    .sort()
    .map(key => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join('&');
  
  // Step 2: Create signature base string
  const baseString = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(paramString)
  ].join('&');
  
  console.log('Signature Base String:', baseString);
  
  // Step 3: Create signing key (exactly as specified by BrickLink)
  const signingKey = `${consumerSecret}&${tokenSecret}`;
  
  // Step 4: Calculate HMAC-SHA1 signature
  const hmac = crypto.createHmac('sha1', signingKey);
  hmac.update(baseString);
  const signature = hmac.digest('base64');
  
  console.log('Generated Signature:', signature);
  return signature;
}

// Function for percent encoding according to OAuth 1.0a spec
function percentEncode(str) {
  return encodeURIComponent(str)
    .replace(/!/g, '%21')
    .replace(/\*/g, '%2A')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

async function testBrickLinkAPI() {
  try {
    // API request parameters
    const method = 'GET';
    const apiUrl = 'https://api.bricklink.com/api/store/v1/items/SET/75192';
    
    // Generate OAuth 1.0a parameters
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = crypto.randomBytes(16).toString('hex');
    
    // OAuth parameters - exactly as specified by BrickLink
    const oauthParams = {
      oauth_consumer_key: consumerKey,
      oauth_token: tokenValue,
      oauth_signature_method: 'HMAC-SHA1',
      oauth_timestamp: timestamp,
      oauth_nonce: nonce,
      oauth_version: '1.0'
    };
    
    // Generate signature
    const signature = generateSignature(
      method,
      apiUrl,
      oauthParams,
      consumerSecret,
      tokenSecret
    );
    
    // Add signature to OAuth parameters
    oauthParams.oauth_signature = signature;
    
    // Build Authorization header string - exactly as specified by BrickLink
    const authHeader = 'OAuth ' + Object.keys(oauthParams)
      .map(key => `${key}="${percentEncode(oauthParams[key])}"`)
      .join(', ');
    
    console.log('Authorization Header:', authHeader);
    
    // Make API request
    console.log(`Making ${method} request to: ${apiUrl}`);
    const response = await axios({
      method,
      url: apiUrl,
      headers: {
        'Authorization': authHeader,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    });
    
    // Process response
    if (response.data && response.data.meta) {
      console.log('Response Status Code:', response.status);
      console.log('API Response Meta:', response.data.meta);
      
      if (response.data.meta.code === 200) {
        console.log('Connection successful!');
        console.log('API Data:', JSON.stringify(response.data.data, null, 2));
        return true;
      } else {
        console.error('API returned error:', response.data.meta);
        return false;
      }
    } else {
      console.error('Unexpected response format:', response.data);
      return false;
    }
  } catch (error) {
    console.error('Request failed:');
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    } else if (error.request) {
      console.error('No response received:', error.request);
    } else {
      console.error('Error:', error.message);
    }
    return false;
  }
}

// Run the test
testBrickLinkAPI().then(result => {
  console.log('Test completed with result:', result ? 'SUCCESS' : 'FAILURE');
});