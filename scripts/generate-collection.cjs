const fs = require('fs');
const path = require('path');
const sdk = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/newman/node_modules/postman-collection');

function buildCollection() {
  const collection = new sdk.Collection({
    info: {
      name: "AuraZone V2 API",
      description: "Complete API testing collection for AuraZone V2 e-commerce platform. Includes auto-saving tokens, dynamic variables, and tests for all 100 endpoints."
    }
  });

  const variables = [
    { key: "baseUrl", value: "http://localhost:4000/api/v1", type: "string" },
    { key: "adminToken", value: "", type: "string" },
    { key: "customerToken", value: "", type: "string" },
    { key: "guestSessionId", value: "", type: "string" },
    { key: "storeSlug", value: "fashion", type: "string" },
    { key: "storeId", value: "", type: "string" },
    { key: "categorySlug", value: "tshirts", type: "string" },
    { key: "categoryId", value: "", type: "string" },
    { key: "productSlug", value: "classic-cotton-t-shirt", type: "string" },
    { key: "productId", value: "", type: "string" },
    { key: "variantId", value: "", type: "string" },
    { key: "cartItemId", value: "", type: "string" },
    { key: "wishlistItemId", value: "", type: "string" },
    { key: "addressId", value: "", type: "string" },
    { key: "orderId", value: "", type: "string" },
    { key: "trackingToken", value: "", type: "string" },
    { key: "shipmentId", value: "", type: "string" },
    { key: "couponId", value: "", type: "string" },
    { key: "sectionId", value: "", type: "string" },
    { key: "templateId", value: "", type: "string" }
  ];

  for (const v of variables) {
    collection.variables.add(v);
  }

  function createItem(name, method, urlStr, options = {}) {
    const { headers = [], body = null, testScript = null, authType = 'none' } = options;

    const finalHeaders = [];
    if (authType === 'admin') {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{adminToken}}" });
    } else if (authType === 'customer') {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{customerToken}}" });
    } else if (authType === 'guest_or_customer') {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{customerToken}}" });
      finalHeaders.push({ key: "x-guest-session", value: "{{guestSessionId}}" });
    }

    if (body) {
      finalHeaders.push({ key: "Content-Type", value: "application/json" });
    }

    for (const h of headers) {
      finalHeaders.push(h);
    }

    const itemConfig = {
      name,
      request: {
        url: urlStr.startsWith('http') ? urlStr : `{{baseUrl}}${urlStr.startsWith('/') ? '' : '/'}${urlStr}`,
        method,
        header: finalHeaders
      }
    };

    if (body) {
      itemConfig.request.body = {
        mode: "raw",
        raw: typeof body === 'string' ? body : JSON.stringify(body, null, 2),
        options: { raw: { language: "json" } }
      };
    }

    if (testScript) {
      itemConfig.event = [
        {
          listen: "test",
          script: {
            type: "text/javascript",
            exec: testScript.split("\n")
          }
        }
      ];
    }

    return new sdk.Item(itemConfig);
  }

  function addFolder(folderName, items) {
    const folder = new sdk.ItemGroup({ name: folderName });
    for (const item of items) {
      folder.items.add(item);
    }
    collection.items.add(folder);
  }

  // 01. System & Health
  addFolder("01. System & Health", [
    createItem("Server Health Check", "GET", "http://localhost:4000/health"),
    createItem("Server Root Info", "GET", "http://localhost:4000/"),
    createItem("API v1 Ping", "GET", "/ping")
  ]);

  // 02. Authentication & Sessions
  addFolder("02. Authentication & Sessions", [
    createItem("Login as Super Admin (Auto-saves adminToken)", "POST", "/auth/login", {
      body: { email: "admin@aurazone.com", password: "Admin@123" },
      testScript: "const res = pm.response.json();\nif (res.data && res.data.accessToken) {\n  pm.collectionVariables.set('adminToken', res.data.accessToken);\n  console.log('Admin token saved');\n}"
    }),
    createItem("Login as Customer (Auto-saves customerToken)", "POST", "/auth/login", {
      body: { email: "arjun.patel@example.com", password: "Customer@123" },
      testScript: "const res = pm.response.json();\nif (res.data && res.data.accessToken) {\n  pm.collectionVariables.set('customerToken', res.data.accessToken);\n  console.log('Customer token saved');\n}"
    }),
    createItem("Create Guest Session (Auto-saves guestSessionId)", "POST", "/sessions", {
      testScript: "const res = pm.response.json();\nif (res.data && res.data.sessionId) {\n  pm.collectionVariables.set('guestSessionId', res.data.sessionId);\n  console.log('Guest session saved:', res.data.sessionId);\n}"
    }),
    createItem("Sign Up New User", "POST", "/auth/signup", {
      body: {
        email: `customer_${Date.now()}@example.com`,
        password: "Customer@123",
        fullName: "Test Customer"
      }
    }),
    createItem("Get Current User Profile (/me)", "GET", "/auth/me", { authType: "customer" }),
    createItem("Refresh Access Token", "POST", "/auth/refresh", {
      body: { refreshToken: "<REFRESH_TOKEN>" },
      testScript: "const res = pm.response.json();\nif (res.data && res.data.accessToken) {\n  pm.collectionVariables.set('customerToken', res.data.accessToken);\n}"
    }),
    createItem("Forgot Password Request", "POST", "/auth/forgot-password", {
      body: { email: "arjun.patel@example.com" }
    }),
    createItem("Reset Password with Token", "POST", "/auth/reset-password", {
      body: {
        token: "sample-reset-token-from-console-or-email",
        password: "NewCustomerPassword@123"
      }
    }),
    createItem("Logout", "POST", "/auth/logout", { authType: "customer" })
  ]);

  // 03. Stores (Public)
  addFolder("03. Stores (Public)", [
    createItem("List Stores (Auto-saves storeSlug & storeId)", "GET", "/stores?skip=0&take=10", {
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('storeId', res.data[0].id);\n  pm.collectionVariables.set('storeSlug', res.data[0].slug);\n}"
    }),
    createItem("Get Store by Slug", "GET", "/stores/{{storeSlug}}")
  ]);

  // 04. Categories (Public)
  addFolder("04. Categories (Public)", [
    createItem("List Categories (Filter by store)", "GET", "/categories?storeId={{storeId}}&rootOnly=true", {
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('categoryId', res.data[0].id);\n  pm.collectionVariables.set('categorySlug', res.data[0].slug);\n}"
    }),
    createItem("Get Category by Store & Slug", "GET", "/categories/{{storeSlug}}/{{categorySlug}}")
  ]);

  // 05. Products & Reviews (Public & Customer)
  addFolder("05. Products & Reviews", [
    createItem("List Products (Search & Filter - Auto-saves productId & variantId)", "GET", "/products?skip=0&take=20&sortBy=price_asc", {
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  const p = res.data[0];\n  pm.collectionVariables.set('productId', p.id);\n  pm.collectionVariables.set('productSlug', p.slug);\n  if (p.variants && p.variants.length > 0) {\n    pm.collectionVariables.set('variantId', p.variants[0].id);\n  }\n}"
    }),
    createItem("Get Product by Slug", "GET", "/products/{{productSlug}}"),
    createItem("Get Product Reviews", "GET", "/products/{{productSlug}}/reviews"),
    createItem("Add Product Review", "POST", "/products/{{productSlug}}/reviews", {
      authType: "customer",
      body: {
        rating: 5,
        body: "Fantastic quality! Fits perfectly and looks great."
      }
    })
  ]);

  // 06. Storefront CMS (Public)
  addFolder("06. Storefront CMS (Public)", [
    createItem("Get Storefront Sections (Home page)", "GET", "/storefront?page=home", {
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('sectionId', res.data[0].id);\n}"
    }),
    createItem("Get Single Storefront Section", "GET", "/storefront/{{sectionId}}")
  ]);

  // 07. Cart (Customer / Guest)
  addFolder("07. Cart (Customer or Guest)", [
    createItem("Get Active Cart (Auto-saves cartItemId)", "GET", "/cart", {
      authType: "guest_or_customer",
      testScript: "const res = pm.response.json();\nif (res.data && res.data.items && res.data.items.length > 0) {\n  pm.collectionVariables.set('cartItemId', res.data.items[0].id);\n}"
    }),
    createItem("Add Variant to Cart", "POST", "/cart", {
      authType: "guest_or_customer",
      body: {
        variantId: "{{variantId}}",
        quantity: 1
      }
    }),
    createItem("Update Cart Item Quantity", "PATCH", "/cart/{{cartItemId}}", {
      authType: "guest_or_customer",
      body: {
        quantity: 2
      }
    }),
    createItem("Remove Item from Cart", "DELETE", "/cart/{{cartItemId}}", {
      authType: "guest_or_customer"
    }),
    createItem("Clear Entire Cart", "DELETE", "/cart", {
      authType: "guest_or_customer"
    })
  ]);

  // 08. Wishlist (Customer)
  addFolder("08. Wishlist (Customer)", [
    createItem("Get User Wishlist (Auto-saves wishlistItemId)", "GET", "/wishlist", {
      authType: "customer",
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('wishlistItemId', res.data[0].id);\n}"
    }),
    createItem("Add Product to Wishlist", "POST", "/wishlist", {
      authType: "customer",
      body: {
        productId: "{{productId}}"
      }
    }),
    createItem("Move Wishlist Item to Cart", "POST", "/wishlist/{{wishlistItemId}}/move-to-cart", {
      authType: "customer"
    }),
    createItem("Remove Item from Wishlist", "DELETE", "/wishlist/{{wishlistItemId}}", {
      authType: "customer"
    })
  ]);

  // 09. User Profile & Addresses
  addFolder("09. User Profile & Addresses", [
    createItem("Get Profile", "GET", "/users/profile", { authType: "customer" }),
    createItem("Update Profile", "PUT", "/users/profile", {
      authType: "customer",
      body: {
        fullName: "Arjun Patel (Updated)",
        avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb"
      }
    }),
    createItem("List User Addresses (Auto-saves addressId)", "GET", "/users/addresses", {
      authType: "customer",
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('addressId', res.data[0].id);\n}"
    }),
    createItem("Create New Address", "POST", "/users/addresses", {
      authType: "customer",
      body: {
        name: "Home",
        phone: "+919876543210",
        addressLine1: "Flat 402, Lotus Residency",
        addressLine2: "100ft Road, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560038",
        country: "IN",
        isDefault: true
      },
      testScript: "const res = pm.response.json();\nif (res.data && res.data.id) {\n  pm.collectionVariables.set('addressId', res.data.id);\n}"
    }),
    createItem("Update Address", "PUT", "/users/addresses/{{addressId}}", {
      authType: "customer",
      body: {
        name: "Office / Work",
        phone: "+919876543210",
        addressLine1: "Tech Park, Building 3",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560103"
      }
    }),
    createItem("Delete Address", "DELETE", "/users/addresses/{{addressId}}", { authType: "customer" })
  ]);

  // 10. Orders & Checkout
  addFolder("10. Orders & Checkout", [
    createItem("Validate Coupon Code", "POST", "/orders/coupons/validate", {
      authType: "guest_or_customer",
      body: {
        code: "WELCOME10",
        subtotal: 1999
      }
    }),
    createItem("Create Order from Cart (Auto-saves orderId & trackingToken)", "POST", "/orders", {
      authType: "guest_or_customer",
      body: {
        addressId: "{{addressId}}",
        paymentMethod: "COD",
        couponCode: "WELCOME10"
      },
      testScript: "const res = pm.response.json();\nif (res.data && res.data.id) {\n  pm.collectionVariables.set('orderId', res.data.id);\n  pm.collectionVariables.set('trackingToken', res.data.trackingToken);\n}"
    }),
    createItem("List User Orders", "GET", "/orders?skip=0&take=10", { authType: "customer" }),
    createItem("Get Order by ID", "GET", "/orders/{{orderId}}", { authType: "customer" }),
    createItem("Cancel Order", "POST", "/orders/{{orderId}}/cancel", { authType: "customer" }),
    createItem("Fail Order Payment", "POST", "/orders/{{orderId}}/fail-payment", { authType: "guest_or_customer" }),
    createItem("Track Order by Lookup (Email & Order Number)", "GET", "/orders/track/lookup?orderNumber=ORD-SAMPLE&email=arjun.patel@example.com"),
    createItem("Track Order by Tracking Token", "GET", "/orders/track/{{trackingToken}}")
  ]);

  // 11. Payments (Razorpay)
  addFolder("11. Payments (Razorpay)", [
    createItem("Create Razorpay Order", "POST", "/payments/create", {
      authType: "guest_or_customer",
      body: { orderId: "{{orderId}}" }
    }),
    createItem("Verify Payment Signature", "POST", "/payments/verify", {
      authType: "guest_or_customer",
      body: {
        razorpayOrderId: "order_sample_123456",
        razorpayPaymentId: "pay_sample_123456",
        razorpaySignature: "dummy_signature_hash"
      }
    })
  ]);

  // 12. Admin - Dashboard & Analytics
  addFolder("12. Admin - Dashboard & Analytics", [
    createItem("Get Admin Dashboard Stats", "GET", "/admin/dashboard?timeRange=30d", { authType: "admin" }),
    createItem("Get Analytics Overview", "GET", "/admin/analytics?timeRange=30d", { authType: "admin" }),
    createItem("List All Customers", "GET", "/admin/customers?search=", { authType: "admin" }),
    createItem("List Audit Logs", "GET", "/admin/audit-logs?skip=0&take=20", { authType: "admin" })
  ]);

  // 13. Admin - Stores Management
  addFolder("13. Admin - Stores Management", [
    createItem("Admin: List Stores", "GET", "/admin/stores", { authType: "admin" }),
    createItem("Admin: Get Store by ID", "GET", "/admin/stores/{{storeId}}", { authType: "admin" }),
    createItem("Admin: Create New Store", "POST", "/admin/stores", {
      authType: "admin",
      body: {
        slug: "perfumes",
        name: "Aura Fragrances",
        description: "Exclusive perfumes and artisanal aromas.",
        accentColor: "#9333EA",
        isActive: true,
        sortOrder: 6
      }
    }),
    createItem("Admin: Update Store", "PUT", "/admin/stores/{{storeId}}", {
      authType: "admin",
      body: {
        description: "Updated description for store.",
        accentColor: "#2563EB"
      }
    }),
    createItem("Admin: Delete Store (Soft Delete)", "DELETE", "/admin/stores/{{storeId}}", { authType: "admin" }),
    createItem("Admin: Restore Store", "POST", "/admin/stores/{{storeId}}/restore", { authType: "admin" })
  ]);

  // 14. Admin - Categories Management
  addFolder("14. Admin - Categories Management", [
    createItem("Admin: List Categories", "GET", "/admin/categories?storeId={{storeId}}", { authType: "admin" }),
    createItem("Admin: Get Category by ID", "GET", "/admin/categories/{{categoryId}}", { authType: "admin" }),
    createItem("Admin: Create Category", "POST", "/admin/categories", {
      authType: "admin",
      body: {
        storeId: "{{storeId}}",
        slug: "premium-hoodies",
        name: "Premium Hoodies",
        description: "Warm and stylish fleece hoodies",
        isActive: true,
        sortOrder: 1
      }
    }),
    createItem("Admin: Update Category", "PUT", "/admin/categories/{{categoryId}}", {
      authType: "admin",
      body: { name: "Luxury Hoodies & Sweatshirts" }
    }),
    createItem("Admin: Delete Category", "DELETE", "/admin/categories/{{categoryId}}", { authType: "admin" })
  ]);

  // 15. Admin - Products Management
  addFolder("15. Admin - Products Management", [
    createItem("Admin: List All Products", "GET", "/admin/products?skip=0&take=20", { authType: "admin" }),
    createItem("Admin: Get Product by ID", "GET", "/admin/products/{{productId}}", { authType: "admin" }),
    createItem("Admin: Create Product with Variant", "POST", "/admin/products", {
      authType: "admin",
      body: {
        storeId: "{{storeId}}",
        categoryId: "{{categoryId}}",
        name: "Aura Premium Cotton Tee",
        brand: "Aura Essentials",
        description: "100% organic combed cotton t-shirt with ribbed neck.",
        gender: "UNISEX",
        hasVariants: true,
        isActive: true,
        variants: [
          {
            sku: "TEE-BLK-M",
            price: 899,
            compareAtPrice: 1299,
            quantity: 50,
            isAvailable: true,
            attributes: [
              { key: "Size", value: "M" },
              { key: "Color", value: "Black" }
            ]
          }
        ]
      }
    }),
    createItem("Admin: Update Product", "PUT", "/admin/products/{{productId}}", {
      authType: "admin",
      body: {
        isFeatured: true,
        tags: ["bestseller", "trending", "summer"]
      }
    }),
    createItem("Admin: Delete Product", "DELETE", "/admin/products/{{productId}}", { authType: "admin" }),
    createItem("Admin: Add Image to Product Variant", "POST", "/admin/products/{{productId}}/variants/{{variantId}}/images", {
      authType: "admin",
      body: {
        url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600",
        alt: "Black Cotton T-Shirt front view",
        position: 0
      }
    }),
    createItem("Admin: Delete Product Image", "DELETE", "/admin/products/{{productId}}/images/sample_image_id", { authType: "admin" })
  ]);

  // 16. Admin - Inventory & Stock
  addFolder("16. Admin - Inventory & Stock", [
    createItem("Admin: List Inventory Status", "GET", "/admin/inventory?lowStockOnly=false", { authType: "admin" }),
    createItem("Admin: Adjust Stock Level", "PATCH", "/admin/inventory/{{variantId}}", {
      authType: "admin",
      body: {
        quantity: 75,
        lowStockThreshold: 15
      }
    })
  ]);

  // 17. Admin - Orders & Shipments
  addFolder("17. Admin - Orders & Shipments", [
    createItem("Admin: List All Orders", "GET", "/admin/orders?skip=0&take=20", { authType: "admin" }),
    createItem("Admin: Get Order Details", "GET", "/admin/orders/{{orderId}}", { authType: "admin" }),
    createItem("Admin: Update Order Status", "PATCH", "/admin/orders/{{orderId}}/status", {
      authType: "admin",
      body: { status: "SHIPPED" }
    }),
    createItem("Admin: List Shipments (Auto-saves shipmentId)", "GET", "/admin/shipments", {
      authType: "admin",
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('shipmentId', res.data[0].id);\n}"
    }),
    createItem("Admin: Create Shipment for Order", "POST", "/admin/shipments", {
      authType: "admin",
      body: {
        orderId: "{{orderId}}",
        courierName: "BlueDart Express",
        trackingNumber: "BD-987654321IN",
        trackingUrl: "https://track.example.com/BD-987654321IN"
      }
    }),
    createItem("Admin: Update Shipment Status", "PATCH", "/admin/shipments/{{shipmentId}}", {
      authType: "admin",
      body: { status: "DELIVERED" }
    })
  ]);

  // 18. Admin - Coupons
  addFolder("18. Admin - Coupons", [
    createItem("Admin: List Coupons (Auto-saves couponId)", "GET", "/admin/coupons", {
      authType: "admin",
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('couponId', res.data[0].id);\n}"
    }),
    createItem("Admin: Create Coupon", "POST", "/admin/coupons", {
      authType: "admin",
      body: {
        code: `MEGA${Math.floor(100 + Math.random() * 900)}`,
        description: "20% off site-wide discount",
        discountType: "PERCENTAGE",
        discountValue: 20,
        minOrderValue: 999,
        maxDiscount: 400,
        usageLimit: 200,
        isActive: true
      }
    }),
    createItem("Admin: Update Coupon", "PUT", "/admin/coupons/{{couponId}}", {
      authType: "admin",
      body: { isActive: false }
    }),
    createItem("Admin: Delete Coupon", "DELETE", "/admin/coupons/{{couponId}}", { authType: "admin" })
  ]);

  // 19. Admin - Storefront CMS
  addFolder("19. Admin - Storefront CMS", [
    createItem("Admin: List Storefront Sections", "GET", "/admin/storefront", { authType: "admin" }),
    createItem("Admin: Create Storefront Section", "POST", "/admin/storefront", {
      authType: "admin",
      body: {
        page: "home",
        type: "HERO_BANNER",
        title: "New Festive Arrivals",
        subtitle: "Explore our latest curated catalogue.",
        content: {
          ctaText: "Shop Collection",
          ctaLink: "/stores/fashion",
          imageUrl: "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04"
        },
        sortOrder: 1,
        isActive: true
      }
    }),
    createItem("Admin: Update Section", "PUT", "/admin/storefront/{{sectionId}}", {
      authType: "admin",
      body: { title: "Winter Season Special" }
    }),
    createItem("Admin: Reorder Sections", "PATCH", "/admin/storefront/reorder", {
      authType: "admin",
      body: {
        order: [{ id: "{{sectionId}}", sortOrder: 0 }]
      }
    }),
    createItem("Admin: Duplicate Section", "POST", "/admin/storefront/{{sectionId}}/duplicate", { authType: "admin" }),
    createItem("Admin: Delete Section", "DELETE", "/admin/storefront/{{sectionId}}", { authType: "admin" })
  ]);

  // 20. Admin - Attribute Templates
  addFolder("20. Admin - Attribute Templates", [
    createItem("Admin: List Templates (Auto-saves templateId)", "GET", "/admin/attribute-templates", {
      authType: "admin",
      testScript: "const res = pm.response.json();\nif (res.data && res.data.length > 0) {\n  pm.collectionVariables.set('templateId', res.data[0].id);\n}"
    }),
    createItem("Admin: Get Template by ID", "GET", "/admin/attribute-templates/{{templateId}}", { authType: "admin" }),
    createItem("Admin: Create Attribute Template", "POST", "/admin/attribute-templates", {
      authType: "admin",
      body: {
        name: "Shoe Size (UK)",
        key: "shoe_size_uk",
        fieldType: "SELECT",
        options: ["6", "7", "8", "9", "10", "11"],
        isRequired: true,
        isVariant: true,
        isFilterable: true
      }
    }),
    createItem("Admin: Update Template", "PUT", "/admin/attribute-templates/{{templateId}}", {
      authType: "admin",
      body: { name: "Shoe Size (UK / India)" }
    }),
    createItem("Admin: Delete Template", "DELETE", "/admin/attribute-templates/{{templateId}}", { authType: "admin" })
  ]);

  // 21. Admin - Profile & Security
  addFolder("21. Admin - Profile & Security", [
    createItem("Admin: Get Profile", "GET", "/admin/profile", { authType: "admin" }),
    createItem("Admin: Update Profile", "PUT", "/admin/profile", {
      authType: "admin",
      body: { fullName: "AuraZone Super Admin" }
    }),
    createItem("Admin: Update Password", "PUT", "/admin/profile/password", {
      authType: "admin",
      body: {
        currentPassword: "Admin@123",
        newPassword: "AdminNewPassword@123"
      }
    }),
    createItem("Admin: Get Notification Preferences", "GET", "/admin/notification-preferences", { authType: "admin" }),
    createItem("Admin: Update Notification Preferences", "PUT", "/admin/notification-preferences", {
      authType: "admin",
      body: {
        emailOnNewOrder: true,
        emailOnLowStock: true,
        browserNotifications: true
      }
    }),
    createItem("Admin: List Active Login Sessions", "GET", "/admin/sessions", { authType: "admin" }),
    createItem("Admin: Revoke Session", "DELETE", "/admin/sessions/sample_session_id", { authType: "admin" })
  ]);

  // 22. Media Upload (S3)
  addFolder("22. S3 Media Upload", [
    createItem("Get S3 Presigned Upload URL", "POST", "/upload/presigned-url", {
      authType: "admin",
      body: {
        fileName: "product-hero.png",
        contentType: "image/png",
        size: 1048576
      }
    })
  ]);

  return collection;
}

const collection = buildCollection();
const jsonContent = JSON.stringify(collection.toJSON(), null, 2);
fs.writeFileSync('aurazone-v2.postman_collection.json', jsonContent, 'utf8');
console.log('✓ Successfully generated standard Postman collection using official SDK.');

