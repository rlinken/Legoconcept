/**
 * Test script for BrickLink OAuth 1.0a 
 * This uses a dedicated OAuth 1.0a library
 */

const OAuth = require('oauth-1.0a');
const crypto = require('crypto');
const https = require('https');
const dotenv = require('dotenv');
const url = require('url');

// Load environment variables
dotenv.config();

// API credentials
const consumerKey = process.env.BRICKLINK_CONSUMER_KEY;
const consumerSecret = process.env.BRICKLINK_CONSUMER_SECRET;
const tokenValue = process.env.BRICKLINK_TOKEN_VALUE;
const tokenSecret = process.env.BRICKLINK_TOKEN_SECRET;

console.log('BrickLink OAuth Test Using OAuth 1.0a Library');
console.log('Credentials available:', !!consumerKey, !!consumerSecret, !!tokenValue, !!tokenSecret);

// Initialize OAuth
const oauth = OAuth({
  consumer: {
    key: consumerKey,
    secret: consumerSecret
  },
  signature_method: 'HMAC-SHA1',
  hash_function(baseString, key) {
    return crypto
      .createHmac('sha1', key)
      .update(baseString)
      .digest('base64');
  }
});

// Make a request to the API
function makeRequest(method, requestUrl, token) {
  return new Promise((resolve, reject) => {
    const parsedUrl = url.parse(requestUrl);
    
    // Prepare the request data
    const request_data = {
      url: requestUrl,
      method: method
    };
    
    // Get OAuth authorization header
    const authHeader = oauth.toHeader(oauth.authorize(request_data, token));
    
    console.log('Authorization Header:', authHeader.Authorization);
    
    // Create request options
    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.path,
      method: method,
      headers: {
        ...authHeader,
        'Content-Type': 'application/json'
      }
    };
    
    // Make the request
    const req = https.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log('Response Status Code:', res.statusCode);
        try {
          const parsedData = JSON.parse(data);
          resolve({ statusCode: res.statusCode, data: parsedData });
        } catch (error) {
          resolve({ statusCode: res.statusCode, data: data });
        }
      });
    });
    
    req.on('error', (error) => {
      reject(error);
    });
    
    req.end();
  });
}

// Test OAuth connection
async function testOAuth() {
  try {
    // Token for BrickLink API
    const token = {
      key: tokenValue,
      secret: tokenSecret
    };
    
    // Test with the Colors endpoint (simple GET)
    const url = 'https://api.bricklink.com/api/store/v1/colors';
    
    console.log('Making request to BrickLink API...');
    const response = await makeRequest('GET', url, token);
    
    console.log('API Response:');
    console.log(JSON.stringify(response.data, null, 2));
    
    // Check success - real success would return an array of colors
    const success = response.statusCode === 200 && !response.data.meta;
    
    console.log('Test completed with result:', success ? 'SUCCESS' : 'FAILURE');
    if (!success && response.data.meta) {
      console.log('Error details:', response.data.meta);
    }
    
    return success;
  } catch (error) {
    console.error('Error during OAuth test:', error);
    return false;
  }
}

// Run the test
testOAuth().then(result => {
  process.exit(result ? 0 : 1);
});