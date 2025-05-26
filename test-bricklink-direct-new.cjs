/**
 * A direct approach to testing BrickLink API with OAuth 1.0a
 * Using the exact implementation that worked before, but with the new tokens
 */
require('dotenv').config();
const crypto = require('crypto');
const https = require('https');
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

// Try BOTH combinations of the token config
// Original token config from most recent .env
const tokenConfigs = [
  {
    name: "Current .env values",
    consumerKey: envVars.BRICKLINK_CONSUMER_KEY,
    consumerSecret: envVars.BRICKLINK_CONSUMER_SECRET,
    tokenValue: envVars.BRICKLINK_TOKEN_VALUE,
    tokenSecret: envVars.BRICKLINK_TOKEN_SECRET
  },
  {
    name: "Current .env values with VALUE and SECRET swapped",
    consumerKey: envVars.BRICKLINK_CONSUMER_KEY,
    consumerSecret: envVars.BRICKLINK_CONSUMER_SECRET,
    tokenValue: envVars.BRICKLINK_TOKEN_SECRET,  // SWAP these
    tokenSecret: envVars.BRICKLINK_TOKEN_VALUE   // SWAP these
  }
];

// Encode a string per RFC 3986
function encodeRFC3986(str) {
  return encodeURIComponent(str)
    .replace(/!/g, '%21')
    .replace(/\*/g, '%2A')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

async function testBrickLinkConnection() {
  console.log("BrickLink API Test - Testing BOTH token configurations");
  console.log("---------------------------------------------------");
  
  for (const config of tokenConfigs) {
    console.log(`\nTesting configuration: ${config.name}`);
    console.log(`ConsumerKey: ${config.consumerKey}`);
    console.log(`ConsumerSecret: ${config.consumerSecret.substring(0, 8)}...`);
    console.log(`TokenValue: ${config.tokenValue.substring(0, 8)}...`);
    console.log(`TokenSecret: ${config.tokenSecret.substring(0, 8)}...`);

    // Helper function to make authenticated API requests
    const makeAuthenticatedRequest = (path) => {
      return new Promise((resolve, reject) => {
        const method = 'GET';
        const baseUrl = 'api.bricklink.com';
        const endpoint = `/api/store/v1${path}`;
        
        // Create OAuth parameters
        const timestamp = Math.floor(Date.now() / 1000);
        const nonce = crypto.randomBytes(16).toString('hex');
        
        const oauthParams = {
          oauth_consumer_key: config.consumerKey,
          oauth_token: config.tokenValue,
          oauth_signature_method: 'HMAC-SHA1',
          oauth_timestamp: timestamp.toString(),
          oauth_nonce: nonce,
          oauth_version: '1.0'
        };
        
        // Create parameter string sorted by key
        const paramString = Object.keys(oauthParams)
          .sort()
          .map(key => `${encodeRFC3986(key)}=${encodeRFC3986(oauthParams[key])}`)
          .join('&');
        
        // Create signature base string
        const signatureBaseString = [
          method,
          encodeRFC3986(`https://${baseUrl}${endpoint}`),
          encodeRFC3986(paramString),
        ].join('&');
        
        console.log(`Signature Base String: ${signatureBaseString}`);
        
        // Create signing key
        const signingKey = `${encodeRFC3986(config.consumerSecret)}&${encodeRFC3986(config.tokenSecret)}`;
        console.log(`Signing Key (first 10 chars): ${signingKey.substring(0, 10)}...`);
        
        // Generate signature
        const signature = crypto
          .createHmac('sha1', signingKey)
          .update(signatureBaseString)
          .digest('base64');
        
        console.log(`Signature: ${signature}`);
        
        // Add signature to parameters
        oauthParams.oauth_signature = signature;
        
        // Create Authorization header
        const authHeader = 'OAuth ' + Object.keys(oauthParams)
          .map(key => `${key}="${encodeRFC3986(oauthParams[key])}"`)
          .join(', ');
        
        // Make API request
        const options = {
          hostname: baseUrl,
          port: 443,
          path: endpoint,
          method: method,
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
          },
        };
        
        console.log(`Request URL: https://${baseUrl}${endpoint}`);
        console.log(`Authorization Header: ${authHeader}`);
        
        const req = https.request(options, (res) => {
          let data = '';
          
          res.on('data', (chunk) => {
            data += chunk;
          });
          
          res.on('end', () => {
            console.log(`Response Status: ${res.statusCode}`);
            try {
              resolve({
                statusCode: res.statusCode,
                data: JSON.parse(data),
              });
            } catch (error) {
              resolve({
                statusCode: res.statusCode,
                data: data,
              });
            }
          });
        });
        
        req.on('error', (error) => {
          reject(error);
        });
        
        req.end();
      });
    };

    try {
      // First let's test a simple endpoint: colors
      console.log("\nTesting endpoint /colors");
      const colorResult = await makeAuthenticatedRequest('/colors');
      console.log(`Result:`, JSON.stringify(colorResult.data, null, 2));
      
      // If we get a successful response, try a more specific endpoint
      if (colorResult.statusCode === 200 && colorResult.data.meta?.code === 200) {
        console.log("\nTesting endpoint /items/set/75192-1");
        const setResult = await makeAuthenticatedRequest('/items/set/75192-1');
        console.log(`Result:`, JSON.stringify(setResult.data, null, 2));
      }
    } catch (error) {
      console.error("Error testing BrickLink API:", error.message);
    }
  }
}

testBrickLinkConnection().catch(console.error);