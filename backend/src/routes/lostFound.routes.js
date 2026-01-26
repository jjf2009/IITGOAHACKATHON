import express from 'express';
import { protect } from '../middleware/auth.js';
import {
    createReport,
    getReports,
    getReport,
    submitClaim,
    processClaim,
    updateStatus,
    deleteReport
} from '../controllers/lostFound.controller.js';

const router = express.Router();

router.use(protect);

router.route('/')
    .get(getReports)
    .post(createReport);

router.route('/:id')
    .get(getReport)
    .delete(deleteReport);

router.post('/:id/claim', submitClaim);
router.put('/:id/claim/process', processClaim);
router.put('/:id/status', updateStatus);

export default router;
