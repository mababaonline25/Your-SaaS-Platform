const mongoose = require('mongoose');
const validator = require('validator');

const userSchema = new mongoose.Schema({
  // Identification
  userId: {
    type: String,
    required: true,
    unique: true
  },
  tenantId: {
    type: String,
    required: [true, 'Tenant ID is required'],
    index: true
  },
  
  // Personal Information
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    validate: [validator.isEmail, 'Please provide a valid email']
  },
  mobileNumber: {
    type: String,
    required: [true, 'Mobile number is required'],
    trim: true,
    index: true
  },
  
  // Authentication
  firebaseUid: {
    type: String,
    required: true,
    unique: true
  },
  role: {
    type: String,
    enum: ['super_admin', 'owner', 'manager', 'staff', 'customer'],
    default: 'customer',
    required: true
  },
  
  // Tenant-specific role (for multi-admin support)
  tenantRole: {
    type: String,
    enum: ['owner', 'manager', 'staff', null],
    default: null
  },
  permissions: [{
    module: String,
    canView: Boolean,
    canCreate: Boolean,
    canEdit: Boolean,
    canDelete: Boolean
  }],
  
  // Profile
  avatar: String,
  dateOfBirth: Date,
  gender: {
    type: String,
    enum: ['male', 'female', 'other', 'prefer_not_to_say']
  },
  
  // Address
  addresses: [{
    type: {
      type: String,
      enum: ['home', 'work', 'other'],
      default: 'home'
    },
    street: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
    isDefault: {
      type: Boolean,
      default: false
    }
  }],
  
  // Stats (for customers)
  totalOrders: {
    type: Number,
    default: 0
  },
  totalSpent: {
    type: Number,
    default: 0
  },
  lastOrderDate: Date,
  
  // Status
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended', 'deleted'],
    default: 'active'
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  phoneVerified: {
    type: Boolean,
    default: false
  },
  
  // Preferences
  preferences: {
    emailNotifications: {
      type: Boolean,
      default: true
    },
    smsNotifications: {
      type: Boolean,
      default: true
    },
    newsletter: {
      type: Boolean,
      default: false
    }
  },
  
  // Security
  lastLoginAt: Date,
  lastLoginIp: String,
  loginAttempts: {
    type: Number,
    default: 0
  },
  lockUntil: Date,
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes
userSchema.index({ tenantId: 1, email: 1 });
userSchema.index({ tenantId: 1, role: 1 });
userSchema.index({ email: 1 });
userSchema.index({ mobileNumber: 1 });
userSchema.index({ firebaseUid: 1 });
userSchema.index({ tenantId: 1, status: 1 });
userSchema.index({ createdAt: -1 });

// Virtuals
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Pre-save middleware
userSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Methods
userSchema.methods.isAdmin = function() {
  return ['super_admin', 'owner', 'manager', 'staff'].includes(this.role);
};

userSchema.methods.isTenantAdmin = function() {
  return ['owner', 'manager', 'staff'].includes(this.tenantRole);
};

userSchema.methods.hasPermission = function(module, action) {
  if (this.role === 'super_admin') return true;
  
  const permission = this.permissions.find(p => p.module === module);
  if (!permission) return false;
  
  switch(action) {
    case 'view': return permission.canView;
    case 'create': return permission.canCreate;
    case 'edit': return permission.canEdit;
    case 'delete': return permission.canDelete;
    default: return false;
  }
};

const User = mongoose.model('User', userSchema);

module.exports = User;