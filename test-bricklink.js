/**
 * Test script for BrickLink API integration
 */

import 'dotenv/config';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { testBrickLinkConnection, getPriceGuide, getSetDetails } from './server/api/brickLinkApi.js';

async function testConnection() {
  try {
    console.log('Testing BrickLink API connection...');
    const connectionTest = await testBrickLinkConnection();
    
    console.log('Connection test result:', connectionTest);
    
    if (connectionTest.connected) {
      console.log('Successfully connected to BrickLink API!');
      
      // Test getting price guide for UCS Millennium Falcon
      const testSetNumber = '75192';
      console.log(`\nRetrieving price guide for set ${testSetNumber}...`);
      const priceGuide = await getPriceGuide(testSetNumber);
      
      console.log('Price guide result:');
      console.log(JSON.stringify(priceGuide, null, 2));
      
      // Test getting set details
      console.log(`\nRetrieving set details for set ${testSetNumber}...`);
      const setDetails = await getSetDetails(testSetNumber);
      
      console.log('Set details result:');
      console.log(JSON.stringify(setDetails, null, 2));
    } else {
      console.error('Failed to connect to BrickLink API:', connectionTest.message);
    }
  } catch (error) {
    console.error('Error during BrickLink API testing:', error);
  }
}

testConnection()
  .then(() => console.log('Test complete'))
  .catch(err => console.error('Test failed:', err));