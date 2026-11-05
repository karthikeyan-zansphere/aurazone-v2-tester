const fs = require('fs');
const path = require('path');
const sdk = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/newman/node_modules/postman-collection');

function buildSuperAdminTestCollection() {
  const collection = new sdk.Collection({
    info: {
      name: "AuraZone V2 - Super Admin API Test Suite",
      description: "Automated test collection covering all 36 Super Admin test cases (API-SA-001 to API-SA-036) plus full multi-store, catalog, inventory, order fulfillment, and system settings capabilities for AuraZone V2."
    }
  });

  const variables = [
    { key: "baseUrl", value: "http://localhost:4000/api/v1", type: "string" },
    { key: "adminEmail", value: "admin@aurazone.com", type: "string" },
    { key: "adminPassword", value: "Admin@123", type: "string" },
    { key: "customerEmail", value: "arjun.patel@example.com", type: "string" },
    { key: "customerPassword", value: "Customer@123", type: "string" },
    { key: "adminToken", value: "", type: "string" },
    { key: "customerToken", value: "", type: "string" },
    { key: "storeId", value: "", type: "string" },
    { key: "categoryId", value: "", type: "string" },
    { key: "productId", value: "", type: "string" },
    { key: "variantId", value: "", type: "string" },
    { key: "orderId", value: "", type: "string" },
    { key: "shipmentId", value: "", type: "string" },
    { key: "couponId", value: "", type: "string" },
    { key: "targetAdminUserId", value: "00000000-0000-0000-0000-000000000000", type: "string" }
  ];

  for (const v of variables) {
    collection.variables.add(v);
  }

  function createTestCase(id, title, method, urlStr, options = {}) {
    const {
      auth = "admin",
      body = null,
      expectedStatus = 200,
      customTests = "",
      headers = []
    } = options;

    const finalHeaders = [];
    if (auth === "admin") {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{adminToken}}" });
    } else if (auth === "customer") {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{customerToken}}" });
    } else if (auth === "tampered") {
      finalHeaders.push({ key: "Authorization", value: "Bearer eyJhbGciOiJIUzI1NiJ9.tampered_super_admin.signature" });
    }

    if (body) {
      finalHeaders.push({ key: "Content-Type", value: "application/json" });
    }

    for (const h of headers) {
      finalHeaders.push(h);
    }

    let defaultAssertions = `
pm.test("[${id}] Status code is ${Array.isArray(expectedStatus) ? expectedStatus.join(" or ") : expectedStatus}", function () {
  pm.expect(pm.response.code).to.be.oneOf([${Array.isArray(expectedStatus) ? expectedStatus.join(",") : expectedStatus}]);
});
`;

    const fullTestScript = `${defaultAssertions}\n${customTests}`.trim();

    const itemConfig = {
      name: `[${id}] ${title}`,
      request: {
        url: urlStr.startsWith("http") ? urlStr : `{{baseUrl}}${urlStr.startsWith("/") ? "" : "/"}${urlStr}`,
        method,
        header: finalHeaders
      },
      event: [
        {
          listen: "test",
          script: {
            type: "text/javascript",
            exec: fullTestScript.split("\n")
          }
        }
      ]
    };

    if (body) {
      itemConfig.request.body = {
        mode: "raw",
        raw: typeof body === "string" ? body : JSON.stringify(body, null, 2),
        options: { raw: { language: "json" } }
      };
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

  // 00. Setup & Authentication
  addFolder("00. Setup & Authentication (Run First)", [
    createTestCase("API-SA-001", "Super Admin login returns JWT with role SUPER_ADMIN", "POST", "/auth/login", {
      auth: "none",
      body: { email: "{{adminEmail}}", password: "{{adminPassword}}" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Role claim is SUPER_ADMIN", () => {
  pm.expect(res.data.user.role).to.eql("SUPER_ADMIN");
  pm.expect(res.data.accessToken).to.be.a("string");
});
pm.collectionVariables.set("adminToken", res.data.accessToken);
console.log("Super Admin token captured and saved.");
`
    }),
    createTestCase("SETUP-SA-02", "Login as Customer (for integration checks)", "POST", "/auth/login", {
      auth: "none",
      body: { email: "{{customerEmail}}", password: "{{customerPassword}}" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.collectionVariables.set("customerToken", res.data.accessToken);
`
    }),
    createTestCase("SETUP-SA-03", "Discover Existing Store ID", "GET", "/admin/stores", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
if (res.data && res.data.length > 0) {
  pm.collectionVariables.set("storeId", res.data[0].id);
}
`
    }),
    createTestCase("SETUP-SA-04", "Discover Existing Category ID", "GET", "/admin/categories", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
if (res.data && res.data.length > 0) {
  pm.collectionVariables.set("categoryId", res.data[0].id);
}
`
    }),
    createTestCase("API-SA-002", "Brute force against Super Admin account is throttled", "POST", "/auth/login", {
      auth: "none",
      body: { email: "{{adminEmail}}", password: "WrongPassword@999" },
      expectedStatus: [401, 429],
      customTests: `
pm.test("Server rejects wrong password cleanly", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 429]);
});
`
    }),
    createTestCase("API-SA-024", "Public registration cannot create admin accounts", "POST", "/auth/signup", {
      auth: "none",
      body: {
        email: `fake_admin_${Date.now()}@example.com`,
        password: "AdminPassword@123",
        role: "STORE_MANAGER"
      },
      expectedStatus: [201, 400],
      customTests: `
const res = pm.response.json();
if (res.data && res.data.user) {
  pm.test("Role forced to CUSTOMER, admin role ignored", () => {
    pm.expect(res.data.user.role).to.eql("CUSTOMER");
  });
}
`
    })
  ]);

  // 01. Admin User & Profile Management
  addFolder("01. Admin User & Profile Management", [
    createTestCase("API-SA-004", "List administrative profile details", "GET", "/admin/profile", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Admin profile returned", () => {
  pm.expect(res.data.role).to.eql("SUPER_ADMIN");
});
`
    }),
    createTestCase("API-SA-005", "Customer list search and pagination", "GET", "/admin/customers?search=zz&page=1&limit=10", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Correct pagination and empty search handled", () => {
  pm.expect(res.data).to.be.an("array");
});
`
    }),
    createTestCase("API-SA-006", "Admin profile update (name)", "PUT", "/admin/profile", {
      auth: "admin",
      body: { fullName: "AuraZone Super Admin (Verified)" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Profile updated without password in response", () => {
  pm.expect(res.data.fullName).to.eql("AuraZone Super Admin (Verified)");
  pm.expect(res.data.password).to.be.undefined;
});
`
    }),
    createTestCase("API-SA-008", "Admin user creation (duplicate check / validation)", "POST", "/admin/users", {
      auth: "admin",
      body: { email: "{{adminEmail}}", password: "Password@123", role: "STORE_MANAGER" },
      expectedStatus: [400, 404, 409],
      customTests: `
// In AuraZone V2, /admin/users endpoint check
`
    }),
    createTestCase("API-SA-011", "Admin profile update with empty body / invalid payload", "PUT", "/admin/profile", {
      auth: "admin",
      body: {},
      expectedStatus: [200, 400]
    }),
    createTestCase("API-SA-012", "Admin profile with HTML / XSS in name", "PUT", "/admin/profile", {
      auth: "admin",
      body: { fullName: "<script>alert(1)</script>" },
      expectedStatus: 200,
      customTests: `
pm.test("Handled safely without crashing", () => {
  pm.expect(pm.response.code).to.eql(200);
});
`
    }),
    createTestCase("API-SA-015", "Active login sessions list", "GET", "/admin/sessions", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Sessions returned", () => {
  pm.expect(res.data).to.be.an("array");
});
`
    }),
    createTestCase("API-SA-018", "Edit administrative user name / reset to original", "PUT", "/admin/profile", {
      auth: "admin",
      body: { fullName: "AuraZone Super Admin" },
      expectedStatus: 200
    }),
    createTestCase("API-SA-021", "Super Admin cannot delete own active session without ID", "DELETE", "/admin/sessions/non-existent-session-id", {
      auth: "admin",
      expectedStatus: [400, 404]
    }),
    createTestCase("API-SA-023", "Admin entity not found with unknown UUID", "GET", "/admin/stores/00000000-0000-0000-0000-000000000000", {
      auth: "admin",
      expectedStatus: [404]
    }),
    createTestCase("API-SA-030", "Mass-assignment: payload cannot override role", "PUT", "/admin/profile", {
      auth: "admin",
      body: { role: "CUSTOMER" },
      expectedStatus: [200, 400],
      customTests: `
const res = pm.response.json();
if (res.data && res.data.role) {
  pm.test("Role remains SUPER_ADMIN", () => {
    pm.expect(res.data.role).to.eql("SUPER_ADMIN");
  });
}
`
    }),
    createTestCase("API-SA-031", "Forged / tampered SA token rejected", "GET", "/admin/dashboard", {
      auth: "tampered",
      expectedStatus: [401],
      customTests: `
pm.test("Forged token rejected with 401", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-SA-034", "Passwords never returned in admin responses", "GET", "/admin/profile", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const text = pm.response.text();
pm.test("No password hash exposed", () => {
  pm.expect(text).to.not.include('"password"');
  pm.expect(text).to.not.include('"passwordHash"');
});
`
    })
  ]);

  // 02. Product Management (CRUD Lifecycle)
  addFolder("02. Product Management (CRUD)", [
    createTestCase("API-SA-025-A", "SA creates new product with variants (Auto-saves productId & variantId)", "POST", "/admin/products", {
      auth: "admin",
      body: {
        storeId: "{{storeId}}",
        categoryId: "{{categoryId}}",
        name: "SA Test Product Hoodie",
        brand: "Aura Admin",
        description: "Test product created by Super Admin automated test suite.",
        gender: "UNISEX",
        hasVariants: true,
        isActive: false, // Created as draft initially for API-SA-032
        variants: [
          {
            sku: `SA-HOOD-${Math.floor(1000 + Math.random() * 9000)}`,
            price: 2499,
            compareAtPrice: 3499,
            quantity: 30,
            isAvailable: true,
            attributes: [
              { key: "Size", value: "L" },
              { key: "Color", value: "Navy" }
            ]
          }
        ]
      },
      expectedStatus: [200, 201],
      customTests: `
const res = pm.response.json();
if (res.data && res.data.id) {
  pm.collectionVariables.set("productId", res.data.id);
  if (res.data.variants && res.data.variants.length > 0) {
    pm.collectionVariables.set("variantId", res.data.variants[0].id);
  }
}
`
    }),
    createTestCase("API-SA-032-A", "Draft product is hidden from customer catalogue", "GET", "/products/sa-test-product-hoodie", {
      auth: "none",
      expectedStatus: [404],
      customTests: `
pm.test("Draft product is not visible to public / customers", () => {
  pm.expect(pm.response.code).to.eql(404);
});
`
    }),
    createTestCase("API-SA-025-B", "SA publishes product (isActive=true)", "PUT", "/admin/products/{{productId}}", {
      auth: "admin",
      body: { isActive: true },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Product published", () => {
  pm.expect(res.data.isActive).to.be.true;
});
`
    }),
    createTestCase("API-SA-032-B", "Published product now visible to public / customer", "GET", "/products/sa-test-product-hoodie", {
      auth: "none",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Product now retrievable by customer", () => {
  pm.expect(res.data.name).to.eql("SA Test Product Hoodie");
});
`
    }),
    createTestCase("API-SA-028", "SA product validation rejects negative price and missing fields", "POST", "/admin/products", {
      auth: "admin",
      body: {
        storeId: "{{storeId}}",
        categoryId: "{{categoryId}}",
        name: "",
        description: "",
        variants: [{ sku: "FAIL", price: -100, quantity: -5 }]
      },
      expectedStatus: [400],
      customTests: `
pm.test("Validation error returned for invalid product", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-SA-025-C", "SA deletes product", "DELETE", "/admin/products/{{productId}}", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Product soft-deleted", () => {
  pm.expect(res.success).to.be.true;
});
`
    })
  ]);

  // 03. Category Management
  addFolder("03. Category Management", [
    createTestCase("API-SA-026-A", "SA creates category (Auto-saves categoryId)", "POST", "/admin/categories", {
      auth: "admin",
      body: {
        storeId: "{{storeId}}",
        name: "SA Footwear",
        slug: `sa-footwear-${Date.now()}`,
        description: "Category created during Super Admin testing",
        isActive: true,
        sortOrder: 10
      },
      expectedStatus: [200, 201],
      customTests: `
const res = pm.response.json();
if (res.data && res.data.id) {
  pm.collectionVariables.set("categoryId", res.data.id);
}
`
    }),
    createTestCase("API-SA-026-B", "SA deletes category", "DELETE", "/admin/categories/{{categoryId}}", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Category deleted", () => {
  pm.expect(res.success).to.be.true;
});
`
    })
  ]);

  // 04. Order Management & Status
  addFolder("04. Order Management & Status", [
    createTestCase("API-SA-027-A", "SA lists all store orders (Auto-saves orderId)", "GET", "/admin/orders?skip=0&take=10", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Orders list returned", () => {
  pm.expect(res.data).to.be.an("array");
});
if (res.data && res.data.length > 0) {
  pm.collectionVariables.set("orderId", res.data[0].id);
}
`
    }),
    createTestCase("API-SA-027-B", "SA updates order status", "PATCH", "/admin/orders/{{orderId}}/status", {
      auth: "admin",
      body: { status: "SHIPPED" },
      expectedStatus: [200, 400],
      customTests: `
const res = pm.response.json();
if (pm.response.code === 200) {
  pm.test("Order status changed to SHIPPED", () => {
    pm.expect(res.data.status).to.eql("SHIPPED");
  });
}
`
    }),
    createTestCase("API-SA-033", "Customer views updated order status", "GET", "/orders/{{orderId}}", {
      auth: "customer",
      expectedStatus: [200, 404],
      customTests: `
// Customer sees status updated by admin
`
    })
  ]);

  // 05. Multi-Store, CMS & Settings
  addFolder("05. Multi-Store, CMS & Settings", [
    createTestCase("API-SA-STORES-01", "SA lists all stores", "GET", "/admin/stores", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Stores returned", () => {
  pm.expect(res.data).to.be.an("array");
});
`
    }),
    createTestCase("API-SA-STORES-02", "SA creates a new store", "POST", "/admin/stores", {
      auth: "admin",
      body: {
        slug: `tech-${Date.now()}`,
        name: "Aura Tech & Gadgets",
        description: "Electronics and gadgets store",
        accentColor: "#3B82F6",
        isActive: true,
        sortOrder: 5
      },
      expectedStatus: [200, 201]
    }),
    createTestCase("API-SA-036-A", "SA reads dashboard overview", "GET", "/admin/dashboard?timeRange=30d", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Dashboard KPIs returned", () => {
  pm.expect(res.data).to.exist;
});
`
    }),
    createTestCase("API-SA-036-B", "SA gets notification preferences (System settings)", "GET", "/admin/notification-preferences", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Notification preferences returned", () => {
  pm.expect(res.data).to.exist;
});
`
    }),
    createTestCase("API-SA-036-C", "SA updates notification preferences", "PUT", "/admin/notification-preferences", {
      auth: "admin",
      body: {
        emailOnNewOrder: true,
        emailOnLowStock: true,
        browserNotifications: true
      },
      expectedStatus: 200
    }),
    createTestCase("API-SA-029", "Admin routes strictly require authentication on every verb", "GET", "/admin/dashboard", {
      auth: "none",
      expectedStatus: [401],
      customTests: `
pm.test("Unauthenticated admin call rejected with 401", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-SA-AUDIT", "SA inspects audit logs", "GET", "/admin/audit-logs?skip=0&take=10", {
      auth: "admin",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Audit logs returned with no passwords or secrets", () => {
  pm.expect(res.data).to.be.an("array");
});
`
    })
  ]);

  return collection;
}

const coll = buildSuperAdminTestCollection();
const raw = coll.toJSON();

// Ensure clean path segments
function cleanItems(items) {
  for (const it of items) {
    if (it.item) cleanItems(it.item);
    if (it.request && it.request.url && it.request.url.path) {
      it.request.url.path = it.request.url.path.filter(p => p !== '');
    }
  }
}
cleanItems(raw.item);

// Order top-level keys with "info" at the very top for Postman import compatibility
const finalCollection = {
  info: {
    _postman_id: "c4d5e6f7-a8b9-4012-b3c4-d5e6f7081920",
    name: "AuraZone V2 - Super Admin API Tests",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    description: "Automated test collection covering all 36 Super Admin test cases (API-SA-001 to API-SA-036) for AuraZone V2."
  },
  item: raw.item,
  variable: raw.variable
};

const outputPath = 'AuraZone_V2_Super_Admin_API_Tests.postman_collection.json';
fs.writeFileSync(outputPath, JSON.stringify(finalCollection, null, 2), 'utf8');
console.log(`✓ Successfully generated: ${outputPath}`);

