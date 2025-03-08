/**
 * Test script for our customized Brick Economy search workaround 
 */

import 'dotenv/config';
import axios from 'axios';

const API_KEY = process.env.BRICK_ECONOMY_API_KEY;
const API_BASE_URL = 'http://localhost:5000';

async function testLocalSearchEndpoint() {
  try {
    console.log("Testing our local search API endpoint...");
    
    // The search term "falcon" should match the Millennium Falcon sets in our predefined list
    const searchTerm = "falcon";
    
    const response = await axios.get(`${API_BASE_URL}/api/lego/search?query=${searchTerm}`);
    
    console.log(`API Response status: ${response.status}`);
    console.log("Response data structure:", JSON.stringify(response.data).substring(0, 300) + "...");
    
    // Check if response.data is an array or not
    if (Array.isArray(response.data)) {
      console.log(`Found ${response.data.length} results matching "${searchTerm}"`);
      
      // Display summary of each result
      if (response.data.length > 0) {
        console.log("\nSearch results preview:");
        response.data.forEach((set, index) => {
          console.log(`${index + 1}. ${set.setNumber}: ${set.name} - $${set.currentValue}`);
        });
      }
    } else {
      console.log("Response is not an array. Structure:", typeof response.data);
      console.log("Object keys:", Object.keys(response.data));
    }
    
    console.log("\nLocal search API test succeeded!");
  } catch (error) {
    console.error("Error testing local search API:", error.message);
    if (error.response) {
      console.error("Response status:", error.response.status);
      console.error("Response data:", error.response.data);
    }
    console.log("\nLocal search API test failed!");
  }
}

// Run the test
testLocalSearchEndpoint();