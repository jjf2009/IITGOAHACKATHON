import express from 'express';
import {
    register,
    login,
    getMe,
    updateProfile,
    getUsers
} from '../controllers/auth.controller.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/register', register);
router.post('/login', login);

// Protected routes
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

// Management only
router.get('/users', protect, authorize('management'), getUsers);

export default router;
