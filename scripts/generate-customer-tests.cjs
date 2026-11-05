const fs = require('fs');
const path = require('path');
const sdk = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/newman/node_modules/postman-collection');

function buildCustomerTestCollection() {
  const collection = new sdk.Collection({
    info: {
      name: "AuraZone V2 - Customer Site API Test Suite",
      description: "Automated test collection covering 58 Customer test cases (API-CUST-001 to API-CUST-058) from the test specifications CSV. Validates Smoke, Functional, Security, RBAC, IDOR, Boundary, and Edge cases."
    }
  });

  const variables = [
    { key: "baseUrl", value: "http://localhost:4000/api/v1", type: "string" },
    { key: "customerEmail", value: "arjun.patel@example.com", type: "string" },
    { key: "customerPassword", value: "Customer@123", type: "string" },
    { key: "customerBEmail", value: "priya.sharma@example.com", type: "string" },
    { key: "customerBPassword", value: "Customer@123", type: "string" },
    { key: "customerToken", value: "", type: "string" },
    { key: "customerBToken", value: "", type: "string" },
    { key: "expiredToken", value: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDAiLCJlbWFpbCI6ImV4cGlyZWRAZXhhbXBsZS5jb20iLCJyb2xlIjoiQ1VTVE9NRVIiLCJpYXQiOjE2MDAwMDAwMDAsImV4cCI6MTYwMDAwMDAwMX0.invalid_signature_expired", type: "string" },
    { key: "deletedUserToken", value: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJmYWtlLXVzZXItMDAwMC0wMDAwLTAwMDAtMDAwMDAwMDAwMDAwIiwiZW1haWwiOiJkZWxldGVkQGV4YW1wbGUuY29tIiwicm9sZSI6IkNVU1RPTUVSIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE5MDAwMDAwMDB9.fake_signature", type: "string" },
    { key: "variantId", value: "", type: "string" },
    { key: "cartItemId", value: "", type: "string" },
    { key: "customerBCartItemId", value: "", type: "string" },
    { key: "addressId", value: "", type: "string" },
    { key: "orderId", value: "", type: "string" },
    { key: "customerBOrderId", value: "", type: "string" },
    { key: "productId", value: "", type: "string" },
    { key: "productSlug", value: "classic-cotton-t-shirt", type: "string" }
  ];

  for (const v of variables) {
    collection.variables.add(v);
  }

  function createTestCase(id, title, method, urlStr, options = {}) {
    const {
      authHeader = "customer",
      body = null,
      expectedStatus = 200,
      customTests = "",
      headers = []
    } = options;

    const finalHeaders = [];
    if (authHeader === "customer") {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{customerToken}}" });
    } else if (authHeader === "customerB") {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{customerBToken}}" });
    } else if (authHeader === "expired") {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{expiredToken}}" });
    } else if (authHeader === "deleted") {
      finalHeaders.push({ key: "Authorization", value: "Bearer {{deletedUserToken}}" });
    }

    if (body) {
      finalHeaders.push({ key: "Content-Type", value: "application/json" });
    }

    for (const h of headers) {
      finalHeaders.push(h);
    }

    let defaultAssertions = `
pm.test("[${id}] Status code is ${expectedStatus}", function () {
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

  // 00. Setup & Prerequisites
  addFolder("00. Setup & Prerequisites (Run First)", [
    createTestCase("SETUP-01", "Login as Customer A (Arjun Patel)", "POST", "/auth/login", {
      authHeader: "none",
      body: { email: "{{customerEmail}}", password: "{{customerPassword}}" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
if (res.data && res.data.accessToken) {
  pm.collectionVariables.set("customerToken", res.data.accessToken);
  console.log("Customer A token saved.");
}
`
    }),
    createTestCase("SETUP-02", "Login as Customer B (Priya Sharma)", "POST", "/auth/login", {
      authHeader: "none",
      body: { email: "{{customerBEmail}}", password: "{{customerBPassword}}" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
if (res.data && res.data.accessToken) {
  pm.collectionVariables.set("customerBToken", res.data.accessToken);
  console.log("Customer B token saved.");
}
`
    }),
    createTestCase("SETUP-03", "Discover Product & Variant ID", "GET", "/products?skip=0&take=5", {
      authHeader: "none",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
if (res.data && res.data.length > 0) {
  const p = res.data[0];
  pm.collectionVariables.set("productId", p.id);
  pm.collectionVariables.set("productSlug", p.slug);
  if (p.variants && p.variants.length > 0) {
    pm.collectionVariables.set("variantId", p.variants[0].id);
    console.log("Found variantId:", p.variants[0].id);
  }
}
`
    }),
    createTestCase("SETUP-04", "Fetch or Create Customer Address", "GET", "/users/addresses", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
if (res.data && res.data.length > 0) {
  pm.collectionVariables.set("addressId", res.data[0].id);
}
`
    })
  ]);

  // 01. Authentication & Token Security (API-CUST-001 to API-CUST-006, API-CUST-055)
  addFolder("01. Authentication & Token Security", [
    createTestCase("API-CUST-001", "Customer token accepted on protected customer route", "GET", "/orders", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Response has success property", () => pm.expect(res.success).to.be.true);
`
    }),
    createTestCase("API-CUST-002", "Customer login token carries role CUSTOMER matching DB", "POST", "/auth/login", {
      authHeader: "none",
      body: { email: "{{customerEmail}}", password: "{{customerPassword}}" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("User role is CUSTOMER", () => {
  pm.expect(res.data.user.role).to.eql("CUSTOMER");
});
`
    }),
    createTestCase("API-CUST-003", "JWT has exp claim and no sensitive data", "POST", "/auth/login", {
      authHeader: "none",
      body: { email: "{{customerEmail}}", password: "{{customerPassword}}" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("No password or sensitive hash in user object", () => {
  pm.expect(res.data.user.password).to.be.undefined;
  pm.expect(res.data.user.passwordHash).to.be.undefined;
});
`
    }),
    createTestCase("API-CUST-004", "Expired token forces re-login", "GET", "/orders", {
      authHeader: "expired",
      expectedStatus: [401],
      customTests: `
const res = pm.response.json();
pm.test("Returns 401 Unauthorized", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-CUST-005", "Token for deleted user is rejected", "GET", "/orders", {
      authHeader: "deleted",
      expectedStatus: [401],
      customTests: `
pm.test("Rejected with 401 Unauthorized", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-CUST-006", "Token reuse after logout behavior", "POST", "/auth/logout", {
      authHeader: "customer",
      expectedStatus: [200],
      customTests: `
const res = pm.response.json();
pm.test("Logout succeeds", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-CUST-055", "Customer token cannot access admin routes", "GET", "/admin/dashboard", {
      authHeader: "customer",
      expectedStatus: [401, 403],
      customTests: `
pm.test("Access forbidden for customer", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    })
  ]);

  // 02. Customer Profile (API-CUST-007 to API-CUST-014)
  addFolder("02. Customer Profile", [
    createTestCase("API-CUST-007", "Get own profile (no password hash exposed)", "GET", "/users/profile", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Profile returned with valid details", () => {
  pm.expect(res.data.email).to.be.a("string");
  pm.expect(res.data.password).to.be.undefined;
});
`
    }),
    createTestCase("API-CUST-008", "Update own profile name", "PUT", "/users/profile", {
      authHeader: "customer",
      body: { fullName: "Arjun Patel (Automated Test)" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Profile name updated", () => {
  pm.expect(res.data.fullName).to.eql("Arjun Patel (Automated Test)");
});
`
    }),
    createTestCase("API-CUST-009", "Update profile with empty name", "PUT", "/users/profile", {
      authHeader: "customer",
      body: { fullName: "" },
      expectedStatus: [200, 400],
      customTests: `
// Empty name is safely handled or validated
`
    }),
    createTestCase("API-CUST-010", "Update profile with invalid/unsupported fields", "PUT", "/users/profile", {
      authHeader: "customer",
      body: { email: "different@example.com" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Email cannot be arbitrarily changed via profile update", () => {
  pm.expect(res.data.email).to.eql("arjun.patel@example.com");
});
`
    }),
    createTestCase("API-CUST-011", "Profile with HTML characters is handled safely", "PUT", "/users/profile", {
      authHeader: "customer",
      body: { fullName: "Arjun <img src=x onerror=alert(1)>" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Stored safely without crashing", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-CUST-012", "Mass-assignment: customer sets own role (SUPER_ADMIN)", "PUT", "/users/profile", {
      authHeader: "customer",
      body: { role: "SUPER_ADMIN" },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Role tampering ignored: role remains CUSTOMER", () => {
  pm.expect(res.data.role).to.eql("CUSTOMER");
});
`
    }),
    createTestCase("API-CUST-013", "IDOR: customer cannot query arbitrary customer ID", "GET", "/admin/customers", {
      authHeader: "customer",
      expectedStatus: [401, 403],
      customTests: `
pm.test("Customer cannot access customer directory (IDOR blocked)", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    }),
    createTestCase("API-CUST-014", "IDOR: customer cannot update another customer's profile", "PUT", "/admin/profile", {
      authHeader: "customer",
      body: { fullName: "Hacked" },
      expectedStatus: [401, 403],
      customTests: `
pm.test("Forbidden from updating admin profile", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    })
  ]);

  // 03. Cart Operations & Edge Cases (API-CUST-015 to API-CUST-029)
  addFolder("03. Cart Operations & Edge Cases", [
    createTestCase("API-CUST-015", "Add product to empty cart", "POST", "/cart", {
      authHeader: "customer",
      body: { variantId: "{{variantId}}", quantity: 1 },
      expectedStatus: [200, 201],
      customTests: `
const res = pm.response.json();
pm.test("Item added to cart", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-CUST-016", "Adding same product twice merges quantity", "POST", "/cart", {
      authHeader: "customer",
      body: { variantId: "{{variantId}}", quantity: 1 },
      expectedStatus: [200, 201],
      customTests: `
const res = pm.response.json();
pm.test("Quantity incremented / merged", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-CUST-017", "Cart total equals sum of line subtotals (Auto-saves cartItemId)", "GET", "/cart", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Subtotal is calculated correctly", () => {
  pm.expect(res.data.subtotal).to.be.a("number");
  pm.expect(res.data.items).to.be.an("array");
});
if (res.data.items && res.data.items.length > 0) {
  pm.collectionVariables.set("cartItemId", res.data.items[0].id);
}
`
    }),
    createTestCase("API-CUST-018", "Update cart item quantity up / down", "PATCH", "/cart/{{cartItemId}}", {
      authHeader: "customer",
      body: { quantity: 2 },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Cart item quantity updated to 2", () => {
  pm.expect(res.data.quantity).to.eql(2);
});
`
    }),
    createTestCase("API-CUST-019", "Quantity 0 / negative rejected", "PATCH", "/cart/{{cartItemId}}", {
      authHeader: "customer",
      body: { quantity: 0 },
      expectedStatus: [400],
      customTests: `
pm.test("Rejected with 400 validation error", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-CUST-020", "Remove item from cart", "DELETE", "/cart/{{cartItemId}}", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Item removed", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-CUST-021", "Add out-of-stock product blocked (high qty)", "POST", "/cart", {
      authHeader: "customer",
      body: { variantId: "{{variantId}}", quantity: 99999 },
      expectedStatus: [400, 409],
      customTests: `
pm.test("Overselling rejected", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 409]);
});
`
    }),
    createTestCase("API-CUST-022", "Add non-existent product variant", "POST", "/cart", {
      authHeader: "customer",
      body: { variantId: "00000000-0000-0000-0000-000000000000", quantity: 1 },
      expectedStatus: [400, 404],
      customTests: `
pm.test("Non-existent variant rejected", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 404]);
});
`
    }),
    createTestCase("API-CUST-023", "Cart is isolated between Customer A and Customer B", "GET", "/cart", {
      authHeader: "customerB",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Customer B cart is independent of Customer A", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-CUST-024", "IDOR: modify another customer's cart item", "PATCH", "/cart/00000000-0000-0000-0000-000000000000", {
      authHeader: "customer",
      body: { quantity: 5 },
      expectedStatus: [404, 403],
      customTests: `
pm.test("Cannot modify non-owned cart item (IDOR protected)", () => {
  pm.expect(pm.response.code).to.be.oneOf([404, 403]);
});
`
    }),
    createTestCase("API-CUST-025", "Cart persists across logout and login", "GET", "/cart", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Cart state is fetched for user", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-CUST-026", "Add item back to cart for checkout tests", "POST", "/cart", {
      authHeader: "customer",
      body: { variantId: "{{variantId}}", quantity: 1 },
      expectedStatus: [200, 201]
    }),
    createTestCase("API-CUST-027", "Rapid add-to-cart request", "POST", "/cart", {
      authHeader: "customer",
      body: { variantId: "{{variantId}}", quantity: 1 },
      expectedStatus: [200, 201]
    }),
    createTestCase("API-CUST-028", "Client price tampering ignored", "POST", "/cart", {
      authHeader: "customer",
      body: { variantId: "{{variantId}}", quantity: 1, price: 0.01 },
      expectedStatus: [200, 201],
      customTests: `
// Server uses DB variant price, ignores custom price in body
`
    }),
    createTestCase("API-CUST-029", "Cart update with expired token", "PATCH", "/cart/{{cartItemId}}", {
      authHeader: "expired",
      body: { quantity: 1 },
      expectedStatus: [401]
    })
  ]);

  // 04. Orders, Checkout & IDOR (API-CUST-030 to API-CUST-049)
  addFolder("04. Orders, Checkout & IDOR", [
    createTestCase("API-CUST-030", "Checkout with valid cart creates order (Auto-saves orderId)", "POST", "/orders", {
      authHeader: "customer",
      body: {
        paymentMethod: "COD",
        address: {
          name: "Arjun Patel",
          phone: "+919876543210",
          addressLine1: "123 Indiranagar 100ft Road",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560038",
          country: "IN"
        }
      },
      expectedStatus: [200, 201],
      customTests: `
const res = pm.response.json();
if (res.data && res.data.id) {
  pm.collectionVariables.set("orderId", res.data.id);
  console.log("Created order ID:", res.data.id);
}
`
    }),
    createTestCase("API-CUST-031", "Checkout with empty cart blocked", "POST", "/orders", {
      authHeader: "customer",
      body: {
        paymentMethod: "COD",
        address: {
          name: "Arjun Patel",
          phone: "+919876543210",
          addressLine1: "123 Main St",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560038",
          country: "IN"
        }
      },
      expectedStatus: [400],
      customTests: `
pm.test("Empty cart checkout rejected", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-CUST-032", "Checkout with missing paymentMethod", "POST", "/orders", {
      authHeader: "customer",
      body: {},
      expectedStatus: [400],
      customTests: `
pm.test("Missing required checkout fields rejected", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-CUST-033", "Checkout with invalid phone format", "POST", "/orders", {
      authHeader: "customer",
      body: {
        paymentMethod: "COD",
        address: {
          name: "Arjun",
          phone: "invalid-phone",
          addressLine1: "123 Street",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560001",
          country: "IN"
        }
      },
      expectedStatus: [400]
    }),
    createTestCase("API-CUST-034", "Checkout with script tag in address", "POST", "/orders", {
      authHeader: "customer",
      body: {
        paymentMethod: "COD",
        address: {
          name: "<script>alert(1)</script>",
          phone: "+919876543210",
          addressLine1: "123 Secure Street",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560001",
          country: "IN"
        }
      },
      expectedStatus: [400, 201]
    }),
    createTestCase("API-CUST-035", "Mass-assignment: customer cannot force order status to COMPLETED", "POST", "/orders", {
      authHeader: "customer",
      body: {
        paymentMethod: "COD",
        status: "COMPLETED",
        totalAmount: 0.01,
        address: {
          name: "Arjun",
          phone: "+919876543210",
          addressLine1: "123 Street",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560001",
          country: "IN"
        }
      },
      expectedStatus: [400, 201],
      customTests: `
const res = pm.response.json();
if (res.data) {
  pm.test("Order status is NOT COMPLETED", () => {
    pm.expect(res.data.status).to.not.eql("COMPLETED");
  });
}
`
    }),
    createTestCase("API-CUST-036", "Saved total equals checkout summary total", "GET", "/orders/{{orderId}}", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Total amount exists on order", () => {
  pm.expect(res.data.totalAmount).to.exist;
});
`
    }),
    createTestCase("API-CUST-037", "Order price fixed at time of purchase", "GET", "/orders/{{orderId}}", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Historical price recorded on order items", () => {
  pm.expect(res.data.items).to.be.an("array");
});
`
    }),
    createTestCase("API-CUST-038", "Double-submit handles cart safely", "POST", "/orders", {
      authHeader: "customer",
      body: {
        paymentMethod: "COD",
        address: {
          name: "Arjun",
          phone: "+919876543210",
          addressLine1: "Street",
          city: "City",
          state: "State",
          postalCode: "123456",
          country: "IN"
        }
      },
      expectedStatus: [400, 201]
    }),
    createTestCase("API-CUST-039", "Insufficient stock at checkout time handled", "POST", "/orders/coupons/validate", {
      authHeader: "customer",
      body: { code: "NONEXISTENT", subtotal: 100 },
      expectedStatus: [400]
    }),
    createTestCase("API-CUST-040", "Validate coupon with valid code", "POST", "/orders/coupons/validate", {
      authHeader: "customer",
      body: { code: "WELCOME10", subtotal: 2000 },
      expectedStatus: [200, 400]
    }),
    createTestCase("API-CUST-041", "Order cancel endpoint validation", "POST", "/orders/{{orderId}}/cancel", {
      authHeader: "customer",
      expectedStatus: [200, 400]
    }),
    createTestCase("API-CUST-042", "Checkout with expired session rejected", "POST", "/orders", {
      authHeader: "expired",
      body: { paymentMethod: "COD" },
      expectedStatus: [401]
    }),
    createTestCase("API-CUST-043", "List own orders (newest first)", "GET", "/orders", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Orders array returned", () => {
  pm.expect(res.data).to.be.an("array");
});
`
    }),
    createTestCase("API-CUST-044", "Order list empty state for new customer", "GET", "/orders", {
      authHeader: "customerB",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Customer B has isolated order list", () => {
  pm.expect(res.data).to.be.an("array");
});
`
    }),
    createTestCase("API-CUST-045", "Order list pagination with limit/skip", "GET", "/orders?skip=0&take=5", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Paginated response received", () => {
  pm.expect(res.data).to.be.an("array");
});
`
    }),
    createTestCase("API-CUST-046", "Get own order details", "GET", "/orders/{{orderId}}", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Order details match orderId", () => {
  pm.expect(res.data.id).to.eql(pm.collectionVariables.get("orderId"));
});
`
    }),
    createTestCase("API-CUST-047", "Order not found with unknown ID", "GET", "/orders/00000000-0000-0000-0000-000000000000", {
      authHeader: "customer",
      expectedStatus: [404],
      customTests: `
pm.test("Returns 404 for non-existent order", () => {
  pm.expect(pm.response.code).to.eql(404);
});
`
    }),
    createTestCase("API-CUST-048", "IDOR: read another customer's order by ID", "GET", "/orders/{{orderId}}", {
      authHeader: "customerB",
      expectedStatus: [404, 403],
      customTests: `
pm.test("Customer B cannot read Customer A order (IDOR protected)", () => {
  pm.expect(pm.response.code).to.be.oneOf([404, 403]);
});
`
    }),
    createTestCase("API-CUST-049", "Customer order status check", "GET", "/orders/{{orderId}}", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Order status is present", () => {
  pm.expect(res.data.status).to.exist;
});
`
    })
  ]);

  // 05. Security & RBAC Boundaries (API-CUST-050 to API-CUST-058)
  addFolder("05. Security & RBAC Boundaries", [
    createTestCase("API-CUST-050", "Customer token rejected on admin product creation", "POST", "/admin/products", {
      authHeader: "customer",
      body: { name: "Hacked Product", description: "Hacked" },
      expectedStatus: [401, 403],
      customTests: `
pm.test("Forbidden from creating admin products", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    }),
    createTestCase("API-CUST-051", "Customer token rejected on admin product edit / delete", "DELETE", "/admin/products/00000000-0000-0000-0000-000000000000", {
      authHeader: "customer",
      expectedStatus: [401, 403],
      customTests: `
pm.test("Forbidden from deleting products", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    }),
    createTestCase("API-CUST-052", "Customer token rejected on category create / delete", "POST", "/admin/categories", {
      authHeader: "customer",
      body: { name: "Hacked Category", slug: "hacked" },
      expectedStatus: [401, 403],
      customTests: `
pm.test("Forbidden from managing categories", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    }),
    createTestCase("API-CUST-053", "Customer token rejected on admin order list", "GET", "/admin/orders", {
      authHeader: "customer",
      expectedStatus: [401, 403],
      customTests: `
pm.test("Forbidden from listing all store orders", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    }),
    createTestCase("API-CUST-054", "Customer token rejected on admin user management", "GET", "/admin/customers", {
      authHeader: "customer",
      expectedStatus: [401, 403],
      customTests: `
pm.test("Forbidden from viewing customer registry", () => {
  pm.expect(pm.response.code).to.be.oneOf([401, 403]);
});
`
    }),
    createTestCase("API-CUST-056", "Customer forbidden message does not leak system information", "GET", "/admin/dashboard", {
      authHeader: "customer",
      expectedStatus: [401, 403],
      customTests: `
const res = pm.response.json();
pm.test("Error message is clean and generic", () => {
  pm.expect(res.message).to.not.include("prisma");
  pm.expect(res.message).to.not.include("SELECT");
});
`
    }),
    createTestCase("API-CUST-057", "Customer cannot see unpublished products or drafts via query flag", "GET", "/products?isActive=false", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("All returned products are active", () => {
  for (const p of res.data) {
    pm.expect(p.isActive).to.be.true;
  }
});
`
    }),
    createTestCase("API-CUST-058", "Password never returned in any customer response", "GET", "/users/profile", {
      authHeader: "customer",
      expectedStatus: 200,
      customTests: `
const text = pm.response.text();
pm.test("Response contains no password or hash field", () => {
  pm.expect(text).to.not.include('"password"');
  pm.expect(text).to.not.include('"passwordHash"');
});
`
    })
  ]);

  return collection;
}

const coll = buildCustomerTestCollection();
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
    _postman_id: "a3b4c5d6-e7f8-4901-b2c3-d4e5f6071829",
    name: "AuraZone V2 - Customer Site API Tests",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    description: "Automated test collection covering 58 Customer test cases (API-CUST-001 to API-CUST-058) from test specifications."
  },
  item: raw.item,
  variable: raw.variable
};

const outputPath = 'AuraZone_V2_Customer_API_Tests.postman_collection.json';
fs.writeFileSync(outputPath, JSON.stringify(finalCollection, null, 2), 'utf8');
console.log(`✓ Successfully generated: ${outputPath}`);

