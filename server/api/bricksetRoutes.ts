/**
 * Brickset API Routes
 * Routes for the Brickset API integration
 */
import express from 'express';
import * as bricksetController from './bricksetController';

const router = express.Router();

// GET /api/brickset/test - Test the Brickset API connection
router.get('/test', bricksetController.testBricksetConnection);

// GET /api/brickset/search - Search for LEGO sets on Brickset
router.get('/search', bricksetController.searchSets);

// GET /api/brickset/sets/:setNumber - Get a LEGO set by set number
router.get('/sets/:setNumber', bricksetController.getSetByNumber);

// GET /api/brickset/theme/:theme - Get sets by theme
router.get('/theme/:theme', bricksetController.getSetsByTheme);

// GET /api/brickset/retired - Get recently retired sets
router.get('/retired', bricksetController.getRecentlyRetiredSets);

// POST /api/brickset/sets/:setNumber/fetch - Fetch and store set data from Brickset
router.post('/sets/:setNumber/fetch', bricksetController.fetchAndStoreSet);

// POST /api/brickset/populate-recent - Populate database with recently updated sets from Brickset
router.post('/populate-recent', bricksetController.populateRecentSets);

export default router;