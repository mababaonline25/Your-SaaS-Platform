const mongoose = require('mongoose');

const tenantSchema = new mongoose.Schema({
  // Identification
  tenantId: {
    type: String,
    required: true,
    unique: true,
    immutable: true
  },
  name: {
    type: String,
    required: [true, 'Tenant name is required'],
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  
  // Contact Information
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  mobileNumber: {
    type: String,
    required: [true, 'Mobile number is required'],
    trim: true
  },
  
  // Branding
  logo: {
    type: String,
    default: null
  },
  primaryColor: {
    type: String,
    default: '#3B82F6'
  },
  secondaryColor: {
    type: String,
    default: '#10B981'
  },
  
  // Subscription
  subscriptionPlan: {
    type: String,
    enum: ['free', 'pro', 'enterprise'],
    default: 'free'
  },
  subscriptionStatus: {
    type: String,
    enum: ['active', 'expired', 'suspended', 'cancelled'],
    default: 'active'
  },
  subscriptionExpiryDate: {
    type: Date,
    default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
  },
  
  // Limits
  productLimit: {
    type: Number,
    default: 50
  },
  orderLimit: {
    type: Number,
    default: 100
  },
  adminUserLimit: {
    type: Number,
    default: 1
  },
  
  // Stats
  totalProducts: {
    type: Number,
    default: 0
  },
  totalOrders: {
    type: Number,
    default: 0
  },
  totalRevenue: {
    type: Number,
    default: 0
  },
  
  // Status
  status: {
    type: String,
    enum: ['active', 'suspended', 'pending', 'deleted'],
    default: 'active'
  },
  suspensionReason: {
    type: String,
    default: null
  },
  
  // Settings
  settings: {
    currency: {
      type: String,
      default: 'BDT'
    },
    timezone: {
      type: String,
      default: 'Asia/Dhaka'
    },
    language: {
      type: String,
      default: 'en'
    },
    taxRate: {
      type: Number,
      default: 0
    },
    shippingCost: {
      type: Number,
      default: 0
    }
  },
  
  // SEO
  seoTitle: String,
  seoDescription: String,
  seoKeywords: [String],
  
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
tenantSchema.index({ tenantId: 1 });
tenantSchema.index({ slug: 1 });
tenantSchema.index({ email: 1 });
tenantSchema.index({ status: 1, subscriptionStatus: 1 });
tenantSchema.index({ subscriptionExpiryDate: 1 });
tenantSchema.index({ createdAt: -1 });

// Pre-save middleware
tenantSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Static methods
tenantSchema.statics.findBySlug = function(slug) {
  return this.findOne({ slug, status: 'active' });
};

tenantSchema.statics.isSlugAvailable = function(slug) {
  return this.findOne({ slug }).then(tenant => !tenant);
};

// Instance methods
tenantSchema.methods.isSubscriptionActive = function() {
  return this.subscriptionStatus === 'active' && 
         this.subscriptionExpiryDate > new Date() &&
         this.status === 'active';
};

tenantSchema.methods.canAddProduct = function() {
  return this.totalProducts < this.productLimit;
};

tenantSchema.methods.canProcessOrder = function() {
  return this.totalOrders < this.orderLimit;
};

const Tenant = mongoose.model('Tenant', tenantSchema);

module.exports = Tenant;