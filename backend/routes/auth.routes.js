import { Router } from 'express';
import { register, login } from '../controllers/auth.controller.js';

// Create a new router instance
const router = Router();

// Define the authentication routes

// @route   POST /api/auth/register
// @desc    Register a new user
router.post('/register', register);

// @route   POST /api/auth/login
// @desc    Login a user
router.post('/login', login);

// Export the router to be used in index.js
export default router;