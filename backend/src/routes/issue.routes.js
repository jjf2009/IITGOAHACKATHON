import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
    createIssue,
    getIssues,
    getIssue,
    updateIssueStatus,
    assignIssue,
    addComment,
    addReaction,
    mergeDuplicates,
    deleteIssue
} from '../controllers/issue.controller.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

// CRUD routes
router.route('/')
    .get(getIssues)
    .post(createIssue);

router.route('/:id')
    .get(getIssue)
    .delete(deleteIssue);

// Status and assignment
router.put('/:id/status', updateIssueStatus);
router.put('/:id/assign', authorize('management', 'caretaker'), assignIssue);

// Interactions
router.post('/:id/comment', addComment);
router.post('/:id/reaction', addReaction);

// Management only
router.post('/:id/merge', authorize('management'), mergeDuplicates);

export default router;
