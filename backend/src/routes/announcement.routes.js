import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
    createAnnouncement,
    getAnnouncements,
    getAnnouncement,
    addComment,
    updateAnnouncement,
    deleteAnnouncement
} from '../controllers/announcement.controller.js';

const router = express.Router();

router.use(protect);

router.route('/')
    .get(getAnnouncements)
    .post(authorize('management'), createAnnouncement);

router.route('/:id')
    .get(getAnnouncement)
    .put(authorize('management'), updateAnnouncement)
    .delete(authorize('management'), deleteAnnouncement);

router.post('/:id/comment', addComment);

export default router;
