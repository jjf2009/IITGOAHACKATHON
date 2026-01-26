import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
    getDashboardStats,
    getIssueTrends,
    getPerformanceMetrics
} from '../controllers/analytics.controller.js';

const router = express.Router();

// All analytics routes require management role
router.use(protect);
router.use(authorize('management'));

router.get('/dashboard', getDashboardStats);
router.get('/trends', getIssueTrends);
router.get('/performance', getPerformanceMetrics);

export default router;
