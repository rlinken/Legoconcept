/**
 * Brickset API Routes
 * Routes for the Brickset API integration
 */
import express from 'express';
import * as bricksetController from './bricksetController';

const router = express.Router();

// API Status and Testing 
// GET /api/brickset/test - Test the Brickset API connection
router.get('/test', bricksetController.testBricksetConnection);

// GET /api/brickset/status - Get API status information
router.get('/status', bricksetController.getApiStatus);

// Set Data Endpoints
// GET /api/brickset/search - Search for LEGO sets on Brickset
router.get('/search', bricksetController.searchSets);

// GET /api/brickset/sets/:setNumber - Get a LEGO set by set number
router.get('/sets/:setNumber', bricksetController.getSetByNumber);

// GET /api/brickset/theme/:theme - Get sets by theme
router.get('/theme/:theme', bricksetController.getSetsByTheme);

// GET /api/brickset/themes - Get all LEGO themes
router.get('/themes', bricksetController.getThemes);

// GET /api/brickset/retired - Get recently retired sets
router.get('/retired', bricksetController.getRecentlyRetiredSets);

// Data Management Endpoints
// POST /api/brickset/sets/:setNumber/fetch - Fetch and store set data from Brickset
router.post('/sets/:setNumber/fetch', bricksetController.fetchAndStoreSet);

// POST /api/brickset/populate-recent - Populate database with recently updated sets from Brickset
router.post('/populate-recent', bricksetController.populateRecentSets);

export default router;