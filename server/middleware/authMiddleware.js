const jwt = require('jsonwebtoken');
const config = require('../config/environment');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

const authMiddleware = async (req, res, next) => {
  try {
    // Get token from header or cookie
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.token) {
      token = req.cookies.token;
    }
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please login.',
        code: 'AUTH_REQUIRED'
      });
    }
    
    // Verify token
    const decoded = jwt.verify(token, config.jwtSecret);
    
    // Check if user exists
    const user = await User.findOne({ 
      userId: decoded.userId,
      status: { $ne: 'deleted' }
    }).select('-__v');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found or account deactivated',
        code: 'USER_NOT_FOUND'
      });
    }
    
    // Check if user is suspended
    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact support.',
        code: 'ACCOUNT_SUSPENDED'
      });
    }
    
    // Attach user to request
    req.user = user;
    
    // Log authentication for audit (skip for polling endpoints)
    if (!req.path.includes('/health') && !req.path.includes('/socket.io')) {
      await AuditLog.create({
        action: 'AUTH_MIDDLEWARE',
        userId: user.userId,
        userEmail: user.email,
        tenantId: user.tenantId,
        userRole: user.role,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        endpoint: req.originalUrl,
        method: req.method,
        timestamp: new Date()
      });
    }
    
    next();
    
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token',
        code: 'INVALID_TOKEN'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Authentication token expired. Please login again.',
        code: 'TOKEN_EXPIRED'
      });
    }
    
    return res.status(500).json({
      success: false,
      message: 'Authentication server error',
      code: 'AUTH_SERVER_ERROR'
    });
  }
};

const optionalAuthMiddleware = async (req, res, next) => {
  try {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.token) {
      token = req.cookies.token;
    }
    
    if (token) {
      const decoded = jwt.verify(token, config.jwtSecret);
      const user = await User.findOne({ 
        userId: decoded.userId,
        status: { $ne: 'deleted' }
      }).select('-__v');
      
      if (user && user.status !== 'suspended') {
        req.user = user;
      }
    }
    
    next();
    
  } catch (error) {
    // For optional auth, we just continue without user
    next();
  }
};

const superAdminAuth = async (req, res, next) => {
  await authMiddleware(req, res, () => {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Super admin privileges required.',
        code: 'SUPER_ADMIN_REQUIRED'
      });
    }
    next();
  });
};

const tenantAdminAuth = async (req, res, next) => {
  await authMiddleware(req, res, () => {
    const allowedRoles = ['super_admin', 'owner', 'manager', 'staff'];
    
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.',
        code: 'ADMIN_REQUIRED'
      });
    }
    next();
  });
};

const customerAuth = async (req, res, next) => {
  await authMiddleware(req, res, () => {
    // All authenticated users can access customer endpoints
    next();
  });
};

module.exports = {
  authMiddleware,
  optionalAuthMiddleware,
  superAdminAuth,
  tenantAdminAuth,
  customerAuth
};