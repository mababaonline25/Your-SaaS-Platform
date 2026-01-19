const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  // Identification
  orderId: {
    type: String,
    required: true,
    unique: true
  },
  tenantId: {
    type: String,
    required: [true, 'Tenant ID is required'],
    index: true
  },
  
  // Customer Information (REQUIRED - Auto embedded)
  customerId: {
    type: String,
    required: [true, 'Customer ID is required']
  },
  customerName: {
    type: String,
    required: [true, 'Customer name is required'],
    trim: true
  },
  customerEmail: {
    type: String,
    required: [true, 'Customer email is required'],
    lowercase: true,
    trim: true
  },
  customerMobileNumber: {
    type: String,
    required: [true, 'Customer mobile number is required'],
    trim: true
  },
  
  // Order Items (MUST be an ARRAY - Critical Rule)
  items: {
    type: [{
      productId: {
        type: String,
        required: true
      },
      productName: {
        type: String,
        required: true
      },
      sku: String,
      variantId: String,
      variantName: String,
      quantity: {
        type: Number,
        required: true,
        min: 1
      },
      unitPrice: {
        type: Number,
        required: true,
        min: 0
      },
      totalPrice: {
        type: Number,
        required: true,
        min: 0
      },
      image: String,
      weight: Number,
      dimensions: {
        length: Number,
        width: Number,
        height: Number
      }
    }],
    required: [true, 'Order items are required'],
    validate: {
      validator: function(items) {
        return Array.isArray(items) && items.length > 0;
      },
      message: 'Order items must be a non-empty array'
    }
  },
  
  // Shipping Address
  shippingAddress: {
    type: {
      type: String,
      enum: ['home', 'work', 'other'],
      default: 'home'
    },
    street: {
      type: String,
      required: [true, 'Street address is required']
    },
    city: {
      type: String,
      required: [true, 'City is required']
    },
    state: String,
    postalCode: String,
    country: {
      type: String,
      required: [true, 'Country is required']
    },
    contactName: String,
    contactPhone: String,
    deliveryInstructions: String
  },
  
  // Billing Address
  billingAddress: {
    sameAsShipping: {
      type: Boolean,
      default: true
    },
    street: String,
    city: String,
    state: String,
    postalCode: String,
    country: String
  },
  
  // Pricing
  subtotal: {
    type: Number,
    required: true,
    min: 0
  },
  discount: {
    type: Number,
    default: 0,
    min: 0
  },
  tax: {
    type: Number,
    default: 0,
    min: 0
  },
  shippingCost: {
    type: Number,
    default: 0,
    min: 0
  },
  total: {
    type: Number,
    required: true,
    min: 0
  },
  
  // Coupon
  couponCode: String,
  couponDiscount: {
    type: Number,
    default: 0
  },
  
  // Payment Information
  paymentId: String,
  paymentMethod: {
    type: String,
    enum: ['cod', 'card', 'bank_transfer', 'mobile_banking', 'wallet'],
    default: 'cod'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'refunded', 'partially_refunded'],
    default: 'pending'
  },
  transactionReference: String,
  paidAt: Date,
  
  // Order Status
  orderStatus: {
    type: String,
    enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'],
    default: 'pending'
  },
  statusHistory: [{
    status: String,
    changedBy: String,
    changedById: String,
    reason: String,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Shipping
  shippingMethod: String,
  trackingNumber: String,
  carrier: String,
  estimatedDelivery: Date,
  deliveredAt: Date,
  
  // Invoice
  invoiceId: {
    type: String,
    required: true,
    unique: true
  },
  invoiceNumber: String,
  invoiceGeneratedAt: Date,
  
  // Notes
  customerNotes: String,
  adminNotes: String,
  
  // Audit
  createdBy: {
    type: String,
    required: true
  },
  updatedBy: String,
  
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
orderSchema.index({ tenantId: 1, orderId: 1 });
orderSchema.index({ tenantId: 1, customerId: 1 });
orderSchema.index({ tenantId: 1, customerEmail: 1 });
orderSchema.index({ tenantId: 1, customerMobileNumber: 1 });
orderSchema.index({ tenantId: 1, orderStatus: 1 });
orderSchema.index({ tenantId: 1, paymentStatus: 1 });
orderSchema.index({ tenantId: 1, createdAt: -1 });
orderSchema.index({ 'items.productId': 1 });

// Pre-save middleware
orderSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Calculate total if not set
  if (!this.total) {
    this.total = this.subtotal - this.discount + this.tax + this.shippingCost;
  }
  
  // Copy shipping to billing if same
  if (this.billingAddress.sameAsShipping) {
    this.billingAddress = {
      ...this.shippingAddress,
      sameAsShipping: true
    };
  }
  
  next();
});

// Pre-validate middleware - Ensure items is always an array
orderSchema.pre('validate', function(next) {
  if (!Array.isArray(this.items)) {
    this.items = [];
  }
  next();
});

// Methods
orderSchema.methods.addStatusUpdate = function(status, changedBy, changedById, reason) {
  this.statusHistory.push({
    status,
    changedBy,
    changedById,
    reason,
    timestamp: new Date()
  });
  this.orderStatus = status;
};

orderSchema.methods.canCancel = function() {
  const nonCancellableStatuses = ['shipped', 'delivered', 'cancelled'];
  return !nonCancellableStatuses.includes(this.orderStatus);
};

orderSchema.methods.canUpdateStatus = function(newStatus) {
  const allowedTransitions = {
    'pending': ['confirmed', 'processing', 'cancelled'],
    'confirmed': ['processing', 'cancelled'],
    'processing': ['shipped', 'cancelled'],
    'shipped': ['delivered'],
    'delivered': ['returned'],
    'cancelled': [],
    'returned': []
  };
  
  return allowedTransitions[this.orderStatus]?.includes(newStatus) || false;
};

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;