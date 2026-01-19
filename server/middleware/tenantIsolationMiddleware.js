const Tenant = require('../models/Tenant');
const AuditLog = require('../models/AuditLog');

const tenantIsolationMiddleware = async (req, res, next) => {
  try {
    // Skip for super admin and public routes
    if (req.user?.role === 'super_admin' || req.isPublicRoute) {
      return next();
    }
    
    // Get tenantId from user
    const tenantId = req.user?.tenantId;
    
    if (!tenantId) {
      console.error('Tenant isolation error: No tenantId found in user');
      return res.status(403).json({
        success: false,
        message: 'Tenant identification failed',
        code: 'TENANT_ID_REQUIRED'
      });
    }
    
    // Check tenant status
    const tenant = await Tenant.findOne({ tenantId, status: 'active' });
    
    if (!tenant) {
      return res.status(403).json({
        success: false,
        message: 'Tenant not found or inactive',
        code: 'TENANT_INACTIVE'
      });
    }
    
    // Check subscription status
    if (!tenant.isSubscriptionActive()) {
      return res.status(403).json({
        success: false,
        message: 'Subscription expired or suspended. Please renew your subscription.',
        code: 'SUBSCRIPTION_EXPIRED'
      });
    }
    
    // Attach tenant to request
    req.tenant = tenant;
    
    // Add tenantId to query for database operations
    if (req.method !== 'GET' && req.body && typeof req.body === 'object') {
      req.body.tenantId = tenantId;
    }
    
    // Log tenant access for audit
    if (req.user && !req.path.includes('/health')) {
      await AuditLog.create({
        action: 'TENANT_ACCESS',
        userId: req.user.userId,
        userEmail: req.user.email,
        tenantId: tenantId,
        userRole: req.user.role,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        endpoint: req.originalUrl,
        method: req.method,
        metadata: {
          tenantName: tenant.name,
          subscriptionPlan: tenant.subscriptionPlan
        },
        timestamp: new Date()
      });
    }
    
    next();
    
  } catch (error) {
    console.error('Tenant isolation middleware error:', error);
    
    return res.status(500).json({
      success: false,
      message: 'Tenant isolation check failed',
      code: 'TENANT_CHECK_ERROR'
    });
  }
};

// Middleware for routes that need tenant from slug
const tenantSlugMiddleware = async (req, res, next) => {
  try {
    const { tenantSlug } = req.params;
    
    if (!tenantSlug) {
      return next();
    }
    
    // Find tenant by slug
    const tenant = await Tenant.findOne({ 
      slug: tenantSlug,
      status: 'active'
    });
    
    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Store not found',
        code: 'STORE_NOT_FOUND'
      });
    }
    
    // Check subscription status for public access
    if (!tenant.isSubscriptionActive()) {
      return res.status(403).json({
        success: false,
        message: 'This store is currently unavailable. Please try again later.',
        code: 'STORE_SUSPENDED'
      });
    }
    
    // Attach tenant to request for storefront
    req.tenant = tenant;
    req.tenantSlug = tenantSlug;
    req.isPublicRoute = true;
    
    next();
    
  } catch (error) {
    console.error('Tenant slug middleware error:', error);
    next(error);
  }
};

// Middleware to enforce tenant limits
const tenantLimitsMiddleware = async (req, res, next) => {
  try {
    if (!req.tenant || req.user?.role === 'super_admin') {
      return next();
    }
    
    const tenant = req.tenant;
    
    // Check product limit
    if (req.path.includes('/products') && req.method === 'POST') {
      if (!tenant.canAddProduct()) {
        return res.status(403).json({
          success: false,
          message: `Product limit reached (${tenant.productLimit} products). Please upgrade your plan.`,
          code: 'PRODUCT_LIMIT_REACHED'
        });
      }
    }
    
    // Check order limit
    if (req.path.includes('/orders') && req.method === 'POST') {
      if (!tenant.canProcessOrder()) {
        return res.status(403).json({
          success: false,
          message: `Order limit reached (${tenant.orderLimit} orders). Please upgrade your plan.`,
          code: 'ORDER_LIMIT_REACHED'
        });
      }
    }
    
    next();
    
  } catch (error) {
    console.error('Tenant limits middleware error:', error);
    next(error);
  }
};

module.exports = {
  tenantIsolationMiddleware,
  tenantSlugMiddleware,
  tenantLimitsMiddleware
};