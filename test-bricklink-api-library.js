const BricklinkApi = require('bricklink-api');

// Credentials from BrickLink API page
const credentials = {
  consumerKey: '8A094597A49A402E9FF337A9AD745370',
  consumerSecret: 'D4A6091082C5493788AB3B835C663ED6',  
  tokenValue: '91F289E2A9C942D9AB5A2286AEF0DEDC',     // Updated value
  tokenSecret: '1D7A91D230F74BA8A93ADE74EB0E5D40'
};

const bricklink = new BricklinkApi(credentials);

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

// Run the test
testBricklinkConnection()
  .then(result => {
    if (result.success) {
      console.log('✅ BrickLink API test completed successfully!');
    } else {
      console.log('❌ BrickLink API test failed.');
    }
  })
  .catch(err => {
    console.error('Test execution error:', err);
  });