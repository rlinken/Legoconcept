/**
 * A direct approach to testing BrickLink API with OAuth 1.0a
 * This uses a simplified method with all manual encoding to match BrickLink's expectations
 */

import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Get the credentials from environment variables
const CONSUMER_KEY = process.env.BRICKLINK_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.BRICKLINK_CONSUMER_SECRET;
const TOKEN_VALUE = process.env.BRICKLINK_TOKEN_VALUE;
const TOKEN_SECRET = process.env.BRICKLINK_TOKEN_SECRET;

console.log('Testing direct BrickLink connection with OAuth 1.0a');
console.log(`Using credentials: ${!!CONSUMER_KEY}, ${!!CONSUMER_SECRET}, ${!!TOKEN_VALUE}, ${!!TOKEN_SECRET}`);

async function testBrickLinkConnection() {
  try {
    // BrickLink API endpoint
    const method = 'GET';
    const url = 'https://api.bricklink.com/api/store/v1/items/SET/75192';
    
    // Generate OAuth parameters
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = crypto.randomBytes(16).toString('hex');
    
    // Create parameter object in the required order
    const params = {
      oauth_consumer_key: CONSUMER_KEY,
      oauth_nonce: nonce,
      oauth_signature_method: 'HMAC-SHA1',
      oauth_timestamp: timestamp,
      oauth_token: TOKEN_VALUE,
      oauth_version: '1.0'
    };
    
    // Create the parameter string with proper encoding
    const paramString = Object.keys(params)
      .sort()
      .map(key => {
        // BrickLink requires RFC 3986 encoding
        return `${encodeRFC3986(key)}=${encodeRFC3986(params[key])}`;
      })
      .join('&');
    
    // Construct base string
    const baseString = [
      method,
      encodeRFC3986(url),
      encodeRFC3986(paramString)
    ].join('&');
    
    console.log('Base string:', baseString);
    
    // Create signing key - BrickLink requires raw values here, NOT encoded
    const signingKey = `${CONSUMER_SECRET}&${TOKEN_SECRET}`;
    
    console.log('Signing key (format only):', CONSUMER_SECRET ? 'CONSUMER_SECRET proper format' : 'missing', 
                                            TOKEN_SECRET ? '& TOKEN_SECRET proper format' : '& missing');
    
    // Generate signature
    const signature = crypto
      .createHmac('sha1', signingKey)
      .update(baseString)
      .digest('base64');
    
    console.log('Generated signature:', signature);
    
    // Add signature to params
    params.oauth_signature = signature;
    
    // Create authorization header
    const authHeader = 'OAuth ' + Object.keys(params)
      .map(key => `${encodeRFC3986(key)}="${encodeRFC3986(params[key])}"`)
      .join(', ');
    
    console.log('Authorization header:', authHeader);
    
    // Make the request
    const response = await axios({
      url,
      method,
      headers: {
        'Authorization': authHeader,
        'Accept': 'application/json'
      },
      timeout: 10000
    });
    
    if (response.data && response.data.meta) {
      if (response.data.meta.code === 200) {
        console.log('Successfully connected to BrickLink API!');
        console.log('Response:', JSON.stringify(response.data.data, null, 2));
        return true;
      } else {
        console.error('BrickLink API error:', response.data.meta);
        return false;
      }
    } else {
      console.error('Unexpected response format:', response.data);
      return false;
    }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('Request failed:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data
      });
    } else {
      console.error('Unknown error:', error);
    }
    return false;
  }
}

// Custom RFC 3986 encoding function which is stricter than encodeURIComponent
function encodeRFC3986(str) {
  return encodeURIComponent(str)
    .replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    // The following is critical for BrickLink API
    .replace(/\*/g, '%2A')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/%20/g, '%20'); // Do not convert spaces to + for BrickLink
}

testBrickLinkConnection().then(success => {
  console.log('Test completed with status:', success ? 'SUCCESS' : 'FAILURE');
});