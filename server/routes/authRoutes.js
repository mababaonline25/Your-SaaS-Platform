const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { 
  authLimiter, 
  apiLimiter 
} = require('../middleware/rateLimiter');
const { 
  authMiddleware, 
  optionalAuthMiddleware 
} = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validationMiddleware');

// Public Routes
router.post('/firebase-auth', authLimiter, authController.firebaseAuth);
router.post('/register', authLimiter, authController.completeRegistration);
router.post('/forgot-password', authLimiter, authController.requestPasswordReset);
router.get('/verify-token', optionalAuthMiddleware, authController.verifyToken);

// Protected Routes
router.post('/logout', authMiddleware, authController.logout);
router.get('/me', authMiddleware, authController.getCurrentUser);
router.put('/profile', authMiddleware, apiLimiter, authController.updateProfile);

module.exports = router;