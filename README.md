# 🛍️ Enterprise Multi-Tenant SaaS E-commerce Platform

A commercial-grade, white-label SaaS e-commerce platform built with MERN stack (MongoDB, Express, React, Node.js). Supports multiple tenants (vendors) with complete isolation, subscription management, and enterprise features.

## ✨ Features

### 🏢 Multi-Tenant Architecture
- Complete data isolation between tenants
- Shared codebase, separate branding per tenant
- Tenant-specific domains/slugs
- Subscription-based access control

### 👥 User Roles
- **Super Admin**: Platform owner with full control
- **Tenant Admin**: Business owner managing their store
- **Manager/Staff**: Tenant team members with permissions
- **Customers**: End-users shopping at tenant stores

### 🛍️ E-commerce Features
- Product management with variants
- Category management
- Shopping cart & checkout
- Order management with status tracking
- Customer accounts
- Reviews & ratings
- Coupon system

### 🎨 White-Label Branding
- Custom logos via ImgBB
- Brand colors (primary/secondary)
- Tenant-specific themes
- Customizable storefront

### 💳 Subscription & Billing
- Multiple plans (Free, Pro, Enterprise)
- Automatic subscription enforcement
- Usage limits (products, orders, users)
- Automatic suspension on expiry

### 📊 Analytics & Reporting
- Sales reports per tenant
- Platform-wide analytics for super admin
- Order trends & customer insights
- Export data to CSV

### 🔐 Security
- Firebase authentication
- JWT-based sessions
- Role-based access control
- API rate limiting
- Audit logging
- Input validation & sanitization

### 📄 Invoice System
- Automatic PDF invoice generation
- Tenant-branded invoices
- Printable invoices
- Email delivery

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ & npm
- MongoDB Atlas account (or local MongoDB)
- Firebase project
- Git

### 1. Clone Repository
```bash
git clone <repository-url>
cd ecommerce-saas-platform

2. Backend Setup
```bash
cd server
cp .env.example .env
# Edit .env with your credentials
npm install
npm run dev
3. Frontend Setup
bash
cd ../client
cp .env.example .env
# Edit .env with your credentials
npm install
npm start
4. Initial Setup
Access Super Admin panel: http://localhost:3000/super-admin

Create your first tenant

Tenant can access their admin panel: http://localhost:3000/admin

Customers can access store: http://localhost:3000/store/{tenant-slug}