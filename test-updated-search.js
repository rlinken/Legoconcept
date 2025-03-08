/**
 * Test script for the updated search functionality
 */
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const API_BASE_URL = 'http://localhost:5000';

async function testUpdatedSearchEndpoint() {
  try {
    console.log('===== Testing Updated Search Endpoint =====');
    
    // Test with different search terms
    const searchTerms = ['millennium falcon', 'star wars', 'castle', 'blacksmith'];
    
    for (const term of searchTerms) {
      console.log(`\nSearching for: "${term}"`);
      
      const response = await axios.get(`${API_BASE_URL}/api/lego/search?query=${encodeURIComponent(term)}`);
      
      console.log(`Response status: ${response.status}`);
      
      if (Array.isArray(response.data)) {
        console.log(`Found ${response.data.length} results`);
        
        if (response.data.length > 0) {
          console.log('First 3 results:');
          response.data.slice(0, 3).forEach((set, index) => {
            console.log(`${index + 1}. ${set.setNumber}: ${set.name} - $${set.currentValue}`);
          });
        } else {
          console.log('No results found.');
        }
      } else {
        console.log('Unexpected response format:', typeof response.data);
        console.log('Data preview:', JSON.stringify(response.data).substring(0, 300) + '...');
      }
    }
    
    console.log('\n===== Test completed =====');
  } catch (error) {
    console.error('Error testing search endpoint:');
    
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    } else {
      console.error(error.message);
    }
  }
}

// Run the test
testUpdatedSearchEndpoint();