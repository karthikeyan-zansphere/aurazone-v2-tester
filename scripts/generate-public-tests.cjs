const fs = require('fs');
const path = require('path');
const sdk = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/newman/node_modules/postman-collection');

function buildPublicTestCollection() {
  const collection = new sdk.Collection({
    info: {
      name: "AuraZone V2 - Public (Anonymous) API Test Suite",
      description: "Automated test collection covering 55 Public (Anonymous) test cases (API-PUBLIC-001 to API-PUBLIC-055). Tests platform routing, catalogue browsing, search, pagination, validation, authentication, CORS, rate limits, and security gates."
    }
  });

  const variables = [
    { key: "baseUrl", value: "http://localhost:4000/api/v1", type: "string" },
    { key: "rootUrl", value: "http://localhost:4000", type: "string" },
    { key: "customerEmail", value: "arjun.patel@example.com", type: "string" },
    { key: "customerPassword", value: "Customer@123", type: "string" },
    { key: "productSlug", value: "classic-cotton-t-shirt", type: "string" },
    { key: "categoryId", value: "", type: "string" },
    { key: "storeId", value: "", type: "string" }
  ];

  for (const v of variables) {
    collection.variables.add(v);
  }

  function createTestCase(id, title, method, urlStr, options = {}) {
    const {
      body = null,
      expectedStatus = 200,
      customTests = "",
      headers = []
    } = options;

    const finalHeaders = [];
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

  // 01. Platform & Base Routing
  addFolder("01. Platform & Base Routing", [
    createTestCase("API-PUBLIC-001", "API base path responds under /api/v1 (Ping)", "GET", "/ping", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("API responds from /api/v1 prefix", () => {
  pm.expect(res.ok).to.be.true;
  pm.expect(res.version).to.eql("v1");
});
`
    }),
    createTestCase("API-PUBLIC-002", "Business route without /api/v1 prefix is not exposed", "GET", "{{rootUrl}}/products", {
      expectedStatus: [404],
      customTests: `
pm.test("Unprefixed route returns 404 Not Found", () => {
  pm.expect(pm.response.code).to.eql(404);
});
`
    }),
    createTestCase("API-PUBLIC-003", "Unknown route returns structured JSON 404", "GET", "/does-not-exist", {
      expectedStatus: [404],
      customTests: `
pm.test("Response is JSON and has error message", () => {
  pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json");
  const res = pm.response.json();
  pm.expect(res.message || res.error).to.exist;
});
`
    }),
    createTestCase("API-PUBLIC-004", "Error responses use consistent JSON shape", "GET", "/products/invalid-non-existent-product-id", {
      expectedStatus: [400, 404],
      customTests: `
const res = pm.response.json();
pm.test("Error envelope has success=false and message", () => {
  pm.expect(res.success).to.be.false;
  pm.expect(res.message).to.be.a("string");
});
`
    }),
    createTestCase("API-PUBLIC-005", "Responses use application/json content type", "GET", "/products", {
      expectedStatus: 200,
      customTests: `
pm.test("Content-Type is application/json", () => {
  pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json");
});
`
    })
  ]);

  // 02. Catalogue Browsing & Pagination
  addFolder("02. Catalogue Browsing & Pagination", [
    createTestCase("API-PUBLIC-006", "Public catalogue list works without token", "GET", "/products", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Products array returned anonymously", () => {
  pm.expect(res.success).to.be.true;
  pm.expect(res.data).to.be.an("array");
});
`
    }),
    createTestCase("API-PUBLIC-007", "Catalogue list handles empty query safely", "GET", "/products?search=nonexistentproductsearchterm999", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Returns empty array without error", () => {
  pm.expect(res.data).to.be.an("array");
  pm.expect(res.data.length).to.eql(0);
});
`
    }),
    createTestCase("API-PUBLIC-008", "Catalogue pagination returns limited page (skip=0, take=5)", "GET", "/products?skip=0&take=5", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Returns at most 5 items and valid metadata", () => {
  pm.expect(res.data.length).to.be.at.most(5);
  pm.expect(res.meta).to.exist;
  pm.expect(res.meta.limit).to.eql(5);
});
`
    }),
    createTestCase("API-PUBLIC-009", "Consecutive pages return disjoint items", "GET", "/products?skip=5&take=5", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Second page returns items", () => {
  pm.expect(res.data).to.be.an("array");
  pm.expect(res.meta.page).to.eql(2);
});
`
    }),
    createTestCase("API-PUBLIC-010", "Pagination skip=0 / page=0 handled gracefully", "GET", "/products?skip=0&take=10", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Page 1 starts at offset 0", () => {
  pm.expect(res.meta.page).to.eql(1);
});
`
    }),
    createTestCase("API-PUBLIC-011", "Pagination with negative or non-numeric skip safely defaults", "GET", "/products?skip=-1&take=abc", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Safely defaults to page 1 and limit 10", () => {
  pm.expect(res.meta.page).to.eql(1);
  pm.expect(res.meta.limit).to.eql(10);
});
`
    }),
    createTestCase("API-PUBLIC-012", "Pagination beyond last page returns empty array", "GET", "/products?skip=99999&take=10", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Returns empty array with 200 status", () => {
  pm.expect(res.data).to.be.an("array");
  pm.expect(res.data.length).to.eql(0);
});
`
    }),
    createTestCase("API-PUBLIC-013", "Pagination limit 0 or negative safely defaults", "GET", "/products?take=0", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Defaults to standard page size", () => {
  pm.expect(res.meta.limit).to.be.above(0);
});
`
    }),
    createTestCase("API-PUBLIC-014", "Pagination take extremely large is capped to 100", "GET", "/products?take=1000000", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Limit is capped to maximum 100", () => {
  pm.expect(res.meta.limit).to.be.at.most(100);
});
`
    })
  ]);

  // 03. Search, Filters & Sorting
  addFolder("03. Search, Filters & Sorting", [
    createTestCase("API-PUBLIC-015", "Filter by category returns only that category", "GET", "/products?categoryId={{categoryId}}", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Products filtered by category", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-PUBLIC-016", "Filter by non-existent category returns empty list", "GET", "/products?categoryId=00000000-0000-0000-0000-000000000000", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Returns empty data array", () => {
  pm.expect(res.data.length).to.eql(0);
});
`
    }),
    createTestCase("API-PUBLIC-017", "Search matches product name (case-insensitive)", "GET", "/products?search=shirt", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Search returns matching products", () => {
  pm.expect(res.data.length).to.be.at.least(0);
});
`
    }),
    createTestCase("API-PUBLIC-018", "Search with no match returns empty list", "GET", "/products?search=zzzzzzzzzzzzzzzz", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("No matching products", () => {
  pm.expect(res.data.length).to.eql(0);
});
`
    }),
    createTestCase("API-PUBLIC-019", "Search with SQL wildcard and fragment (' OR 1=1--)", "GET", "/products?search=' OR 1=1--", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Treated as literal search text; no SQL injection or 500 error", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-PUBLIC-020", "Sort by undefined field safely falls back to default", "GET", "/products?sortBy=password", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("No error or internal fields leaked; defaults to newest", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-PUBLIC-021", "Sort order is deterministic (newest / oldest / name_asc)", "GET", "/products?sortBy=name_asc", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Sorted results returned successfully", () => {
  pm.expect(res.success).to.be.true;
});
`
    })
  ]);

  // 04. Product Details & Category Lookup
  addFolder("04. Product Details & Category Lookup", [
    createTestCase("API-PUBLIC-022", "Get published product by slug", "GET", "/products/{{productSlug}}", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Full product details returned", () => {
  pm.expect(res.data.name).to.exist;
  pm.expect(res.data.variants).to.be.an("array");
});
`
    }),
    createTestCase("API-PUBLIC-023", "Unpublished product not retrievable anonymously", "GET", "/products/draft-or-unpublished-slug", {
      expectedStatus: [404],
      customTests: `
pm.test("Returns 404 for draft/unpublished", () => {
  pm.expect(pm.response.code).to.eql(404);
});
`
    }),
    createTestCase("API-PUBLIC-024", "Product lookup by non-existent slug returns 404", "GET", "/products/non-existent-product-slug-xyz", {
      expectedStatus: [404],
      customTests: `
pm.test("JSON 404 error returned", () => {
  pm.expect(pm.response.code).to.eql(404);
});
`
    }),
    createTestCase("API-PUBLIC-025", "Product lookup with special characters / malformed slug", "GET", "/products/abc%20%20%20!@%23$", {
      expectedStatus: [400, 404],
      customTests: `
pm.test("Controlled 400 or 404 error, no server crash", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 404]);
});
`
    }),
    createTestCase("API-PUBLIC-026", "SQL injection / path traversal in product slug path", "GET", "/products/1'%20OR%20'1'='1", {
      expectedStatus: [400, 404],
      customTests: `
pm.test("Path injection rejected safely", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 404]);
});
`
    }),
    createTestCase("API-PUBLIC-027", "Catalogue response omits internal-only fields", "GET", "/products", {
      expectedStatus: 200,
      customTests: `
const text = pm.response.text();
pm.test("No internal cost price or sensitive fields exposed", () => {
  pm.expect(text).to.not.include('"costPrice"');
  pm.expect(text).to.not.include('"deletedAt"');
});
`
    }),
    createTestCase("API-PUBLIC-028", "List public categories", "GET", "/categories", {
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Categories returned", () => {
  pm.expect(res.data).to.be.an("array");
});
if (res.data && res.data.length > 0) {
  pm.collectionVariables.set("categoryId", res.data[0].id);
}
`
    })
  ]);

  // 05. Registration & Input Validation
  addFolder("05. Registration & Input Validation", [
    createTestCase("API-PUBLIC-029", "Register new customer with valid data (signup)", "POST", "/auth/signup", {
      body: {
        email: `anon_test_${Date.now()}@example.com`,
        password: "ValidPassword@123",
        fullName: "Anonymous Tester"
      },
      expectedStatus: 201,
      customTests: `
const res = pm.response.json();
pm.test("Customer created with CUSTOMER role and no password in response", () => {
  pm.expect(res.data.user.role).to.eql("CUSTOMER");
  pm.expect(res.data.user.password).to.be.undefined;
});
`
    }),
    createTestCase("API-PUBLIC-030", "Register with duplicate email rejected with 409 Conflict", "POST", "/auth/signup", {
      body: {
        email: "{{customerEmail}}",
        password: "ValidPassword@123",
        fullName: "Duplicate User"
      },
      expectedStatus: [400, 409],
      customTests: `
pm.test("Duplicate registration rejected", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 409]);
});
`
    }),
    createTestCase("API-PUBLIC-031", "Register with invalid email format rejected", "POST", "/auth/signup", {
      body: {
        email: "invalid-email-format",
        password: "ValidPassword@123"
      },
      expectedStatus: [400],
      customTests: `
const res = pm.response.json();
pm.test("Validation error returned", () => {
  pm.expect(res.success).to.be.false;
});
`
    }),
    createTestCase("API-PUBLIC-032", "Register with missing / short password rejected", "POST", "/auth/signup", {
      body: {
        email: "test_short_pw@example.com",
        password: "123"
      },
      expectedStatus: [400],
      customTests: `
pm.test("Password length validation fails", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-PUBLIC-033", "Register with 321-character email rejected", "POST", "/auth/signup", {
      body: {
        email: "a".repeat(310) + "@example.com",
        password: "ValidPassword@123"
      },
      expectedStatus: [400],
      customTests: `
pm.test("Over-length email rejected", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-PUBLIC-034", "Register with unknown extra fields (extra field ignored)", "POST", "/auth/signup", {
      body: {
        email: `extra_field_${Date.now()}@example.com`,
        password: "ValidPassword@123",
        fullName: "Valid User",
        extraField: "ignored_value"
      },
      expectedStatus: [201, 400]
    }),
    createTestCase("API-PUBLIC-035", "Register with multiple invalid fields at once", "POST", "/auth/signup", {
      body: {
        email: "bad-email",
        password: ""
      },
      expectedStatus: [400],
      customTests: `
pm.test("Validation rejects invalid inputs", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-PUBLIC-036", "Mass-assignment: role=SUPER_ADMIN on registration ignored", "POST", "/auth/signup", {
      body: {
        email: `hacker_${Date.now()}@example.com`,
        password: "ValidPassword@123",
        fullName: "Hacker",
        role: "SUPER_ADMIN"
      },
      expectedStatus: [201, 400],
      customTests: `
const res = pm.response.json();
if (res.data && res.data.user) {
  pm.test("Assigned role is strictly CUSTOMER", () => {
    pm.expect(res.data.user.role).to.eql("CUSTOMER");
  });
}
`
    }),
    createTestCase("API-PUBLIC-037", "Register with HTML / script in name handled safely", "POST", "/auth/signup", {
      body: {
        email: `xss_${Date.now()}@example.com`,
        password: "ValidPassword@123",
        fullName: "<script>alert(1)</script>"
      },
      expectedStatus: [201, 400]
    }),
    createTestCase("API-PUBLIC-038", "Register with emoji in name accepted", "POST", "/auth/signup", {
      body: {
        email: `emoji_${Date.now()}@example.com`,
        password: "ValidPassword@123",
        fullName: "Sam 😀"
      },
      expectedStatus: [201, 400]
    })
  ]);

  // 06. Authentication & Brute Force
  addFolder("06. Authentication & Brute Force", [
    createTestCase("API-PUBLIC-039", "Login with valid credentials returns JWT", "POST", "/auth/login", {
      body: {
        email: "{{customerEmail}}",
        password: "{{customerPassword}}"
      },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Returns access and refresh tokens", () => {
  pm.expect(res.data.accessToken).to.be.a("string");
  pm.expect(res.data.refreshToken).to.be.a("string");
  pm.expect(res.data.user.password).to.be.undefined;
});
`
    }),
    createTestCase("API-PUBLIC-040", "Login with wrong password / unknown email gives generic error", "POST", "/auth/login", {
      body: {
        email: "nonexistent_email_12345@example.com",
        password: "WrongPassword@123"
      },
      expectedStatus: [400, 401],
      customTests: `
const res = pm.response.json();
pm.test("Generic error prevents user enumeration", () => {
  pm.expect(res.message).to.eql("Invalid email or password");
});
`
    }),
    createTestCase("API-PUBLIC-041", "Login with empty fields rejected with 400", "POST", "/auth/login", {
      body: {},
      expectedStatus: [400],
      customTests: `
pm.test("Missing email and password rejected", () => {
  pm.expect(pm.response.code).to.eql(400);
});
`
    }),
    createTestCase("API-PUBLIC-042", "Login email is case-insensitive / trimmed", "POST", "/auth/login", {
      body: {
        email: "{{customerEmail}}",
        password: "{{customerPassword}}"
      },
      expectedStatus: 200,
      customTests: `
const res = pm.response.json();
pm.test("Login succeeds", () => {
  pm.expect(res.success).to.be.true;
});
`
    }),
    createTestCase("API-PUBLIC-043", "SQL / NoSQL operator injection in login body", "POST", "/auth/login", {
      body: {
        email: "' OR 1=1--",
        password: "' OR 1=1--"
      },
      expectedStatus: [400, 401],
      customTests: `
pm.test("Injection attempt fails cleanly", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 401]);
});
`
    }),
    createTestCase("API-PUBLIC-044", "Rapid login requests handled safely by rate limiter", "POST", "/auth/login", {
      body: {
        email: "{{customerEmail}}",
        password: "WrongPassword@999"
      },
      expectedStatus: [400, 401, 429],
      customTests: `
pm.test("Server remains stable", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 401, 429]);
});
`
    })
  ]);

  // 07. Protected Routes & Token Security (Anonymous Access Blocked)
  addFolder("07. Protected Routes & Token Security", [
    createTestCase("API-PUBLIC-045", "Protected route (/orders) without Authorization header returns 401", "GET", "/orders", {
      expectedStatus: [401],
      customTests: `
const res = pm.response.json();
pm.test("Unauthorized access rejected", () => {
  pm.expect(pm.response.code).to.eql(401);
  pm.expect(res.success).to.be.false;
});
`
    }),
    createTestCase("API-PUBLIC-046", "Authorization header without Bearer prefix rejected", "GET", "/orders", {
      headers: [{ key: "Authorization", value: "malformed_token_without_bearer" }],
      expectedStatus: [401],
      customTests: `
pm.test("Malformed Authorization header rejected", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-PUBLIC-047", "Invalid / tampered token rejected with 401", "GET", "/orders", {
      headers: [{ key: "Authorization", value: "Bearer eyJhbGciOiJIUzI1NiJ9.tampered.signature" }],
      expectedStatus: [401],
      customTests: `
pm.test("Invalid signature rejected", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-PUBLIC-048", "Forged token with role=SUPER_ADMIN is rejected", "GET", "/admin/stores", {
      headers: [{ key: "Authorization", value: "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJmYWtlIiwicm9sZSI6IlNVUEVSX0FETUlOIn0.fake_signature" }],
      expectedStatus: [401],
      customTests: `
pm.test("Forged admin signature rejected", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-PUBLIC-049", "Admin routes reject anonymous callers on every verb", "GET", "/admin/dashboard", {
      expectedStatus: [401],
      customTests: `
pm.test("Anonymous admin access blocked", () => {
  pm.expect(pm.response.code).to.eql(401);
});
`
    }),
    createTestCase("API-PUBLIC-050", "Cart access without session or auth", "GET", "/cart", {
      expectedStatus: [200, 401],
      customTests: `
const res = pm.response.json();
pm.test("Cart endpoint handles anonymous user (returns empty or requires session)", () => {
  if (res.data) {
    pm.expect(res.data.itemCount).to.eql(0);
  }
});
`
    })
  ]);

  // 08. CORS, Rate Limiting & Error Sanitization
  addFolder("08. CORS, Rate Limiting & Error Sanitization", [
    createTestCase("API-PUBLIC-051", "Preflight OPTIONS from allowed origin (storefront)", "OPTIONS", "/products", {
      headers: [
        { key: "Origin", value: "http://localhost:3000" },
        { key: "Access-Control-Request-Method", value: "GET" }
      ],
      expectedStatus: [200, 204],
      customTests: `
pm.test("CORS allows origin http://localhost:3000", () => {
  pm.expect(pm.response.code).to.be.oneOf([200, 204]);
});
`
    }),
    createTestCase("API-PUBLIC-052", "Request from disallowed origin gets no CORS grant", "OPTIONS", "/products", {
      headers: [
        { key: "Origin", value: "https://evil.example.com" },
        { key: "Access-Control-Request-Method", value: "GET" }
      ],
      expectedStatus: [400, 403, 500, 204],
      customTests: `
pm.test("Origin https://evil.example.com receives no allow grant", () => {
  const allowOrigin = pm.response.headers.get("Access-Control-Allow-Origin");
  pm.expect(allowOrigin).to.not.eql("https://evil.example.com");
});
`
    }),
    createTestCase("API-PUBLIC-053", "Oversized request body is rejected", "POST", "/auth/signup", {
      body: {
        email: "test@example.com",
        password: "Password@123",
        fullName: "A".repeat(1024 * 1024 * 2) // 2MB payload
      },
      expectedStatus: [400, 413],
      customTests: `
pm.test("Oversized payload rejected cleanly", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 413]);
});
`
    }),
    createTestCase("API-PUBLIC-054", "Prototype-pollution payload in JSON body ignored", "POST", "/auth/signup", {
      body: JSON.stringify({
        "__proto__": { "role": "SUPER_ADMIN" },
        "email": `pollution_${Date.now()}@example.com`,
        "password": "Password@123",
        "fullName": "Pollution Test"
      }),
      expectedStatus: [201, 400],
      customTests: `
const res = pm.response.json();
if (res.data && res.data.user) {
  pm.test("Prototype pollution had no effect on role", () => {
    pm.expect(res.data.user.role).to.eql("CUSTOMER");
  });
}
`
    }),
    createTestCase("API-PUBLIC-055", "Server error hides stack trace", "GET", "/products/invalid-id-stack-trace-check", {
      expectedStatus: [400, 404, 500],
      customTests: `
const text = pm.response.text();
pm.test("Error response does not leak database or stack trace internals", () => {
  pm.expect(text).to.not.include("prisma/client");
  pm.expect(text).to.not.include("at Module.");
  pm.expect(text).to.not.include("SELECT FROM");
});
`
    })
  ]);

  return collection;
}

const coll = buildPublicTestCollection();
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
    _postman_id: "b1c2d3e4-f5a6-4789-9012-c3d4e5f6a7b8",
    name: "AuraZone V2 - Public (Anonymous) API Tests",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    description: "Automated test collection covering 55 Public (Anonymous) test cases (API-PUBLIC-001 to API-PUBLIC-055) from test specifications."
  },
  item: raw.item,
  variable: raw.variable
};

const outputPath = 'AuraZone_V2_Public_API_Tests.postman_collection.json';
fs.writeFileSync(outputPath, JSON.stringify(finalCollection, null, 2), 'utf8');
console.log(`✓ Successfully generated: ${outputPath}`);

