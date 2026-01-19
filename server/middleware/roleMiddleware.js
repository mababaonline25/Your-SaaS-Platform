const Permission = require('../models/Permission');

const roleMiddleware = (requiredPermissions = []) => {
  return async (req, res, next) => {
    try {
      // Skip for super admin
      if (req.user?.role === 'super_admin') {
        return next();
      }
      
      // Skip if no permissions required
      if (!requiredPermissions || requiredPermissions.length === 0) {
        return next();
      }
      
      // Get user role and tenant role
      const userRole = req.user.role;
      const tenantRole = req.user.tenantRole;
      
      // Check if user is a tenant admin
      if (!['owner', 'manager', 'staff'].includes(tenantRole)) {
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions. Admin access required.',
          code: 'INSUFFICIENT_PERMISSIONS'
        });
      }
      
      // Get user permissions from database
      const userPermissions = await Permission.findOne({
        userId: req.user.userId,
        tenantId: req.user.tenantId
      });
      
      if (!userPermissions) {
        // If no specific permissions set, check default role permissions
        const hasAccess = checkDefaultPermissions(tenantRole, requiredPermissions);
        
        if (!hasAccess) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. Required permissions not granted.',
            code: 'PERMISSION_DENIED'
          });
        }
        
        return next();
      }
      
      // Check each required permission
      for (const requiredPermission of requiredPermissions) {
        const [module, action] = requiredPermission.split(':');
        
        const permission = userPermissions.permissions.find(p => p.module === module);
        
        if (!permission) {
          return res.status(403).json({
            success: false,
            message: `Permission denied for module: ${module}`,
            code: 'MODULE_PERMISSION_DENIED'
          });
        }
        
        switch(action) {
          case 'view':
            if (!permission.canView) {
              return res.status(403).json({
                success: false,
                message: `View permission denied for: ${module}`,
                code: 'VIEW_PERMISSION_DENIED'
              });
            }
            break;
            
          case 'create':
            if (!permission.canCreate) {
              return res.status(403).json({
                success: false,
                message: `Create permission denied for: ${module}`,
                code: 'CREATE_PERMISSION_DENIED'
              });
            }
            break;
            
          case 'edit':
            if (!permission.canEdit) {
              return res.status(403).json({
                success: false,
                message: `Edit permission denied for: ${module}`,
                code: 'EDIT_PERMISSION_DENIED'
              });
            }
            break;
            
          case 'delete':
            if (!permission.canDelete) {
              return res.status(403).json({
                success: false,
                message: `Delete permission denied for: ${module}`,
                code: 'DELETE_PERMISSION_DENIED'
              });
            }
            break;
            
          default:
            return res.status(403).json({
              success: false,
              message: `Invalid permission action: ${action}`,
              code: 'INVALID_PERMISSION_ACTION'
            });
        }
      }
      
      next();
      
    } catch (error) {
      console.error('Role middleware error:', error);
      
      return res.status(500).json({
        success: false,
        message: 'Permission check failed',
        code: 'PERMISSION_CHECK_ERROR'
      });
    }
  };
};

// Default permissions for each role
const defaultRolePermissions = {
  owner: {
    'dashboard': ['view'],
    'products': ['view', 'create', 'edit', 'delete'],
    'orders': ['view', 'create', 'edit', 'delete'],
    'customers': ['view', 'create', 'edit', 'delete'],
    'categories': ['view', 'create', 'edit', 'delete'],
    'coupons': ['view', 'create', 'edit', 'delete'],
    'reviews': ['view', 'edit', 'delete'],
    'analytics': ['view'],
    'settings': ['view', 'edit']
  },
  manager: {
    'dashboard': ['view'],
    'products': ['view', 'create', 'edit'],
    'orders': ['view', 'create', 'edit'],
    'customers': ['view', 'create', 'edit'],
    'categories': ['view', 'create', 'edit'],
    'coupons': ['view', 'create', 'edit'],
    'reviews': ['view', 'edit'],
    'analytics': ['view'],
    'settings': ['view']
  },
  staff: {
    'dashboard': ['view'],
    'products': ['view', 'edit'],
    'orders': ['view', 'edit'],
    'customers': ['view'],
    'categories': ['view'],
    'analytics': ['view']
  }
};

const checkDefaultPermissions = (role, requiredPermissions) => {
  if (!defaultRolePermissions[role]) {
    return false;
  }
  
  for (const requiredPermission of requiredPermissions) {
    const [module, action] = requiredPermission.split(':');
    
    if (!defaultRolePermissions[role][module] || 
        !defaultRolePermissions[role][module].includes(action)) {
      return false;
    }
  }
  
  return true;
};

// Helper middleware for common permission sets
const canViewProducts = roleMiddleware(['products:view']);
const canCreateProducts = roleMiddleware(['products:create']);
const canEditProducts = roleMiddleware(['products:edit']);
const canDeleteProducts = roleMiddleware(['products:delete']);

const canViewOrders = roleMiddleware(['orders:view']);
const canEditOrders = roleMiddleware(['orders:edit']);

const canViewCustomers = roleMiddleware(['customers:view']);
const canEditCustomers = roleMiddleware(['customers:edit']);

const canViewAnalytics = roleMiddleware(['analytics:view']);

module.exports = {
  roleMiddleware,
  canViewProducts,
  canCreateProducts,
  canEditProducts,
  canDeleteProducts,
  canViewOrders,
  canEditOrders,
  canViewCustomers,
  canEditCustomers,
  canViewAnalytics
};