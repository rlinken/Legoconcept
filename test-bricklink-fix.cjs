/**
 * Test script using the bricklink-api library with proper method calls
 * This library handles all the OAuth complexity for us
 */

const { Client } = require('bricklink-api');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Get credentials from environment variables
const consumerKey = process.env.BRICKLINK_CONSUMER_KEY;
const consumerSecret = process.env.BRICKLINK_CONSUMER_SECRET;
const tokenValue = process.env.BRICKLINK_TOKEN_VALUE;
const tokenSecret = process.env.BRICKLINK_TOKEN_SECRET;

console.log('BrickLink API Test Using Official Library');
console.log('Credential check:', !!consumerKey, !!consumerSecret, !!tokenValue, !!tokenSecret);

async function testBrickLinkAPI() {
  try {
    // Initialize the client
    const bricklink = new Client({
      consumer_key: consumerKey,
      consumer_secret: consumerSecret,
      token: tokenValue,
      token_secret: tokenSecret
    });

    console.log('Initialized BrickLink client');
    
    // Test with a simple request - get catalog item for UCS Millennium Falcon
    console.log('Fetching catalog item for UCS Millennium Falcon (75192)...');
    const result = await bricklink.getCatalogItem('SET', '75192-1');
    
    console.log('BrickLink API response:');
    console.log(JSON.stringify(result, null, 2));

    // Test getting price guide
    console.log('\nFetching price guide for UCS Millennium Falcon (75192)...');
    const priceGuide = await bricklink.getPriceGuide('SET', '75192-1', { 
      new_or_used: 'N',
      guide_type: 'sold'
    });
    
    console.log('Price guide response:');
    console.log(JSON.stringify(priceGuide, null, 2));
    
    return true;
  } catch (error) {
    console.error('Error during BrickLink API test:');
    console.error(error);
    return false;
  }
}

// Run the test
testBrickLinkAPI().then(result => {
  console.log('Test completed with result:', result ? 'SUCCESS' : 'FAILURE');
  process.exit(result ? 0 : 1);
});