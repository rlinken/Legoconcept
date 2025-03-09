/**
 * Quick test script to check API pricing services
 */
import axios from 'axios';

async function testAPIs() {
  const testSetNumber = '75192-1'; // UCS Millennium Falcon - popular and valuable set
  
  console.log('\n----- Testing BrickEconomy API -----');
  try {
    const brickEconomyResponse = await axios.get(`http://localhost:5000/api/pricing/brick-economy/set/${testSetNumber}`);
    console.log('Status:', brickEconomyResponse.status);
    console.log('Data:', JSON.stringify(brickEconomyResponse.data, null, 2));
  } catch (error) {
    console.error('BrickEconomy API Error:', error.message);
  }
  
  console.log('\n----- Testing BrickLink API -----');
  try {
    const brickLinkResponse = await axios.get(`http://localhost:5000/api/pricing/bricklink/price-guide/${testSetNumber}`);
    console.log('Status:', brickLinkResponse.status);
    console.log('Data:', JSON.stringify(brickLinkResponse.data, null, 2));
  } catch (error) {
    console.error('BrickLink API Error:', error.message);
  }
  
  console.log('\n----- Testing Unified Pricing Service -----');
  try {
    const unifiedResponse = await axios.get(`http://localhost:5000/api/pricing/unified/${testSetNumber}`);
    console.log('Status:', unifiedResponse.status);
    console.log('Data:', JSON.stringify(unifiedResponse.data, null, 2));
  } catch (error) {
    console.error('Unified Pricing API Error:', error.message);
  }
}

testAPIs().catch(err => console.error('Test failed:', err));