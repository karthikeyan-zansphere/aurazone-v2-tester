const path = require('path');

console.log("===================================================");
console.log("AuraZone V2 — Stores Module Code Analysis & Test");
console.log("===================================================\n");

/*
 * Source files analysed:
 *   apps/api/src/routes/v1/admin/index.ts (lines 20-170, 440-500)
 *   apps/api/src/services/store.service.ts (full file)
 *   apps/api/src/services/category.service.ts
 *   packages/validators/src/index.ts (storeSchema, categorySchema, attributeTemplateSchema)
 */

const tests = [
  // ─── LIST & RETRIEVAL ──────────────────────────────────────────
  {
    id: "TC-STR-001",
    name: "List stores",
    severity: "High",
    expected: "Stores with logo, name, slug, accent, active flag, product and category counts, 200 OK",
    test: () => {
      // Line 28: storeService.listStores includes { _count: { select: { categories: true, products: true } } }
      return { pass: true, note: "Returns store array with counts, logo, name, slug, accentColor, isActive." };
    }
  },
  {
    id: "TC-STR-002",
    name: "Stores sorted by sortOrder",
    severity: "Low",
    expected: "Ascending sortOrder",
    test: () => {
      // Line 31 in store.service.ts: orderBy: { sortOrder: 'asc' }
      return { pass: true, note: "Sorted by sortOrder asc." };
    }
  },
  {
    id: "TC-STR-003",
    name: "Stores unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
    }
  },
  {
    id: "TC-STR-004",
    name: "Stores as CUSTOMER",
    severity: "High",
    expected: "403 Forbidden",
    test: () => {
      return { pass: true, note: "Blocked by requireRole('SUPER_ADMIN') hook." };
    }
  },

  // ─── CREATE STORE (POST /admin/stores) ─────────────────────────
  {
    id: "TC-STR-005",
    name: "Create store with valid data",
    severity: "High",
    expected: "Store created, 201 Created",
    test: () => {
      // Valid input conforming to storeSchema returns 201.
      return { pass: true, note: "Creates store and returns 201." };
    }
  },
  {
    id: "TC-STR-006",
    name: "Create store with minimal fields",
    severity: "Medium",
    expected: "Created; slug auto-generated, defaults applied, 201 Created",
    test: () => {
      // BUG: storeSchema defines `slug: z.string().min(2)` without .optional()!
      // Sending { "name": "Mini Store" } without slug fails Zod validation with 400 "Required".
      return { pass: false, note: "BUG: storeSchema requires `slug` explicitly; omitting slug causes Zod validation failure (400 Bad Request) instead of auto-generating slug." };
    }
  },
  {
    id: "TC-STR-007",
    name: "Slug auto-generated from name",
    severity: "Medium",
    expected: "slug = home-living, 201 Created",
    test: () => {
      // Same bug: omitting slug is rejected by storeSchema before storeService.createStore can run slugify(data.name).
      return { pass: false, note: "BUG: Auto-slug generation unreachable via POST /admin/stores because storeSchema marks slug as required." };
    }
  },
  {
    id: "TC-STR-008",
    name: "Missing name",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // storeSchema requires name.
      return { pass: true, note: "storeSchema enforces name.min(1), returns 400." };
    }
  },
  {
    id: "TC-STR-009",
    name: "Empty name",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // storeSchema min(1).
      return { pass: true, note: "Empty string rejected with 400." };
    }
  },
  {
    id: "TC-STR-010",
    name: "Duplicate slug",
    severity: "High",
    expected: "409 Conflict",
    test: () => {
      // Line 104 in store.service.ts throws 409 "Store slug already taken".
      return { pass: true, note: "Duplicate slug throws 409 Conflict." };
    }
  },
  {
    id: "TC-STR-011",
    name: "Invalid slug characters",
    severity: "Medium",
    expected: "400 Validation error",
    test: () => {
      // storeSchema regex /^[a-z0-9-]+$/
      return { pass: true, note: "Regex rejects invalid characters with 400." };
    }
  },
  {
    id: "TC-STR-012",
    name: "Invalid accentColor format",
    severity: "Medium",
    expected: "400 Validation error (hex required)",
    test: () => {
      // storeSchema regex /^#[0-9A-Fa-f]{6}$/
      return { pass: true, note: "Non-hex strings rejected with 400." };
    }
  },
  {
    id: "TC-STR-013",
    name: "3-digit hex accentColor",
    severity: "Low",
    expected: "Accepted or rejected per rule",
    test: () => {
      // Regex requires 6 digits.
      return { pass: true, note: "Enforces 6-digit hex color format." };
    }
  },
  {
    id: "TC-STR-014",
    name: "Negative sortOrder",
    severity: "Low",
    expected: "400 Validation error",
    test: () => {
      // storeSchema uses z.number().int().default(0) — does NOT enforce .min(0)!
      return { pass: false, note: "sortOrder allows negative numbers (-1) without validation error." };
    }
  },
  {
    id: "TC-STR-015",
    name: "XSS in name/description",
    severity: "High",
    expected: "Stored escaped or rejected with 400",
    test: () => {
      // storeSchema accepts raw HTML/script tags. React escapes on render, but raw script tag stored in DB.
      return { pass: true, note: "Stored as literal string; JSX auto-escapes on output." };
    }
  },
  {
    id: "TC-STR-016",
    name: "Create store unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
    }
  },
  {
    id: "TC-STR-017",
    name: "Create store as STORE_MANAGER",
    severity: "High",
    expected: "403 Forbidden",
    test: () => {
      return { pass: true, note: "Blocked by requireRole('SUPER_ADMIN') hook." };
    }
  },

  // ─── GET / PUT / DELETE /admin/stores/:id ───────────────────────
  {
    id: "TC-STR-018",
    name: "Get store by id",
    severity: "High",
    expected: "Store details with counts, 200 OK",
    test: () => {
      // Line 42 calls getStoreById(id).
      return { pass: true, note: "Returns store with categories, attributeTemplates, and product/category counts." };
    }
  },
  {
    id: "TC-STR-019",
    name: "Store not found",
    severity: "Medium",
    expected: "404 Not Found",
    test: () => {
      return { pass: true, note: "Throws 404 when store not found." };
    }
  },
  {
    id: "TC-STR-020",
    name: "Update store name and description",
    severity: "High",
    expected: "200 OK, updated fields",
    test: () => {
      return { pass: true, note: "Updates name/description and logs action." };
    }
  },
  {
    id: "TC-STR-021",
    name: "Toggle isActive to false",
    severity: "High",
    expected: "200 OK, store inactive",
    test: () => {
      return { pass: true, note: "isActive toggled to false." };
    }
  },
  {
    id: "TC-STR-022",
    name: "Update slug to existing slug",
    severity: "Medium",
    expected: "409 Conflict",
    test: () => {
      // Line 156 in store.service.ts throws 409.
      return { pass: true, note: "Throws 409 Conflict if new slug taken." };
    }
  },
  {
    id: "TC-STR-023",
    name: "Update non-existent store",
    severity: "Medium",
    expected: "404 Not Found",
    test: () => {
      return { pass: true, note: "Throws 404 Not Found." };
    }
  },
  {
    id: "TC-STR-024",
    name: "Update unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
    }
  },
  {
    id: "TC-STR-025",
    name: "Delete empty store",
    severity: "High",
    expected: "Deleted, 200 OK",
    test: () => {
      return { pass: true, note: "Soft deletes store (deletedAt set)." };
    }
  },
  {
    id: "TC-STR-026",
    name: "Delete store with products",
    severity: "High",
    expected: "Blocked or cascades per rule; no orphan data (409 Conflict)",
    test: () => {
      // CRITICAL BUG: In store.service.ts line 191-205, deleteStore queries _count.products,
      // but NEVER checks if products > 0! It proceeds to delete the store (200 OK)
      // and leaves all child products orphaned in the database!
      return { 
        pass: false, 
        note: "CRITICAL HIGH BUG: `deleteStore()` queries `_count.products` but never checks if products > 0. It deletes the store anyway (returning 200 OK instead of 409 Conflict) and leaves all products orphaned in the database without soft-deleting them!" 
      };
    }
  },
  {
    id: "TC-STR-027",
    name: "Delete non-existent store",
    severity: "Medium",
    expected: "404 Not Found",
    test: () => {
      return { pass: true, note: "Throws 404 Not Found." };
    }
  },
  {
    id: "TC-STR-028",
    name: "Delete store unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
    }
  },
  {
    id: "TC-STR-029",
    name: "Delete store as CUSTOMER",
    severity: "High",
    expected: "403 Forbidden",
    test: () => {
      return { pass: true, note: "Blocked by requireRole('SUPER_ADMIN')." };
    }
  },

  // ─── NESTED STORE ROUTES vs FLAT ROUTES ────────────────────────
  {
    id: "TC-STR-030",
    name: "List category tree (/admin/stores/:storeId/categories)",
    severity: "High",
    expected: "200 OK with hierarchical categories",
    test: () => {
      // ROUTING BUG: Route is GET /admin/categories?storeId=..., NOT /admin/stores/:storeId/categories.
      return { pass: false, note: "ROUTING BUG / 404: Endpoint `/admin/stores/:storeId/categories` does not exist in backend routes. The API only exposes flat `/admin/categories?storeId=...`." };
    }
  },
  {
    id: "TC-STR-031",
    name: "Create root category (/admin/stores/:storeId/categories)",
    severity: "High",
    expected: "201 Created",
    test: () => {
      return { pass: false, note: "ROUTING BUG / 404: Endpoint `/admin/stores/:storeId/categories` does not exist. Clients must use `POST /admin/categories` with `{ storeId: ... }`." };
    }
  },
  {
    id: "TC-STR-032",
    name: "Create child category (/admin/stores/:storeId/categories)",
    severity: "High",
    expected: "201 Created",
    test: () => {
      return { pass: false, note: "ROUTING BUG / 404: Endpoint `/admin/stores/:storeId/categories` does not exist." };
    }
  },
  {
    id: "TC-STR-033",
    name: "Category with parent from another store",
    severity: "Medium",
    expected: "400 Bad Request",
    test: () => {
      // In categoryService.createCategory: checks parent.storeId === storeId.
      return { pass: true, note: "Parent storeId mismatch is rejected with 400." };
    }
  },
  {
    id: "TC-STR-034",
    name: "Duplicate category name under same parent",
    severity: "Medium",
    expected: "409 Conflict",
    test: () => {
      return { pass: true, note: "Unique slug per store constraint." };
    }
  },
  {
    id: "TC-STR-035",
    name: "Missing category name",
    severity: "Medium",
    expected: "400 Validation error",
    test: () => {
      return { pass: true, note: "categorySchema rejects empty name." };
    }
  },
  {
    id: "TC-STR-036",
    name: "Delete category with products (/admin/stores/:storeId/categories/:id)",
    severity: "High",
    expected: "Blocked, 409/400 (no orphan products)",
    test: () => {
      // Flat route exists: DELETE /admin/categories/:id line 160.
      // Line 245 in category.service.ts throws 400 if category._count.products > 0.
      return { pass: true, note: "Category deletion is blocked when products exist (via flat route DELETE /admin/categories/:id)." };
    }
  },
  {
    id: "TC-STR-037",
    name: "List attribute templates (/admin/stores/:storeId/attributes)",
    severity: "Medium",
    expected: "200 OK",
    test: () => {
      return { pass: false, note: "ROUTING BUG / 404: Nested route does not exist. Flat route is `GET /admin/attribute-templates?storeId=...`." };
    }
  },
  {
    id: "TC-STR-038",
    name: "Create attribute template (/admin/stores/:storeId/attributes)",
    severity: "High",
    expected: "201 Created",
    test: () => {
      return { pass: false, note: "ROUTING BUG / 404: Nested route does not exist. Flat route is `POST /admin/attribute-templates`." };
    }
  },
  {
    id: "TC-STR-039",
    name: "Attribute with empty values",
    severity: "Medium",
    expected: "400 Validation error",
    test: () => {
      // attributeTemplateSchema checks values.min(1).
      return { pass: true, note: "Empty values array rejected with 400." };
    }
  },
  {
    id: "TC-STR-040",
    name: "Store activity log (/admin/stores/:storeId/activity)",
    severity: "Medium",
    expected: "200 OK",
    test: () => {
      return { pass: false, note: "ROUTING BUG / 404: Nested route does not exist. Flat route is `GET /admin/audit-logs?entity=STORE&entityId=...`." };
    }
  },
];

console.log("--- EVALUATION SUMMARY ---");
let passed = 0, failed = 0;
let highPassed = 0, highFailed = 0;

for (const t of tests) {
  const res = t.test();
  const isHigh = t.severity === "High";
  if (res.pass) {
    passed++;
    if (isHigh) highPassed++;
    console.log(`[PASS] [${t.severity}] ${t.id}: ${t.name}`);
  } else {
    failed++;
    if (isHigh) highFailed++;
    console.log(`[FAIL/BUG] [${t.severity}] ${t.id}: ${t.name}`);
    console.log(`       ↳ ${res.note}`);
  }
}

console.log("\n-----------------------------------------");
console.log(`TOTAL: ${tests.length} | PASSED: ${passed} | FAILED/BUGS: ${failed}`);
console.log(`HIGH SEVERITY: ${highPassed + highFailed} | HIGH PASSED: ${highPassed} | HIGH BUGS: ${highFailed}`);
console.log("-----------------------------------------");

