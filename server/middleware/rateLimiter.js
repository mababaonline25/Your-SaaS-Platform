const rateLimit = require('express-rate-limit');
const config = require('../config/environment');

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMaxRequests,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for super admin in development
    return process.env.NODE_ENV === 'development' && req.user?.role === 'super_admin';
  },
  keyGenerator: (req) => {
    // Use IP + userId if available for better rate limiting
    return req.user?.userId ? `${req.ip}-${req.user.userId}` : req.ip;
  }
});

// Strict rate limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: {
    success: false,
    message: 'Too many login attempts, please try again after 15 minutes.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED'
  },
  skipSuccessfulRequests: true // Don't count successful logins
});

// Rate limiter for public endpoints
const publicLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute
  message: {
    success: false,
    message: 'Too many requests, please slow down.',
    code: 'PUBLIC_RATE_LIMIT_EXCEEDED'
  }
});

// Rate limiter for file uploads
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 50, // 50 uploads per hour
  message: {
    success: false,
    message: 'Upload limit exceeded. Please try again later.',
    code: 'UPLOAD_LIMIT_EXCEEDED'
  }
});

// Rate limiter for subscription changes
const subscriptionLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: 3, // 3 subscription changes per day
  message: {
    success: false,
    message: 'Too many subscription changes. Please contact support.',
    code: 'SUBSCRIPTION_CHANGE_LIMIT'
  }
});

// Dynamic rate limiting based on user role
const dynamicRateLimiter = (req, res, next) => {
  let limiter;
  
  switch(req.user?.role) {
    case 'super_admin':
      // Super admin gets higher limits
      limiter = rateLimit({
        windowMs: config.rateLimitWindowMs,
        max: 1000,
        skip: process.env.NODE_ENV === 'development'
      });
      break;
      
    case 'owner':
    case 'manager':
      // Admin users get moderate limits
      limiter = rateLimit({
        windowMs: config.rateLimitWindowMs,
        max: 500
      });
      break;
      
    case 'staff':
      // Staff gets lower limits
      limiter = rateLimit({
        windowMs: config.rateLimitWindowMs,
        max: 200
      });
      break;
      
    default:
      // Customers get standard limits
      limiter = apiLimiter;
  }
  
  return limiter(req, res, next);
};

// Middleware to skip rate limiting for certain paths
const skipRateLimit = (paths) => {
  return (req, res, next) => {
    if (paths.some(path => req.path.startsWith(path))) {
      return next();
    }
    return apiLimiter(req, res, next);
  };
};

module.exports = {
  apiLimiter,
  authLimiter,
  publicLimiter,
  uploadLimiter,
  subscriptionLimiter,
  dynamicRateLimiter,
  skipRateLimit
};