import type { Express } from "express";
import { 
  testApiIntegration, 
  updateSetValue, 
  fetchAndAddSet,
  getSetInvestmentMetrics
} from "./apiController";

/**
 * Registers all API integration routes
 * @param app Express application
 */
export function registerApiIntegrationRoutes(app: Express): void {
  // API Test Endpoints
  app.get('/api/integrations/:apiName/test', testApiIntegration);
  
  // Set Value Update Endpoint
  app.post('/api/sets/:id/update-value', updateSetValue);
  
  // Add New Set Endpoint
  app.post('/api/sets/add', fetchAndAddSet);
  
  // Investment Metrics Endpoint
  app.get('/api/sets/:id/metrics', getSetInvestmentMetrics);
  
  // Price History Endpoint
  app.get('/api/sets/:id/price-history', (req, res) => {
    // Use the metrics endpoint with a full period to get price history
    req.query.period = '90'; // Default to 90 days of history
    getSetInvestmentMetrics(req, res);
  });
}