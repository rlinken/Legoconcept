/**
 * API Key Controller
 *
 * This controller handles API key management and authentication status for all
 * external APIs used by the BrickTrax platform.
 */

import { Request, Response } from "express";
import * as ebayApi from "./ebayApi";
import * as bricksetApi from "./bricksetApi";
import * as brickEconomyApi from "./brickEconomyApi";
import * as unifiedPricingService from "../services/unifiedPricingService";

export async function getApiKeyStatus(req: Request, res: Response) {
  // Check required API keys existence
  const apiKeysStatus = {
    brickset: {
      configured:
        !!process.env.BRICKSET_API_KEY &&
        process.env.BRICKSET_API_KEY.length > 5,
      keyName: "BRICKSET_API_KEY",
      keyType: "api_key",
    },
    ebay: {
      configured:
        !!process.env.EBAY_OAUTH_TOKEN &&
        process.env.EBAY_OAUTH_TOKEN.length > 5,
      keyName: "EBAY_OAUTH_TOKEN",
      keyType: "oauth_token",
    },
    brickEconomy: {
      configured:
        !!process.env.BRICK_ECONOMY_API_KEY &&
        process.env.BRICK_ECONOMY_API_KEY.length > 5,
      keyName: "BRICK_ECONOMY_API_KEY",
      keyType: "api_key",
    },
  };

  res.status(200).json({
    status: "ok",
    message: "API keys status check",
    apiKeys: apiKeysStatus,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Test all API connections and return their status
 * This performs real connection tests via the respective APIs
 */
export async function testApiConnections(req: Request, res: Response) {
  try {
    // Run all API connection tests in parallel with consistent error handling
    const [ebayResult, bricksetResult, pricingResult] = await Promise.all([
      // eBay API test with try-catch to normalize the result format
      (async () => {
        try {
          const result = await ebayApi.testEbayConnection();
          return {
            isConnected: result.connected,
            message: result.message,
            details: result.data || {},
          };
        } catch (error) {
          return {
            isConnected: false,
            message: `Error testing eBay API: ${error instanceof Error ? error.message : "Unknown error"}`,
            details: {
              error: error instanceof Error ? error.message : "Unknown error",
            },
          };
        }
      })(),

      // Brickset API test with try-catch to normalize the result format
      (async () => {
        try {
          const result = await bricksetApi.testBricksetConnection();
          return {
            isConnected: result.success,
            message: result.message,
            details: result.data || {},
          };
        } catch (error) {
          return {
            isConnected: false,
            message: `Error testing Brickset API: ${error instanceof Error ? error.message : "Unknown error"}`,
            details: {
              error: error instanceof Error ? error.message : "Unknown error",
            },
          };
        }
      })(),

      // Unified pricing services test with try-catch to normalize the result format
      (async () => {
        try {
          const connections =
            await unifiedPricingService.testAllPricingConnections();

          // Check if any pricing service is connected
          const brickEconomyConnected =
            connections.brickEconomy?.success ||
            connections.brickEconomy?.connected ||
            false;
          const ebayConnected = connections.ebay?.connected || false;
          const isAnyConnected = brickEconomyConnected || ebayConnected;

          return {
            isConnected: isAnyConnected,
            message: isAnyConnected
              ? "At least one pricing service is connected"
              : "No pricing services are connected",
            details: connections,
          };
        } catch (error) {
          return {
            isConnected: false,
            message: `Error testing pricing services: ${error instanceof Error ? error.message : "Unknown error"}`,
            details: {
              error: error instanceof Error ? error.message : "Unknown error",
            },
          };
        }
      })(),
    ]);

    // Calculate the overall status with our normalized format
    const allConnected =
      ebayResult.isConnected &&
      bricksetResult.isConnected &&
      pricingResult.isConnected;
    const partiallyConnected =
      ebayResult.isConnected ||
      bricksetResult.isConnected ||
      pricingResult.isConnected;

    const overallStatus = allConnected
      ? "fully_connected"
      : partiallyConnected
        ? "partially_connected"
        : "disconnected";

    // Return a comprehensive status report with our normalized results
    res.status(200).json({
      status: "ok",
      overallStatus,
      message: "API connection test results",
      connections: {
        ebay: ebayResult,
        brickset: bricksetResult,
        pricingServices: pricingResult,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error testing API connections:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to test API connections",
      error: error instanceof Error ? error.message : "Unknown error",
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Update an API key in the environment variables
 * This allows dynamic configuration of API keys without restarting the server
 * Only available to admin users
 */
export async function updateApiKey(req: Request, res: Response) {
  // Admin check should be handled by middleware before this route
  try {
    const { apiName, apiKey, apiSecret } = req.body;

    if (!apiName || !apiKey) {
      return res.status(400).json({
        status: "error",
        message: "API name and key are required",
        timestamp: new Date().toISOString(),
      });
    }

    // Validate the API name
    const validApiNames = ["brickset", "ebay", "brickEconomy"];
    if (!validApiNames.includes(apiName)) {
      return res.status(400).json({
        status: "error",
        message: `Invalid API name. Must be one of: ${validApiNames.join(", ")}`,
        timestamp: new Date().toISOString(),
      });
    }

    // Update the environment variable based on API name
    let envVar: string;
    switch (apiName) {
      case "brickset":
        envVar = "BRICKSET_API_KEY";
        break;
      case "ebay":
        envVar = "EBAY_OAUTH_TOKEN";
        break;
      case "brickEconomy":
        envVar = "BRICK_ECONOMY_API_KEY";
        break;
      default:
        return res.status(400).json({
          status: "error",
          message: "Invalid API name",
          timestamp: new Date().toISOString(),
        });
    }

    // Update the environment variable
    process.env[envVar] = apiKey;

    // Also update secret if provided (only applicable for certain APIs)
    if (apiSecret && apiName === "ebay") {
      process.env.EBAY_APP_SECRET = apiSecret;
    }

    // Return success
    res.status(200).json({
      status: "ok",
      message: `API key for ${apiName} updated successfully`,
      apiName,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error updating API key:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to update API key",
      error: error instanceof Error ? error.message : "Unknown error",
      timestamp: new Date().toISOString(),
    });
  }
}
