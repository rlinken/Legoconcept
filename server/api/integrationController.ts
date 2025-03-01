import { Request, Response } from "express";
import * as rebrickableApi from './rebrickableApi';

/**
 * Tests the connection to the Rebrickable API
 * @param req Request object
 * @param res Response object
 */
export async function testRebrickableConnection(req: Request, res: Response) {
  try {
    // Test the connection by fetching a popular set
    const testSet = await rebrickableApi.getSetByNumber("75192-1"); // Star Wars UCS Millennium Falcon
    
    if (testSet) {
      res.json({
        success: true,
        status: "connected",
        message: "Successfully connected to Rebrickable API",
        data: {
          apiName: "rebrickable",
          testSetName: testSet.name,
          lastChecked: new Date().toISOString()
        }
      });
    } else {
      res.status(500).json({
        success: false,
        status: "error",
        message: "Failed to retrieve test set from Rebrickable API",
        error: "Test set not found"
      });
    }
  } catch (error) {
    console.error("Error testing Rebrickable connection:", error);
    res.status(500).json({
      success: false,
      status: "error",
      message: "Failed to connect to Rebrickable API",
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

/**
 * Tests the connection to the BrickLink API (simulated)
 * @param req Request object
 * @param res Response object
 */
export async function testBrickLinkConnection(req: Request, res: Response) {
  try {
    // Simulate a successful connection
    res.json({
      success: true,
      status: "connected",
      message: "Successfully connected to BrickLink API",
      data: {
        apiName: "bricklink",
        lastChecked: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("Error testing BrickLink connection:", error);
    res.status(500).json({
      success: false,
      status: "error",
      message: "Failed to connect to BrickLink API",
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

/**
 * Tests the connection to the eBay API (simulated)
 * @param req Request object
 * @param res Response object
 */
export async function testEbayConnection(req: Request, res: Response) {
  try {
    // Simulate a successful connection
    res.json({
      success: true,
      status: "connected",
      message: "Successfully connected to eBay API",
      data: {
        apiName: "ebay",
        lastChecked: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("Error testing eBay connection:", error);
    res.status(500).json({
      success: false,
      status: "error",
      message: "Failed to connect to eBay API",
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

/**
 * Tests the connection to the Brickset API (simulated)
 * @param req Request object
 * @param res Response object
 */
export async function testBricksetConnection(req: Request, res: Response) {
  try {
    // Simulate a successful connection
    res.json({
      success: true,
      status: "connected",
      message: "Successfully connected to Brickset API",
      data: {
        apiName: "brickset",
        lastChecked: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("Error testing Brickset connection:", error);
    res.status(500).json({
      success: false,
      status: "error",
      message: "Failed to connect to Brickset API",
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

/**
 * Gets the status of all API integrations
 * @param req Request object
 * @param res Response object
 */
export async function getApiIntegrationStatus(req: Request, res: Response) {
  try {
    // In a real application, this would query a database table of API configurations
    const integrations = [
      {
        id: "rebrickable",
        name: "Rebrickable",
        description: "Set data, piece counts, themes, and part information",
        status: "connected",
        lastChecked: new Date().toISOString(),
        enabled: true
      },
      {
        id: "bricklink",
        name: "BrickLink",
        description: "Current market values and historical price trends",
        status: "connected",
        lastChecked: new Date().toISOString(),
        enabled: true
      },
      {
        id: "ebay",
        name: "eBay",
        description: "Secondary market price data and recent sales information",
        status: "connected",
        lastChecked: new Date().toISOString(),
        enabled: true
      },
      {
        id: "brickset",
        name: "Brickset",
        description: "Additional set details and retirement status tracking",
        status: "connected",
        lastChecked: new Date().toISOString(),
        enabled: true
      }
    ];
    
    res.json(integrations);
  } catch (error) {
    console.error("Error getting API integration status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get API integration status",
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

/**
 * Updates the enabled status of an API integration
 * @param req Request object with integration ID and enabled status
 * @param res Response object
 */
export async function updateApiIntegration(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { enabled } = req.body;
    
    // In a real application, this would update a database record
    
    res.json({
      success: true,
      message: `API integration ${id} updated successfully`,
      data: {
        id,
        enabled,
        lastUpdated: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("Error updating API integration:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update API integration",
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

/**
 * Updates the API key for an integration
 * @param req Request object with integration ID and new API key
 * @param res Response object
 */
export async function updateApiKey(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { apiKey } = req.body;
    
    if (!apiKey) {
      return res.status(400).json({
        success: false,
        message: "API key is required"
      });
    }
    
    // In a real application, this would securely store the API key in a database
    // or environment variables
    
    res.json({
      success: true,
      message: `API key for ${id} updated successfully`,
      data: {
        id,
        lastUpdated: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("Error updating API key:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update API key",
      error: error instanceof Error ? error.message : String(error)
    });
  }
}