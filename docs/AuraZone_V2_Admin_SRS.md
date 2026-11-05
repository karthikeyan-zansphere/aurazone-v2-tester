# Software Requirements Specification (SRS)
## AuraZone V2 — Enterprise Admin Dashboard

**Document Version:** 2.0.0  
**Status:** Approved / Architecture-Aligned  
**Date:** November 2026  
**System Name:** AuraZone V2 E-Commerce Platform — Admin Web Application  
**Target Codebase:** `apps/admin` (Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, TanStack Query v5, Zustand)

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) document provides a formal, comprehensive description of the functional, non-functional, interface, and behavioral requirements for the **AuraZone V2 Admin Website** (`@aurazone/admin`). It serves as the definitive reference for software engineers, product managers, quality assurance testers, and system architects.

### 1.2 Document Conventions
- **Requirement Identifiers:** 
  - `FR-AUTH-XXX`: Authentication & Access Control
  - `FR-DASH-XXX`: Dashboard & Executive Overview
  - `FR-ORD-XXX`: Order Management & Fulfillment
  - `FR-SHP-XXX`: Shipment & Carrier Tracking
  - `FR-PAY-XXX`: Payment & Transaction Audit
  - `FR-INV-XXX`: Inventory & Stock Control
  - `FR-CUST-XXX`: Customer Directory & CRM
  - `FR-STR-XXX`: Store & Vendor Management
  - `FR-PRD-XXX`: Product Catalog & Variant Management
  - `FR-CPN-XXX`: Coupons & Promotion Management
  - `FR-CMS-XXX`: Storefront Visual CMS Builder
  - `FR-ANL-XXX`: Analytics & Intelligence Reporting
  - `FR-NTF-XXX`: Notification Center & Preferences
  - `FR-SET-XXX`: Account, Security & Global Settings
  - `NFR-XXX`: Non-Functional Requirements
- **Priority Scale:** High (Core MVP / Operational Blocker), Medium (Essential Business Value), Low (Optimization / Convenience).

### 1.3 Intended Audience
- **Frontend Engineers:** Implementing UI pages, forms, tables, and TanStack Query state integrations.
- **Backend Engineers:** Supporting Fastify REST API routes (`/api/v1/admin/*`) and Prisma database schema.
- **QA Engineers:** Authoring manual and automated Postman/Playwright test suites.
- **Store Managers & Super Administrators:** Understanding administrative capabilities and permission boundaries.

### 1.4 Product Scope
The AuraZone V2 Admin Portal is the central operational backbone of the multi-vendor, multi-store e-commerce platform. It provides consolidated administration over multi-store catalogs, products with dynamic variants, stock threshold monitoring, order lifecycle orchestration, logistics tracking, visual storefront merchandising, analytics reporting, and system security controls.

---

## 2. Overall Description

### 2.1 Product Perspective & Monorepo Architecture
The Admin Website is a first-class workspace application within the AuraZone V2 Turborepo monorepo:

```mermaid
graph TD
    ClientAdmin["Admin Web App (Next.js 15, Port 3001)"]
    ClientCustomer["Customer Storefront (Next.js 15, Port 3000)"]
    SharedUI["@aurazone/ui (Shared UI Components)"]
    SharedValidators["@aurazone/validators (Zod Schemas)"]
    SharedUtils["@aurazone/utils (Formatting & Date Helpers)"]
    SharedAPIClient["@aurazone/api-client (HTTP Abstractions)"]
    BackendAPI["Backend REST API (Fastify 4, Port 4000)"]
    PostgreSQL[("PostgreSQL Database (Prisma ORM)")]
    Redis[("Redis (Sessions & Rate Limits)")]
    S3[("AWS S3 (Product & Media Assets)")]
    RazorpayGateway["Razorpay Payment Gateway API"]

    ClientAdmin --> SharedUI
    ClientAdmin --> SharedValidators
    ClientAdmin --> SharedUtils
    ClientAdmin --> BackendAPI

    ClientCustomer --> SharedUI
    ClientCustomer --> SharedValidators
    ClientCustomer --> BackendAPI

    BackendAPI --> PostgreSQL
    BackendAPI --> Redis
    BackendAPI --> S3
    BackendAPI --> RazorpayGateway
```

### 2.2 User Roles and Permissions Matrix

The AuraZone V2 platform enforces strict Role-Based Access Control (RBAC). Within the Admin portal, the following permissions apply:

| Functional Area | SUPER_ADMIN | STORE_MANAGER | CUSTOMER (Attempting Access) |
|---|:---:|:---:|:---:|
| **Admin Portal Access** | Full Access | Blocked / Restricted | 403 Forbidden Screen |
| **Stores Management** | Create, Read, Update, Delete, Sort | View Assigned Store Only | No Access |
| **Products & Variants** | Full CRUD Across All Stores | CRUD for Own Store | No Access |
| **Categories & Attributes** | Full CRUD | View & Associate Only | No Access |
| **Orders & Status Flow** | View All, Update Any Status | View Store Orders Only | No Access |
| **Shipments Tracking** | Create, Update Carrier & Tracking | Update Assigned Store | No Access |
| **Payment Ledger** | View All Transactions | View Store Payments | No Access |
| **Inventory & Restock** | View & Inline Edit All Variants | Edit Own Stock | No Access |
| **Coupons & Campaigns** | Full CRUD | View Applicable | No Access |
| **Storefront CMS Builder** | Full CRUD, Reorder, Duplicate | No Access | No Access |
| **Analytics & Reports** | Platform-Wide Metrics | Store-Specific Metrics | No Access |
| **Audit Logs & Sessions** | View All Admin Sessions/Logs | View Own Only | No Access |

> [!NOTE]
> The current client-side `AuthGuard` in `apps/admin/components/providers/AuthGuard.tsx` strictly validates `user.role === 'SUPER_ADMIN'`. Any user authenticating with `STORE_MANAGER` or `CUSTOMER` credentials is presented with a branded `403 Forbidden` modal with a direct sign-out option.

### 2.3 Operating Environment
- **Client Browsers:** Chromium (>= 115), Firefox (>= 115), Safari (>= 16), Edge (>= 115). Responsive on Desktop (1280px+), Tablet (768px - 1024px), and Mobile devices (375px+).
- **Runtime Stack:** Node.js v20+ / v22+, Next.js 15.2.4 (App Router), React 19, TypeScript 5.5.
- **Network Protocol:** HTTPS / HTTP/2 with credentialed cookies (`credentials: "include"`).

### 2.4 Design & Implementation Constraints
- **Styling Architecture:** Modern Tailwind CSS v4 with custom design tokens defined in `globals.css` (e.g., `--color-accent: #6F7F5F`, `--color-bg-surface`, `--color-border`).
- **Data Fetching:** TanStack React Query v5 for client queries, caching, automatic query invalidation, and background mutation handling.
- **Client State:** Zustand stores for session auth (`useAuthStore`) and responsive navigation states (`useUiStore`).
- **Form Management:** `react-hook-form` coupled with `@hookform/resolvers/zod` for type-safe validation matching server constraints.

---

## 3. System Architecture & Component Breakdown

### 3.1 Client Route Structure

```
apps/admin/app/
├── (auth)/
│   ├── layout.tsx                # Standalone centered authentication layout
│   └── login/
│       └── page.tsx              # Email/Password credential login form
├── (dashboard)/
│   ├── layout.tsx                # Dashboard shell (Sidebar + Header + AuthGuard)
│   ├── page.tsx                  # Executive Dashboard Overview
│   ├── analytics/
│   │   └── page.tsx              # Platform Analytics, Revenue charts, Top products
│   ├── coupons/
│   │   └── page.tsx              # Coupon code generator, CRUD, validity tracker
│   ├── customers/
│   │   └── page.tsx              # Registered customer CRM directory
│   ├── inventory/
│   │   └── page.tsx              # Stock ledger, low-stock alerts, inline edit
│   ├── notifications/
│   │   └── page.tsx              # Notification center with read/unread filtering
│   ├── orders/
│   │   ├── page.tsx              # Orders table with status filtering & search
│   │   └── [orderId]/
│   │       └── page.tsx          # Comprehensive order details, items & status update
│   ├── payments/
│   │   └── page.tsx              # Order payment verification & method ledger
│   ├── products/
│   │   ├── page.tsx              # Global product listing with store filter
│   │   ├── new/
│   │   │   └── page.tsx          # Multi-variant product creation workflow
│   │   └── [productId]/
│   │       └── page.tsx          # Product & variant editor
│   ├── settings/
│   │   └── page.tsx              # Profile, Security, Notification Prefs, Appearance
│   ├── shipments/
│   │   └── page.tsx              # Shipment tracker, carrier creation & status updater
│   ├── storefront/
│   │   ├── page.tsx              # Drag-and-drop Storefront Section list
│   │   ├── new/
│   │   │   └── page.tsx          # Template picker & section creator
│   │   └── [sectionId]/
│   │       └── page.tsx          # Visual section parameter configuration
│   └── stores/
│       ├── page.tsx              # Multi-store cards & modal manager
│       ├── new/
│       │   └── page.tsx          # New store configuration
│       └── [storeId]/
│           ├── page.tsx          # Store cockpit (Overview, Categories, Attributes, Products, Activity)
│           ├── attributes/
│           │   └── page.tsx      # Store attribute template registry
│           └── categories/
│               └── page.tsx      # Store category tree hierarchy
```

---

## 4. Functional Requirements

### 4.1 Authentication & Session Management

#### FR-AUTH-001: Admin Login
- **Description:** Allows Super Administrators to authenticate using email and password credentials.
- **Inputs:** `email` (Valid email string), `password` (Minimum 6 characters).
- **Processing:**
  1. Calls `POST /api/v1/auth/login` with `{ email, password }`.
  2. Server verifies bcrypt password hash and confirms `SUPER_ADMIN` role.
  3. Returns HTTP-only session cookie `admin_token` and payload containing user profile.
  4. Stores user object in Zustand `useAuthStore` and redirects to `/`.
- **Validation:** Displays inline toast error on invalid credentials or network failure.

#### FR-AUTH-002: Token Refresh & Deduplication
- **Description:** Automatically refreshes expired JWT tokens without disrupting user operations.
- **Processing:**
  - On any `401 Unauthorized` API response, `ApiClient` triggers `tryRefresh()` hitting `POST /api/v1/auth/refresh`.
  - Refresh promises are deduplicated across concurrent requests.
  - If refresh succeeds, the initial failed request is retried transparently.
  - If refresh fails, user is evicted and redirected to `/login`.

#### FR-AUTH-003: Access Guarding (AuthGuard)
- **Description:** Enforces authentication and authorization at the client layout level.
- **Processing:**
  - Upon layout mount, triggers `fetchUser()` (`GET /api/v1/auth/me`).
  - If unauthenticated, immediately routes to `/login`.
  - If authenticated with a role other than `SUPER_ADMIN`, renders a blocking `403 Forbidden` screen with a forced "Sign Out" button.

#### FR-AUTH-004: Logout
- **Description:** Terminates the current administrative session.
- **Processing:**
  - Calls `POST /api/v1/auth/logout`.
  - Clears `useAuthStore` state.
  - Redirects browser to `/login`.

---

### 4.2 Executive Dashboard (`/`)

#### FR-DASH-001: Key Performance Indicator (KPI) Cards
- **Endpoint:** `GET /api/v1/admin/dashboard`
- **Output Cards:**
  1. **Total Stores:** Number of configured stores with accent color preview.
  2. **Total Products:** Total count of active products across all catalogs.
  3. **Total Orders:** Aggregate platform order count.
  4. **Total Customers:** Total registered users with `CUSTOMER` role.
- **UI Behavior:** Renders shimmer skeleton loaders while data is fetching; displays animated hover transitions.

#### FR-DASH-002: Recent Orders Stream
- **Description:** Displays the 10 most recent orders placed on the platform.
- **Fields Displayed:** Order Number (monospace font), Customer Name / Email, Order Status badge, Total Amount in INR (`₹`), and clickable link to Order Detail view.

#### FR-DASH-003: Orders by Status Breakdown
- **Description:** Visual representation of orders categorized by operational status.
- **Statuses Supported:** `PENDING`, `RECEIVED`, `SHIPPED`, `DELIVERED`, `SUCCESS`, `CANCELLED`, `FAILED`.
- **UI Element:** Percentage-based progress bars reflecting volume distribution.

---

### 4.3 Order Management (`/orders` & `/orders/[orderId]`)

```mermaid
stateDiagram-v2
    [*] --> PENDING: Order Placed
    PENDING --> RECEIVED: Order Acknowledged
    PENDING --> CANCELLED: Cancelled by Admin/Customer
    RECEIVED --> SHIPPED: Dispatched with Courier
    RECEIVED --> CANCELLED: Cancelled
    SHIPPED --> DELIVERED: Handed to Customer
    SHIPPED --> CANCELLED: Return/Loss
    DELIVERED --> SUCCESS: Payment & Delivery Settled
    DELIVERED --> [*]
    SUCCESS --> [*]
    CANCELLED --> [*]
```

#### FR-ORD-001: Order Listing & Filtering
- **Endpoint:** `GET /api/v1/admin/orders?search={query}&status={status}&page={page}`
- **Search Capabilities:** Search by Order Number (e.g., `AZ-2024-XXXX`) or customer email.
- **Status Filter Pills:** `All`, `Pending`, `Received`, `Shipped`, `Delivered`, `Success`, `Cancelled`.
- **Columns:** Order #, Customer Contact, Items Count, Total Amount (INR), Status Badge, Placement Date, Quick Status Selector.

#### FR-ORD-002: Inline Status Progression
- **Description:** Allows administrators to advance an order's status directly from the table row.
- **Endpoint:** `PATCH /api/v1/admin/orders/:id/status`
- **Constraints:** Select dropdown is disabled once an order enters terminal states (`DELIVERED`, `SUCCESS`, `CANCELLED`).
- **Cache Invalidation:** Automatically invalidates React Query `["admin", "orders"]` cache on success.

#### FR-ORD-003: Order Detail Cockpit (`/orders/[orderId]`)
- **Endpoint:** `GET /api/v1/admin/orders/:orderId`
- **Sections Displayed:**
  1. **Order Header:** Order number, placement timestamp, customer name, status badge, status transition dropdown.
  2. **Order Items Table:** Thumbnail image, product name, variant details, unit price, quantity, line item subtotal.
  3. **Order Financial Summary:** Subtotal, discount amount, shipping charge, tax, total order amount.
  4. **Customer Information Card:** Full name, email address, phone number.
  5. **Shipping Address Card:** Recipient name, street address, city, state, postal code, phone.
  6. **Payment Information Card:** Payment method (`RAZORPAY`, `COD`), transaction reference, payment status badge.
  7. **Shipment Information Card:** Courier name, tracking number, shipment status, direct tracking URL link.

---

### 4.4 Shipment & Logistics Management (`/shipments`)

#### FR-SHP-001: Shipment Registry
- **Endpoint:** `GET /api/v1/admin/shipments?search={query}&status={status}`
- **Fields:** Tracking Number, Associated Order #, Courier Name, Status, Shipped Timestamp, Delivered Timestamp.
- **Status Filters:** `PENDING`, `SHIPPED`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `RETURNED`, `LOST`.

#### FR-SHP-002: Create Shipment Modal
- **Endpoint:** `POST /api/v1/admin/shipments`
- **Form Inputs:**
  - `orderId` (UUID of confirmed order)
  - `courierName` (e.g., "BlueDart", "Delhivery", "FedEx", "DTDC")
  - `trackingNumber` (Alphanumeric tracking code)
  - `trackingUrl` (Direct URL to courier tracking portal)
- **Validation:** All fields validated; prevents duplicate shipment creation for the same order.

#### FR-SHP-003: Update Shipment Status
- **Endpoint:** `PATCH /api/v1/admin/shipments/:id`
- **Actions:** Update status along the logistics pipeline; triggers timestamp updates (`shippedAt` when moving to `SHIPPED`, `deliveredAt` when moving to `DELIVERED`).

---

### 4.5 Payment Audit & Verification (`/payments`)

#### FR-PAY-001: Transaction Ledger
- **Endpoint:** `GET /api/v1/admin/orders?search={query}` (Filtered on payment entities)
- **Data Table:** Order Number, Payment Method (`RAZORPAY`, `COD`), Total Amount (`₹`), Payment Status (`SUCCESS`, `PENDING`, `FAILED`), Transaction Date.
- **Purpose:** Read-only reconciliation ledger for finance and auditing teams.

---

### 4.6 Inventory & Stock Control (`/inventory`)

#### FR-INV-001: Real-Time Stock Ledger
- **Endpoint:** `GET /api/v1/admin/inventory?search={query}&skip={skip}&take={take}`
- **KPI Metrics:**
  - **Total Items:** Count of all tracked variant SKUs.
  - **Low Stock Alerts:** Items where `quantity <= lowStockThreshold && quantity > 0`.
  - **Out of Stock:** Items where `quantity === 0`.
- **Search:** Instant SKU or product title search with debouncing.

#### FR-INV-002: Inline Stock Adjustment
- **Endpoint:** `PATCH /api/v1/admin/inventory/:variantId`
- **Interaction:**
  - Click "Edit" icon on any table row to activate inline number input.
  - Enter new integer quantity.
  - Click "Save" checkmark to commit mutation or "Cancel" to revert.
  - Optimistic or query invalidation updates stock badges instantly.

---

### 4.7 Customer Management & Directory (`/customers`)

#### FR-CUST-001: Customer Directory
- **Endpoint:** `GET /api/v1/admin/customers?search={query}&take=50`
- **Columns:**
  - Customer profile (Avatar thumbnail, Full name)
  - Contact Details (Email address, phone number)
  - Order Count (Badge showing lifetime orders placed)
  - Email Verification Status (`Verified` checkmark vs `Unverified`)
  - Status (`Active` vs `Suspended`)
  - Last Login Timestamp & Registration Date

---

### 4.8 Store & Vendor Management (`/stores` & `/stores/[storeId]`)

#### FR-STR-001: Store Registry & Grid
- **Endpoint:** `GET /api/v1/admin/stores`
- **Features:** Card and table views showing store logo, name, URL slug, accent color hex, active status toggle, total products, and total categories.
- **Actions:** Add Store, Edit Store, Toggle Active, Delete Store, Open Store Cockpit.

#### FR-STR-002: Store Modal Form
- **Fields:**
  - `name`: Store title (e.g., "Aura Fashion")
  - `slug`: Auto-generated from name (URL slug, editable)
  - `description`: Text summary of store domain
  - `accentColor`: Hex color picker with 8 quick-palette presets (`#6F7F5F`, `#3B82F6`, `#10B981`, etc.)
  - `sortOrder`: Integer for storefront display sequence
  - `isActive`: Boolean toggle

#### FR-STR-003: Store Cockpit (`/stores/[storeId]`)
A dedicated multi-tab view for complete management of an individual store:
1. **Overview Tab (`StoreOverview`):** Logo, banner upload, description, metadata, quick metrics.
2. **Categories Tab (`CategoriesTab`):** Nested category hierarchy specific to this store.
3. **Attributes Tab (`AttributesTab`):** Product attribute templates (e.g., Clothing sizes `S, M, L, XL`, Material, RAM).
4. **Products Tab (`ProductsTab`):** Products belonging exclusively to this store. Includes full `ProductForm` modal.
5. **Activity Log Tab (`ActivityLogTab`):** Audit trail of changes made to this store.

---

### 4.9 Product Catalog & Variant Management (`/products`)

#### FR-PRD-001: Global Product Catalog
- **Endpoint:** `GET /api/v1/admin/products?search={query}&storeId={storeId}&skip={skip}&take=20`
- **Filters:** Search keyword, store dropdown filter, pagination controls (20 per page).
- **Columns:** Product thumbnail, Name & slug, Associated Store, Category, Variant count, Price range, Status, Actions.

#### FR-PRD-002: Multi-Variant Product Creation (`/products/new` & `ProductForm`)
- **Inputs:**
  - Store selection & Category selection
  - Name, slug, description, active toggle
  - Base attributes (from store attribute templates)
  - Dynamic Variants:
    - Unique SKU
    - Selling Price (`price`) & MSRP (`compareAtPrice`)
    - Initial Stock Quantity & Low Stock Threshold
    - Variant-specific Attributes (e.g., `{ "Color": "Navy", "Size": "XL" }`)
    - Variant Image Uploader (via AWS S3 pre-signed upload or multipart endpoint)

---

### 4.10 Coupons & Promotion Engine (`/coupons`)

#### FR-CPN-001: Promotion Campaign Registry
- **Endpoint:** `GET /api/v1/admin/coupons?skip={skip}&take=20`
- **Fields:** Coupon Code (monospaced badge), Description, Discount Type (`PERCENTAGE` vs `FIXED`), Value, Usage Count vs Usage Limit, Validity Window (`startDate` to `endDate`), Active Status.

#### FR-CPN-002: Coupon Creation & Edit Modal
- **Form Controls:**
  - `code`: Uppercase coupon identifier (e.g., `SUMMER50`, `WELCOME10`)
  - `discountType`: Dropdown (`PERCENTAGE`, `FIXED`)
  - `discountValue`: Number (e.g., `20` for 20% or `500` for ₹500)
  - `maxDiscount`: Optional ceiling amount for percentage discounts (e.g., max ₹1,000)
  - `minOrderAmount`: Minimum order subtotal required to activate coupon
  - `usageLimit`: Total lifetime redemptions permitted
  - `startDate` & `endDate`: Date picker inputs
  - `isActive`: Boolean toggle

---

### 4.11 Storefront Visual CMS Builder (`/storefront`)

#### FR-CMS-001: Section Hierarchy & Ordering
- **Endpoint:** `GET /api/v1/admin/storefront?page={page}`
- **Page Filter:** `All Pages`, `Homepage` (`home`), `About` (`about`), `Contact` (`contact`), `Sale` (`sale`).
- **Ordering:** Visual display order managed through "Move Up" / "Move Down" controls and `PATCH /api/v1/admin/storefront/reorder`.

#### FR-CMS-002: Template Registry
The admin application includes a built-in registry of 9 configurable section templates (`SECTION_TEMPLATES`):

| Template Key | Display Label | Configurable Fields |
|---|---|---|
| `HERO_BANNER` | Hero Banner | `heading`, `subheading`, `imageUrl`, `ctaText`, `ctaLink`, `bgColor`, `textColor`, `overlayOpacity` |
| `PRODUCT_CAROUSEL` | Product Carousel | `heading`, `maxItems`, `storeId`, `categoryId`, `autoScroll`, `showPrice` |
| `CATEGORY_GRID` | Category Grid | `heading`, `columns`, `storeId`, `showDescription`, `bgColor` |
| `STORE_GRID` | Store Grid | `heading`, `columns`, `showDescription` |
| `PROMO_BANNER` | Promo Banner | `heading`, `subheading`, `imageUrl`, `ctaText`, `ctaLink`, `bgColor`, `variant` (`full`, `contained`, `split`) |
| `TEXT_BLOCK` | Text Block | `heading`, `body` (rich text/textarea), `alignment` (`left`, `center`, `right`), `bgColor`, `maxWidth` |
| `IMAGE_GALLERY` | Image Gallery | `heading`, `columns`, `images` (JSON array of `{ url, alt }`), `gap` |
| `COUNTDOWN_TIMER` | Countdown Timer | `heading`, `subheading`, `targetDate`, `ctaText`, `ctaLink`, `bgColor` |
| `CUSTOM_HTML` | Custom HTML | `html` (raw markup), `css` (scoped stylesheet), `containerClass` |

#### FR-CMS-003: Section Lifecycle Operations
- **Duplicate Section:** `POST /api/v1/admin/storefront/:id/duplicate` creates an exact clone positioned at `max(sortOrder) + 1`.
- **Toggle Active:** `PUT /api/v1/admin/storefront/:id` with `{ isActive: boolean }`.
- **Delete Section:** `DELETE /api/v1/admin/storefront/:id` with confirmation prompt.

---

### 4.12 Platform Analytics & Reporting (`/analytics`)

#### FR-ANL-001: Time-Window Filtering
- **Time Periods:** `7 Days`, `30 Days`, `90 Days`, `1 Year` (`GET /api/v1/admin/analytics?days={days}`).

#### FR-ANL-002: Executive Metrics
- **Total Revenue:** Formatted currency (`₹X,XXX,XXX`) with period comparison.
- **Total Orders:** Aggregate orders placed in window.
- **Average Order Value (AOV):** `Total Revenue / Total Orders`.
- **New Customers:** Net new customer registrations.

#### FR-ANL-003: Analytical Charts & Rankings
- **Daily Revenue Trend:** SVG/CSS bar chart displaying daily gross revenue vs order frequency.
- **Orders by Status Distribution:** Color-coded breakdown with proportional percentages.
- **Top Performing Products:** Top 5 revenue-generating products with order volume and store names.
- **Top Performing Stores:** Store ranking by gross revenue and fulfillment count.

---

### 4.13 Notifications Center (`/notifications`)

#### FR-NTF-001: Operational Alert Feed
- **Endpoint:** `GET /api/v1/admin/notifications?unreadOnly={boolean}&take=50`
- **Categorization:** Automatically resolves visual icons based on notification subject:
  - `Order`: Shopping bag icon
  - `Shipment`: Logistics package icon
  - `Stock / Inventory`: Alert triangle warning icon
  - `Revenue`: Trending line icon
  - `System / Security`: Settings gear icon
- **Read State:** Visual dot indicating unread status; relative time formatting (`3h ago`, `2d ago`).

#### FR-NTF-002: Read State Management
- `PATCH /api/v1/admin/notifications/:id/read` marks individual notification read.
- `PATCH /api/v1/admin/notifications/read-all` clears all pending unread indicators.

---

### 4.14 Admin Settings & Account Security (`/settings`)

The Settings module is partitioned into 4 functional tabs:

#### FR-SET-001: Profile Tab
- **Inputs:** `fullName`, `phone`, `avatar` (URL or file upload).
- **Processing:** `PUT /api/v1/admin/profile` updates database record and refreshes `useAuthStore`.

#### FR-SET-002: Security Tab
- **Change Password:** Requires `currentPassword`, `newPassword` (min 8 chars), and `confirmPassword`.
- **Active Sessions Audit:** Fetches active sessions (`GET /api/v1/admin/sessions`); lists device info, IP address, creation time, expiration date. Includes ability to revoke specific sessions.

#### FR-SET-003: Notification Preferences Tab
- **Toggles:** Email and in-app alert flags for `New Orders`, `Order Status Change`, `Low Stock Warnings`, `Promotions`, and `System Events`.
- **Persistence:** Saved via `PUT /api/v1/admin/notification-preferences`.

#### FR-SET-004: Appearance Tab
- **Theme Selection:** `Light Mode`, `Dark Mode`, or `System Default`.
- **Theme Customization:** Applies CSS variable overrides to the DOM root.

---

## 5. External Interface Requirements

### 5.1 User Interfaces
- **Layout Grid:** Fixed header (`56px`), collapsible sidebar (`240px` expanded, `64px` collapsed, mobile drawer overlay with backdrop blur).
- **Typography:** Inter for system body copy, system sans-serif for numbers and headers. Monospaced font for Order Numbers, SKUs, and Coupon Codes.
- **Color System:**
  - Accent Brand: `#6F7F5F` (Muted Sage Green)
  - Surface Background: `var(--color-bg-surface)`
  - Base Background: `var(--color-bg-base)`
  - Border Subdued: `var(--color-border)`
  - Danger / Error: `#EF4444`
  - Success / Delivered: `#10B981`
  - Warning / Pending: `#F59E0B`
  - Info / Shipped: `#3B82F6`

### 5.2 Software & Network Interfaces
- **Backend Fastify API:** Base URL configured via `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:4000/api/v1`).
- **Authentication Headers:** `credentials: "include"` ensures cookies (`admin_token`) travel automatically on all requests.
- **Image Storage Service:** AWS S3 (`aurazone-uploads.s3.ap-south-1.amazonaws.com`) via Next.js `remotePatterns` configuration in `next.config.ts`.
- **Payment Verification:** Razorpay API integration on the server; the admin interface surfaces `razorpayOrderId` and `razorpayPaymentId` for dispute resolution.

---

## 6. Non-Functional Requirements (NFR)

### 6.1 Performance & Latency
- **NFR-PERF-001:** Initial page load (First Contentful Paint) shall be under 1.2 seconds over broadband connections.
- **NFR-PERF-002:** Table filtering, tab changes, and search queries shall update within 150ms leveraging TanStack Query cache.
- **NFR-PERF-003:** Large data tables (Orders, Customers, Inventory) shall paginate results in chunks of 20 to 50 records to prevent DOM bloat.

### 6.2 Security & Protection
- **NFR-SEC-001:** All administrative routes must be guarded by both server-side Fastify JWT verification (`requireRole("SUPER_ADMIN")`) and client-side `AuthGuard`.
- **NFR-SEC-002:** Administrative tokens shall be stored in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies.
- **NFR-SEC-003:** Password changes shall require validation of the current existing password before accepting modifications.
- **NFR-SEC-004:** All user-supplied HTML within the Storefront CMS (`CUSTOM_HTML` template) must be sanitized before rendering to mitigate Cross-Site Scripting (XSS).

### 6.3 Reliability & Error Handling
- **NFR-REL-001:** All network exceptions must trigger non-blocking toast notifications with human-readable error messages.
- **NFR-REL-002:** Token expiration during an active administrative session shall automatically attempt silent refresh before forcing user re-authentication.

### 6.4 Maintainability & Extensibility
- **NFR-MNT-001:** Storefront templates must follow the modular `SectionTemplate` interface in `lib/sectionTemplates.ts` so developers can register new CMS sections with zero schema migration.
- **NFR-MNT-002:** Shared packages (`@aurazone/ui`, `@aurazone/validators`, `@aurazone/utils`) must maintain zero circular dependencies with `apps/admin`.

---

## 7. Data Dictionary & Key Schemas

```mermaid
erDiagram
    STORE ||--o{ PRODUCT : contains
    STORE ||--o{ CATEGORY : defines
    PRODUCT ||--|{ PRODUCT_VARIANT : has
    PRODUCT_VARIANT ||--o{ ORDER_ITEM : ordered_in
    ORDER ||--|{ ORDER_ITEM : comprises
    ORDER ||--|| SHIPMENT : fulfilled_by
    ORDER ||--|| PAYMENT : settled_by
    USER ||--o{ ORDER : places
    COUPON ||--o{ ORDER : discounts
    STOREFRONT_SECTION }|--|| PAGE : displayed_on

    STORE {
        string id PK
        string slug UK
        string name
        string accentColor
        boolean isActive
        int sortOrder
    }

    PRODUCT {
        string id PK
        string name
        string slug UK
        string storeId FK
        string categoryId FK
        boolean isActive
    }

    PRODUCT_VARIANT {
        string id PK
        string productId FK
        string sku UK
        decimal price
        decimal compareAtPrice
        int stock
        int lowStockThreshold
        json attributes
    }

    ORDER {
        string id PK
        string orderNumber UK
        string userId FK
        string status
        decimal totalAmount
        json shippingAddress
        datetime createdAt
    }

    SHIPMENT {
        string id PK
        string orderId FK
        string courierName
        string trackingNumber
        string status
        datetime shippedAt
        datetime deliveredAt
    }

    COUPON {
        string id PK
        string code UK
        string discountType
        decimal discountValue
        int usageLimit
        int usedCount
        datetime startDate
        datetime endDate
        boolean isActive
    }

    STOREFRONT_SECTION {
        string id PK
        string type
        string page
        string title
        json content
        int sortOrder
        boolean isActive
    }
```

---

## 8. Verification & Acceptance Criteria

| ID | Feature | Acceptance Criteria |
|---|---|---|
| **AC-01** | Admin Authentication | User with `SUPER_ADMIN` logs in and lands on `/`. User with `CUSTOMER` role is blocked by `AuthGuard` with a 403 Forbidden screen. |
| **AC-02** | Order Fulfillment | Changing status on `/orders` from `PENDING` to `RECEIVED` to `SHIPPED` updates database, reflects in Order Detail view, and adjusts dashboard stats. |
| **AC-03** | Shipment Tracking | Creating a shipment for an order sets carrier, generates tracking link, and transitions order tracking badge to `SHIPPED`. |
| **AC-04** | Inventory Alerting | Setting variant stock below `lowStockThreshold` increments the "Low Stock" counter on `/inventory` and triggers an inventory notification. |
| **AC-05** | CMS Merchandising | Adding a `HERO_BANNER` section on `/storefront` with custom background color and CTA link displays in the section list, allows drag reordering, and persists across reloads. |
| **AC-06** | Coupon Engine | Creating a coupon code with `usageLimit = 100` and `discountType = PERCENTAGE` displays in table with validity dates and active status. |
| **AC-07** | Analytics Window | Changing time period filter on `/analytics` from `7 Days` to `30 Days` recalculates Total Revenue, AOV, and redraws daily bar charts. |

---

*End of Specification — AuraZone V2 Admin Portal*

