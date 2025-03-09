import { Client } from 'bricklink-api';
import https from 'node:https';
import crypto from 'node:crypto';

// Credentials from BrickLink API page with correct parameter names
const credentials = {
  consumer_key: '8A094597A49A402E9FF337A9AD745370',
  consumer_secret: 'D4A6091082C5493788AB3B835C663ED6',  
  token: '91F289E2A9C942D9AB5A2286AEF0DEDC',
  token_secret: '1D7A91D230F74BA8A93ADE74EB0E5D40'
};

// Log credentials without secrets
console.log('Using credentials:');
console.log('- Consumer Key:', credentials.consumer_key);
console.log('- Token:', credentials.token);

const bricklink = new Client(credentials);

// Custom function to test API connection directly with manual OAuth
async function testDirectConnection() {
  console.log('\nTesting direct connection with manual OAuth...');
  
  try {
    // BrickLink API settings
    const endpoint = 'https://api.bricklink.com/api/store/v1/items/SET/75192-1';
    const method = 'GET';
    
    // OAuth parameters
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = crypto.randomBytes(16).toString('hex');
    
    // OAuth parameters for signature base
    const oauthParams = {
      oauth_consumer_key: credentials.consumer_key,
      oauth_token: credentials.token,
      oauth_signature_method: 'HMAC-SHA1',
      oauth_timestamp: timestamp,
      oauth_nonce: nonce,
      oauth_version: '1.0'
    };
    
    // Generate signature base string
    const baseStringParts = [
      method,
      encodeURIComponent(endpoint),
      encodeURIComponent(
        Object.keys(oauthParams)
          .sort()
          .map(key => `${key}=${encodeURIComponent(oauthParams[key])}`)
          .join('&')
      )
    ];
    
    const baseString = baseStringParts.join('&');
    console.log('Signature Base String:', baseString);
    
    // Generate signature
    const signingKey = `${encodeURIComponent(credentials.consumer_secret)}&${encodeURIComponent(credentials.token_secret)}`;
    const signature = crypto
      .createHmac('sha1', signingKey)
      .update(baseString)
      .digest('base64');
    
    console.log('Generated Signature:', signature);
    
    // Create authorization header
    const authHeaderParts = Object.entries({
      ...oauthParams,
      oauth_signature: signature
    })
      .map(([key, value]) => `${key}="${encodeURIComponent(value)}"`)
      .join(', ');
    
    const authHeader = `OAuth ${authHeaderParts}`;
    console.log('Authorization Header:', authHeader);
    
    // Make the request
    return new Promise((resolve, reject) => {
      const options = {
        method,
        headers: {
          'Authorization': authHeader,
          'Accept': 'application/json'
        }
      };
      
      const req = https.request(endpoint, options, (res) => {
        console.log('Response Status Code:', res.statusCode);
        
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const jsonResponse = JSON.parse(data);
            resolve(jsonResponse);
          } catch (e) {
            resolve(data);
          }
        });
      });
      
      req.on('error', (error) => {
        reject(error);
      });
      
      req.end();
    });
  } catch (error) {
    console.error('Direct API Error:', error.message || error);
    return { success: false, error: error.message || error };
  }
}

async function testBricklinkConnection() {
  console.log('Testing BrickLink API Connection...');
  
  try {
    // Test a simple API call - get catalog item (Star Wars UCS Millennium Falcon 75192)
    console.log('Fetching set 75192 details...');
    const result = await bricklink.getCatalogItem('SET', '75192-1');
    
    console.log('API Connection Successful!');
    console.log('Response Data:');
    console.log(JSON.stringify(result, null, 2));
    
    return { success: true, data: result };
  } catch (error) {
    console.error('BrickLink API Error:');
    console.error(error.message || error);
    if (error.response) {
      console.error('API Response:', error.response.data);
    }
    
    return { success: false, error: error.message || error };
  }
}

// Run both tests
async function runTests() {
  try {
    // Test using library
    console.log('\n===== TESTING USING BRICKLINK-API LIBRARY =====');
    const libraryResult = await testBricklinkConnection();
    if (libraryResult.success) {
      console.log('✅ BrickLink API library test completed successfully!');
    } else {
      console.log('❌ BrickLink API library test failed.');
    }
    
    // Test using direct implementation
    console.log('\n===== TESTING USING DIRECT IMPLEMENTATION =====');
    const directResult = await testDirectConnection();
    console.log('Direct test response:', JSON.stringify(directResult, null, 2));
    
    if (directResult.meta && directResult.meta.code === 200) {
      console.log('✅ Direct BrickLink API test completed successfully!');
    } else {
      console.log('❌ Direct BrickLink API test failed.');
    }
  } catch (err) {
    console.error('Test execution error:', err);
  }
}

runTests();