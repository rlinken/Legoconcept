import axios from 'axios';
import { config } from 'dotenv';

// Load environment variables
config();

// Get API key from environment
const apiKey = process.env.REBRICKABLE_API_KEY;

// Function to test the API connection
async function testRebrickableConnection() {
  try {
    console.log("Using API key:", apiKey ? "API key is available" : "API key is NOT available");
    
    const response = await axios.get('https://rebrickable.com/api/v3/lego/sets/', {
      params: {
        search: 'star wars',
        page_size: 5
      },
      headers: {
        'Authorization': `key ${apiKey}`,
        'Accept': 'application/json'
      }
    });
    
    console.log("API Response Status:", response.status);
    console.log("API Response Data (sample):", JSON.stringify(response.data).substring(0, 200) + "...");
    return response.data;
  } catch (error) {
    console.error("API Error:", error.message);
    if (error.response) {
      console.error("Response Status:", error.response.status);
      console.error("Response Data:", error.response.data);
    }
    throw error;
  }
}

// Run the test
testRebrickableConnection()
  .then(data => console.log("Test completed successfully"))
  .catch(err => console.error("Test failed with error:", err.message));