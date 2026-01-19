const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  // Identification
  tenantId: {
    type: String,
    required: [true, 'Tenant ID is required'],
    index: true
  },
  productId: {
    type: String,
    required: true,
    unique: true
  },
  
  // Basic Information
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true
  },
  slug: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Product description is required']
  },
  shortDescription: String,
  
  // SKU & Inventory
  sku: {
    type: String,
    required: [true, 'SKU is required'],
    unique: true,
    uppercase: true,
    trim: true
  },
  barcode: String,
  stock: {
    type: Number,
    required: [true, 'Stock quantity is required'],
    min: [0, 'Stock cannot be negative'],
    default: 0
  },
  lowStockThreshold: {
    type: Number,
    default: 5
  },
  manageStock: {
    type: Boolean,
    default: true
  },
  allowBackorders: {
    type: Boolean,
    default: false
  },
  
  // Pricing
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  compareAtPrice: Number,
  costPrice: Number,
  profitMargin: Number,
  
  // Categories & Tags
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'Category is required']
  },
  subcategoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category'
  },
  tags: [String],
  
  // Images
  images: [{
    url: String,
    alt: String,
    isPrimary: {
      type: Boolean,
      default: false
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Specifications
  weight: Number,
  dimensions: {
    length: Number,
    width: Number,
    height: Number
  },
  brand: String,
  model: String,
  color: String,
  size: String,
  
  // Variants
  hasVariants: {
    type: Boolean,
    default: false
  },
  variants: [{
    variantId: String,
    name: String,
    sku: String,
    price: Number,
    stock: Number,
    attributes: [{
      name: String,
      value: String
    }],
    image: String
  }],
  
  // SEO
  seoTitle: String,
  seoDescription: String,
  seoKeywords: [String],
  metaRobots: String,
  
  // Status
  status: {
    type: String,
    enum: ['draft', 'published', 'out_of_stock', 'discontinued', 'archived'],
    default: 'published'
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  isTrending: {
    type: Boolean,
    default: false
  },
  
  // Analytics
  views: {
    type: Number,
    default: 0
  },
  purchases: {
    type: Number,
    default: 0
  },
  wishlistCount: {
    type: Number,
    default: 0
  },
  averageRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  reviewCount: {
    type: Number,
    default: 0
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  publishedAt: Date
}, {
  timestamps: true
});

// Indexes
productSchema.index({ tenantId: 1, productId: 1 });
productSchema.index({ tenantId: 1, sku: 1 });
productSchema.index({ tenantId: 1, categoryId: 1 });
productSchema.index({ tenantId: 1, status: 1 });
productSchema.index({ tenantId: 1, isFeatured: 1 });
productSchema.index({ tenantId: 1, createdAt: -1 });
productSchema.index({ name: 'text', description: 'text', tags: 'text' });

// Pre-save middleware
productSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Calculate profit margin if cost price exists
  if (this.costPrice && this.price) {
    this.profitMargin = ((this.price - this.costPrice) / this.costPrice) * 100;
  }
  
  // Set published date if status changes to published
  if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  
  next();
});

// Static methods
productSchema.statics.getLowStockProducts = function(tenantId) {
  return this.find({
    tenantId,
    stock: { $lte: '$lowStockThreshold' },
    status: 'published',
    manageStock: true
  });
};

productSchema.statics.updateStock = async function(productId, tenantId, quantity) {
  const product = await this.findOne({ productId, tenantId });
  
  if (!product) {
    throw new Error('Product not found');
  }
  
  if (!product.manageStock) {
    return product;
  }
  
  if (!product.allowBackorders && product.stock + quantity < 0) {
    throw new Error('Insufficient stock');
  }
  
  product.stock += quantity;
  await product.save();
  
  return product;
};

const Product = mongoose.model('Product', productSchema);

module.exports = Product;