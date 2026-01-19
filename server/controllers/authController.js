const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/environment');
const { 
  verifyIdToken, 
  createUser, 
  getUserByEmail,
  updateUser,
  deleteUser 
} = require('../config/firebase-admin');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const AuditLog = require('../models/AuditLog');
const { sendEmail } = require('../services/emailService');
const { generateUserId, generateTenantId } = require('../utils/helpers');

// Generate JWT Token
const generateToken = (userId, email, role, tenantId) => {
  return jwt.sign(
    { userId, email, role, tenantId },
    config.jwtSecret,
    { expiresIn: config.jwtExpire }
  );
};

// Set JWT Cookie
const setTokenCookie = (res, token) => {
  const cookieOptions = {
    expires: new Date(Date.now() + config.jwtCookieExpire * 24 * 60 * 60 * 1000),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  };

  res.cookie('token', token, cookieOptions);
};

// Firebase Signup/Login
const firebaseAuth = async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Firebase ID token is required',
        code: 'ID_TOKEN_REQUIRED'
      });
    }

    // Verify Firebase token
    const decodedToken = await verifyIdToken(idToken);
    
    // Check if user exists in our database
    let user = await User.findOne({ email: decodedToken.email });

    if (user) {
      // Update last login
      user.lastLoginAt = new Date();
      user.lastLoginIp = req.ip;
      await user.save();

      // Generate JWT token
      const token = generateToken(user.userId, user.email, user.role, user.tenantId);

      // Set cookie
      setTokenCookie(res, token);

      // Log login
      await AuditLog.create({
        action: 'LOGIN',
        userId: user.userId,
        userEmail: user.email,
        tenantId: user.tenantId,
        userRole: user.role,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        endpoint: '/api/v1/auth/login',
        method: 'POST',
        timestamp: new Date()
      });

      return res.status(200).json({
        success: true,
        message: 'Login successful',
        data: {
          token,
          user: {
            userId: user.userId,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            tenantId: user.tenantId,
            avatar: user.avatar,
            permissions: user.permissions
          }
        }
      });
    }

    // New user - Sign up
    return res.status(200).json({
      success: true,
      message: 'New user detected. Please complete registration.',
      data: {
        email: decodedToken.email,
        firebaseUid: decodedToken.uid,
        requiresRegistration: true
      }
    });

  } catch (error) {
    console.error('Firebase auth error:', error.message);

    return res.status(401).json({
      success: false,
      message: 'Authentication failed',
      code: 'AUTH_FAILED'
    });
  }
};

// Complete Registration
const completeRegistration = async (req, res) => {
  try {
    const { 
      email, 
      firebaseUid, 
      firstName, 
      lastName, 
      mobileNumber,
      role,
      tenantData // Optional for tenant admin registration
    } = req.body;

    // Validate required fields
    if (!email || !firebaseUid || !firstName || !lastName || !mobileNumber) {
      return res.status(400).json({
        success: false,
        message: 'All required fields must be provided',
        code: 'MISSING_FIELDS'
      });
    }

    // Check if email already registered
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered',
        code: 'EMAIL_EXISTS'
      });
    }

    let tenantId;
    let userRole = role || 'customer';

    // Handle tenant admin registration
    if (userRole === 'owner' && tenantData) {
      // Create tenant first
      const tenantId = generateTenantId();
      const slug = tenantData.name.toLowerCase().replace(/[^a-z0-9]/g, '-');

      // Check if slug is available
      const existingTenant = await Tenant.findOne({ slug });
      if (existingTenant) {
        return res.status(400).json({
          success: false,
          message: 'Store name already taken. Please choose another name.',
          code: 'SLUG_EXISTS'
        });
      }

      const tenant = await Tenant.create({
        tenantId,
        name: tenantData.name,
        slug,
        email,
        mobileNumber,
        subscriptionPlan: 'free',
        subscriptionStatus: 'active',
        subscriptionExpiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: 'active',
        settings: {
          currency: tenantData.currency || 'BDT',
          timezone: tenantData.timezone || 'Asia/Dhaka'
        }
      });

      tenantId = tenant.tenantId;
      userRole = 'owner';
    } else {
      // For customers or non-tenant users
      tenantId = 'system'; // Default system tenant
    }

    // Create user
    const userId = generateUserId();
    
    const user = await User.create({
      userId,
      tenantId,
      firstName,
      lastName,
      email,
      mobileNumber,
      firebaseUid,
      role: userRole,
      tenantRole: userRole === 'owner' ? 'owner' : null,
      status: 'active',
      lastLoginAt: new Date(),
      lastLoginIp: req.ip
    });

    // Generate JWT token
    const token = generateToken(userId, email, userRole, tenantId);

    // Set cookie
    setTokenCookie(res, token);

    // Send welcome email
    try {
      await sendEmail({
        to: email,
        subject: 'Welcome to Our Platform',
        template: 'welcome',
        data: {
          name: `${firstName} ${lastName}`,
          role: userRole
        }
      });
    } catch (emailError) {
      console.error('Welcome email failed:', emailError.message);
      // Don't fail registration if email fails
    }

    // Log registration
    await AuditLog.create({
      action: 'REGISTRATION',
      userId: user.userId,
      userEmail: user.email,
      tenantId: user.tenantId,
      userRole: user.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: '/api/v1/auth/register',
      method: 'POST',
      metadata: {
        registrationType: userRole
      },
      timestamp: new Date()
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        token,
        user: {
          userId: user.userId,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          tenantId: user.tenantId,
          avatar: user.avatar
        }
      }
    });

  } catch (error) {
    console.error('Registration error:', error);

    return res.status(500).json({
      success: false,
      message: 'Registration failed',
      code: 'REGISTRATION_FAILED',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Logout
const logout = async (req, res) => {
  try {
    // Clear token cookie
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    // Log logout
    if (req.user) {
      await AuditLog.create({
        action: 'LOGOUT',
        userId: req.user.userId,
        userEmail: req.user.email,
        tenantId: req.user.tenantId,
        userRole: req.user.role,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        endpoint: '/api/v1/auth/logout',
        method: 'POST',
        timestamp: new Date()
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });

  } catch (error) {
    console.error('Logout error:', error);
    
    return res.status(500).json({
      success: false,
      message: 'Logout failed',
      code: 'LOGOUT_FAILED'
    });
  }
};

// Get Current User
const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.user.userId })
      .select('-__v -firebaseUid')
      .populate('tenantId', 'name slug subscriptionPlan status');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    return res.status(200).json({
      success: true,
      data: { user }
    });

  } catch (error) {
    console.error('Get current user error:', error);
    
    return res.status(500).json({
      success: false,
      message: 'Failed to get user data',
      code: 'USER_FETCH_FAILED'
    });
  }
};

// Update Profile
const updateProfile = async (req, res) => {
  try {
    const { firstName, lastName, mobileNumber, avatar } = req.body;
    const userId = req.user.userId;

    // Build update object
    const updateData = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (mobileNumber) updateData.mobileNumber = mobileNumber;
    if (avatar) updateData.avatar = avatar;

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No data provided for update',
        code: 'NO_UPDATE_DATA'
      });
    }

    // Update user
    const user = await User.findOneAndUpdate(
      { userId },
      { $set: updateData },
      { new: true, runValidators: true }
    ).select('-__v -firebaseUid');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // Log profile update
    await AuditLog.create({
      action: 'PROFILE_UPDATE',
      userId: user.userId,
      userEmail: user.email,
      tenantId: user.tenantId,
      userRole: user.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: '/api/v1/auth/profile',
      method: 'PUT',
      metadata: {
        updatedFields: Object.keys(updateData)
      },
      timestamp: new Date()
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: { user }
    });

  } catch (error) {
    console.error('Update profile error:', error);
    
    return res.status(500).json({
      success: false,
      message: 'Profile update failed',
      code: 'PROFILE_UPDATE_FAILED'
    });
  }
};

// Request Password Reset
const requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required',
        code: 'EMAIL_REQUIRED'
      });
    }

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      // Don't reveal that user doesn't exist for security
      return res.status(200).json({
        success: true,
        message: 'If an account exists with this email, you will receive a password reset link.'
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = Date.now() + 3600000; // 1 hour

    // Save reset token to user (in a real app, you'd store this in database)
    // For now, we'll just log it
    console.log(`Reset token for ${email}: ${resetToken}`);

    // Send reset email
    const resetLink = `${config.clientUrl}/reset-password?token=${resetToken}&email=${encodeURIComponent(email)}`;

    try {
      await sendEmail({
        to: email,
        subject: 'Password Reset Request',
        template: 'password-reset',
        data: {
          name: `${user.firstName} ${user.lastName}`,
          resetLink,
          expiryTime: '1 hour'
        }
      });
    } catch (emailError) {
      console.error('Password reset email failed:', emailError.message);
      throw new Error('Failed to send reset email');
    }

    // Log password reset request
    await AuditLog.create({
      action: 'PASSWORD_RESET_REQUEST',
      userId: user.userId,
      userEmail: user.email,
      tenantId: user.tenantId,
      userRole: user.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: '/api/v1/auth/forgot-password',
      method: 'POST',
      timestamp: new Date()
    });

    return res.status(200).json({
      success: true,
      message: 'Password reset link sent to your email'
    });

  } catch (error) {
    console.error('Password reset request error:', error);
    
    return res.status(500).json({
      success: false,
      message: 'Failed to process password reset request',
      code: 'PASSWORD_RESET_FAILED'
    });
  }
};

// Verify Token (for frontend)
const verifyToken = async (req, res) => {
  try {
    const token = req.cookies?.token || 
                 (req.headers.authorization && req.headers.authorization.split(' ')[1]);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided',
        code: 'NO_TOKEN'
      });
    }

    const decoded = jwt.verify(token, config.jwtSecret);
    
    // Check if user still exists
    const user = await User.findOne({ userId: decoded.userId, status: 'active' });
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User no longer exists',
        code: 'USER_INACTIVE'
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        valid: true,
        user: {
          userId: user.userId,
          email: user.email,
          role: user.role,
          tenantId: user.tenantId
        }
      }
    });

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired',
        code: 'TOKEN_EXPIRED'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Token verification failed',
      code: 'TOKEN_VERIFICATION_FAILED'
    });
  }
};

module.exports = {
  firebaseAuth,
  completeRegistration,
  logout,
  getCurrentUser,
  updateProfile,
  requestPasswordReset,
  verifyToken
};