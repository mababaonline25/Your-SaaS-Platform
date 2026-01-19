const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const environment = process.env.NODE_ENV || 'development';

const config = {
  // Server
  env: environment,
  port: process.env.PORT || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  serverUrl: process.env.SERVER_URL || 'http://localhost:5000',
  
  // MongoDB
  mongodbUri: process.env.MONGODB_URI,
  
  // JWT
  jwtSecret: process.env.JWT_SECRET,
  jwtExpire: process.env.JWT_EXPIRE || '7d',
  jwtCookieExpire: parseInt(process.env.JWT_COOKIE_EXPIRE) || 7,
  
  // Firebase
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY,
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  
  // Email
  smtpHost: process.env.SMTP_HOST,
  smtpPort: process.env.SMTP_PORT,
  smtpUser: process.env.SMTP_USER,
  smtpPass: process.env.SMTP_PASS,
  fromEmail: process.env.FROM_EMAIL,
  fromName: process.env.FROM_NAME,
  
  // ImgBB
  imgbbApiKey: process.env.IMGBB_API_KEY,
  
  // Stripe
  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  
  // Rate Limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  
  // Subscription Plans
  freePlanMaxProducts: parseInt(process.env.FREE_PLAN_MAX_PRODUCTS) || 50,
  freePlanMaxOrders: parseInt(process.env.FREE_PLAN_MAX_ORDERS) || 100,
  proPlanMaxProducts: parseInt(process.env.PRO_PLAN_MAX_PRODUCTS) || 1000,
  proPlanMaxOrders: parseInt(process.env.PRO_PLAN_MAX_ORDERS) || 10000,
  enterprisePlanMaxProducts: parseInt(process.env.ENTERPRISE_PLAN_MAX_PRODUCTS) || 10000,
  enterprisePlanMaxOrders: parseInt(process.env.ENTERPRISE_PLAN_MAX_ORDERS) || 100000,
  
  // Features
  features: {
    enablePayments: !!process.env.STRIPE_SECRET_KEY,
    enableEmail: !!process.env.SMTP_HOST,
    enableImageUpload: !!process.env.IMGBB_API_KEY,
    enableAnalytics: true,
    enableAuditLogs: true
  },
  
  // Security
  corsOrigins: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : [
    'http://localhost:3000',
    'http://localhost:3001',
    'https://yourdomain.com'
  ],
  
  // Logging
  logLevel: process.env.LOG_LEVEL || 'info'
};

// Validate required environment variables
const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_SECRET',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_PRIVATE_KEY',
  'FIREBASE_CLIENT_EMAIL'
];

const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:', missingEnvVars);
  
  if (environment === 'production') {
    process.exit(1);
  } else {
    console.warn('⚠️  Running in development with missing environment variables');
  }
}

module.exports = config;