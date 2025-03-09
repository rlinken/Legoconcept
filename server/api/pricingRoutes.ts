/**
 * Pricing API Routes
 * Provides endpoints for accessing pricing data from various sources
 */

import express from 'express';
import * as pricingController from './pricingController';

const router = express.Router();

// Status endpoints
router.get('/status', pricingController.getApiStatus);
router.get('/test', pricingController.testAllApis);

// Search endpoint
router.get('/search', pricingController.searchSets);

// Set details endpoint
router.get('/set/:setNumber', pricingController.getSetDetails);

// BrickEconomy endpoints
router.get('/brick-economy/test', pricingController.testBrickEconomyApi);
router.get('/brick-economy/set/:setNumber', pricingController.getBrickEconomySetData);
router.get('/brick-economy/history/:setNumber', pricingController.getBrickEconomyPriceHistory);

// BrickLink endpoints
router.get('/bricklink/test', pricingController.testBrickLinkApi);
router.get('/bricklink/set/:setNumber', pricingController.getBrickLinkSetData);
router.get('/bricklink/price-guide/:setNumber', pricingController.getBrickLinkPriceGuide);

// Unified pricing endpoints
router.get('/unified/:setNumber', pricingController.getUnifiedPriceData);
router.get('/unified/history/:setNumber', pricingController.getUnifiedPriceHistory);
router.get('/unified/investment/:setNumber', pricingController.getInvestmentMetrics);

// Data management endpoint
router.post('/update-database/:setNumber', pricingController.updateSetPriceInDatabase);

export default router;