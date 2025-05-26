/**
 * A simplified BrickLink OAuth test using just crypto and https
 */

const crypto = require('crypto');
const https = require('https');
const dotenv = require('dotenv');
const querystring = require('querystring');
const url = require('url');

// Load environment variables
dotenv.config();

// API credentials
const consumerKey = process.env.BRICKLINK_CONSUMER_KEY;
const consumerSecret = process.env.BRICKLINK_CONSUMER_SECRET;
const tokenValue = process.env.BRICKLINK_TOKEN_VALUE;
const tokenSecret = process.env.BRICKLINK_TOKEN_SECRET;

console.log('Simplified BrickLink OAuth Test');
console.log('Credentials available:', !!consumerKey, !!consumerSecret, !!tokenValue, !!tokenSecret);

// Simple URL-encoding function (RFC 3986)
function encodeRFC3986(str) {
  return encodeURIComponent(str)
    .replace(/!/g, '%21')
    .replace(/\*/g, '%2A')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

// Generate OAuth signature
function generateSignature(method, baseUrl, params) {
  // Sort parameters alphabetically
  const sortedParams = Object.keys(params).sort().reduce((acc, key) => {
    acc[key] = params[key];
    return acc;
  }, {});

  // Create parameter string
  const paramString = Object.keys(sortedParams)
    .map(key => `${encodeRFC3986(key)}=${encodeRFC3986(sortedParams[key])}`)
    .join('&');

  // Create signature base string
  const signatureBaseString = [
    method.toUpperCase(),
    encodeRFC3986(baseUrl),
    encodeRFC3986(paramString)
  ].join('&');

  console.log('Signature Base String:', signatureBaseString);

  // Create signing key
  const signingKey = `${encodeRFC3986(consumerSecret)}&${encodeRFC3986(tokenSecret)}`;
  
  // Generate signature
  const signature = crypto
    .createHmac('sha1', signingKey)
    .update(signatureBaseString)
    .digest('base64');

  console.log('Generated Signature:', signature);
  
  return signature;
}

// Make the request
function makeRequest(method, requestUrl, oauth) {
  return new Promise((resolve, reject) => {
    const parsedUrl = url.parse(requestUrl);

    // Create request options
    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.path,
      method: method,
      headers: {
        'Authorization': `OAuth ${Object.keys(oauth)
          .map(key => `${encodeRFC3986(key)}="${encodeRFC3986(oauth[key])}"`)
          .join(', ')}`,
        'Content-Type': 'application/json'
      }
    };

    console.log('Authorization Header:', options.headers.Authorization);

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

// Test connection to BrickLink API
async function testBrickLinkConnection() {
  try {
    const method = 'GET';
    const baseUrl = 'https://api.bricklink.com/api/store/v1/colors';

    // Create nonce (random string)
    const nonce = crypto.randomBytes(16).toString('hex');
    
    // Create timestamp (seconds since epoch)
    const timestamp = Math.floor(Date.now() / 1000).toString();

    // OAuth parameters
    const oauthParams = {
      oauth_consumer_key: consumerKey,
      oauth_token: tokenValue,
      oauth_signature_method: 'HMAC-SHA1',
      oauth_timestamp: timestamp,
      oauth_nonce: nonce,
      oauth_version: '1.0'
    };

    // Generate signature
    const signature = generateSignature(method, baseUrl, oauthParams);
    
    // Add signature to OAuth parameters
    oauthParams.oauth_signature = signature;

    // Make the request
    console.log('Making request to BrickLink API...');
    const response = await makeRequest(method, baseUrl, oauthParams);
    
    // Log the response
    console.log('API Response:');
    console.log(JSON.stringify(response.data, null, 2));
    
    // Check if the request was successful
    const success = response.statusCode === 200;
    console.log('Test result:', success ? 'SUCCESS' : 'FAILURE');
    return success;
  } catch (error) {
    console.error('Error during BrickLink API test:', error);
    return false;
  }
}

// Run the test
testBrickLinkConnection().then(result => {
  process.exit(result ? 0 : 1);
});