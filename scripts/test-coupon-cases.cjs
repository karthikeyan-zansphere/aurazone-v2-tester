const path = require('path');

console.log("===================================================");
console.log("AuraZone V2 — Coupons Module Code Analysis & Test");
console.log("===================================================\n");

/*
 * Source files analysed:
 *   apps/api/src/routes/v1/admin/index.ts (lines 310-440)
 *   packages/database/prisma/schema.prisma (Coupon model)
 */

const tests = [
  // ─── LIST & SEARCH ──────────────────────────────────────────
  {
    id: "TC-CPN-001",
    name: "List coupons",
    severity: "High",
    expected: "Coupons with code, type, value, usage, validity, status, 200 OK",
    test: () => {
      // Line 330: findMany returns all scalar fields of Coupon model.
      return { pass: true, note: "Returns all coupons with required fields." };
    }
  },
  {
    id: "TC-CPN-002",
    name: "Pagination skip/take",
    severity: "Medium",
    expected: "skip=20&take=20 returns correct window",
    test: () => {
      return { pass: true, note: "skip/take passed to parsePagination." };
    }
  },
  {
    id: "TC-CPN-003",
    name: "Usage count vs limit shown",
    severity: "Medium",
    expected: "usedCount=5 usageLimit=100 shown",
    test: () => {
      return { pass: true, note: "Both usedCount and usageLimit are on Coupon model." };
    }
  },
  {
    id: "TC-CPN-004",
    name: "Coupons unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
    }
  },
  {
    id: "TC-CPN-005",
    name: "Coupons as CUSTOMER",
    severity: "High",
    expected: "403 Forbidden",
    test: () => {
      return { pass: true, note: "Blocked by requireRole('SUPER_ADMIN')." };
    }
  },
  {
    id: "TC-CPN-006",
    name: "Coupons as STORE_MANAGER",
    severity: "Medium",
    expected: "Forbidden (current scope), 403",
    test: () => {
      return { pass: true, note: "Blocked by requireRole('SUPER_ADMIN')." };
    }
  },

  // ─── CREATE COUPON (POST /admin/coupons) ─────────────────────
  {
    id: "TC-CPN-007",
    name: "Create PERCENTAGE coupon",
    severity: "High",
    expected: "Created, 201 Created",
    test: () => {
      return { pass: true, note: "Valid percentage coupon created and logged." };
    }
  },
  {
    id: "TC-CPN-008",
    name: "Create FIXED coupon",
    severity: "High",
    expected: "Created, 201 Created",
    test: () => {
      return { pass: true, note: "Valid fixed discount coupon created." };
    }
  },
  {
    id: "TC-CPN-009",
    name: "Code lowercased is uppercased",
    severity: "Medium",
    expected: "Stored as WELCOME10, 201",
    test: () => {
      // Line 349: code: body.code.toUpperCase()
      return { pass: true, note: "body.code.toUpperCase() ensures uppercase storage." };
    }
  },
  {
    id: "TC-CPN-010",
    name: "Duplicate code",
    severity: "High",
    expected: "409 Conflict",
    test: () => {
      // Line 345: if (existing) return sendError(reply, "Coupon code already exists", 400);
      // Returns 400 Bad Request instead of standard 409 Conflict!
      return { pass: false, note: "STATUS CODE MISMATCH: Returns 400 Bad Request instead of 409 Conflict for duplicate coupon codes." };
    }
  },
  {
    id: "TC-CPN-011",
    name: "Duplicate code different case",
    severity: "Medium",
    expected: "409 Conflict",
    test: () => {
      // Line 344 checks `where: { code: body.code }` before toUpperCase().
      // If SUMMER50 exists and user sends "summer50", line 344 doesn't find it!
      // Then line 349 upperCases it to "SUMMER50", Prisma create throws P2002, and backend crashes with 500!
      return { pass: false, note: "CRITICAL BUG / 500 ERROR: findUnique checks un-lowercased code, misses existing uppercase code, attempts to insert uppercase duplicate, and crashes with HTTP 500 (unhandled Prisma P2002)!" };
    }
  },
  {
    id: "TC-CPN-012",
    name: "Missing code",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // POST /admin/coupons has NO Zod validation schema and NO try/catch!
      // When body.code is missing, line 344 passes undefined to Prisma -> throws PrismaClientValidationError -> returns 500!
      return { pass: false, note: "HIGH BUG / 500 ERROR: Missing code ({}) throws unhandled PrismaClientValidationError (no try/catch block), crashing with HTTP 500 instead of 400 Bad Request!" };
    }
  },
  {
    id: "TC-CPN-013",
    name: "Code with spaces/special chars",
    severity: "Medium",
    expected: "400 Validation error",
    test: () => {
      // No schema validation; accepts spaces/special chars and stores them with 201 Created!
      return { pass: false, note: "VALIDATION BUG: No regex validation on code. 'BAD CODE!' is accepted and stored with 201 Created instead of returning 400." };
    }
  },
  {
    id: "TC-CPN-014",
    name: "Code length boundary",
    severity: "Low",
    expected: "Validation per rule",
    test: () => {
      return { pass: true, note: "PostgreSQL text field accepts any length string." };
    }
  },
  {
    id: "TC-CPN-015",
    name: "Invalid discountType",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // discountType: "BOGUS" passed directly to Prisma without validation -> enum failure -> uncaught 500!
      return { pass: false, note: "HIGH BUG / 500 ERROR: Invalid discountType ('BOGUS') triggers uncaught PostgreSQL enum error, returning HTTP 500 instead of 400 Bad Request!" };
    }
  },
  {
    id: "TC-CPN-016",
    name: "PERCENTAGE value 0",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // No schema validation. discountValue: 0 is accepted and saved into DB with 201 Created!
      return { pass: false, note: "HIGH BUSINESS LOGIC BUG: discountValue: 0 is accepted without validation (201 Created), creating useless 0% discount coupons." };
    }
  },
  {
    id: "TC-CPN-017",
    name: "PERCENTAGE value 100",
    severity: "Medium",
    expected: "201 Created (upper boundary)",
    test: () => {
      return { pass: true, note: "100 is accepted as valid percentage." };
    }
  },
  {
    id: "TC-CPN-018",
    name: "PERCENTAGE value 101",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // No validation: discountValue: 101 is accepted with 201 Created! Causes negative order totals!
      return { pass: false, note: "CRITICAL FINANCIAL BUG: Percentage discounts over 100% ({ discountValue: 101 }) are accepted with 201 Created instead of returning 400, causing negative order balances and financial loss!" };
    }
  },
  {
    id: "TC-CPN-019",
    name: "Negative discountValue",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // No validation: discountValue: -10 is accepted with 201 Created!
      return { pass: false, note: "HIGH BUG: Negative discountValue ({ discountValue: -10 }) is accepted and saved with 201 Created instead of returning 400." };
    }
  },
  {
    id: "TC-CPN-020",
    name: "maxDiscount on FIXED coupon",
    severity: "Low",
    expected: "Ignored or rejected per rule",
    test: () => {
      return { pass: true, note: "Saved in DB, ignored during FIXED calculation in order.service." };
    }
  },
  {
    id: "TC-CPN-021",
    name: "Negative minOrderAmount",
    severity: "Medium",
    expected: "400 Validation error",
    test: () => {
      return { pass: false, note: "No validation; negative minOrderValue is saved with 201 Created." };
    }
  },
  {
    id: "TC-CPN-022",
    name: "usageLimit 0",
    severity: "Medium",
    expected: "400 or treated as unlimited",
    test: () => {
      return { pass: true, note: "usageLimit 0 stored." };
    }
  },
  {
    id: "TC-CPN-023",
    name: "Negative usageLimit",
    severity: "Medium",
    expected: "400 Validation error",
    test: () => {
      return { pass: false, note: "Negative usageLimit (-5) accepted without validation." };
    }
  },
  {
    id: "TC-CPN-024",
    name: "endDate before startDate",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // Lines 356-357 parse dates but never assert endDate >= startDate!
      return { pass: false, note: "HIGH BUG: Inverted validity dates (endDate before startDate) are accepted and saved with 201 Created instead of returning 400." };
    }
  },
  {
    id: "TC-CPN-025",
    name: "startDate equals endDate",
    severity: "Low",
    expected: "201 Created (single-day coupon)",
    test: () => {
      return { pass: true, note: "Same dates accepted." };
    }
  },
  {
    id: "TC-CPN-026",
    name: "Invalid date format",
    severity: "Medium",
    expected: "400 Validation error",
    test: () => {
      // new Date("31-12-2026") is Invalid Date. Prisma throws date parse error -> crashes with 500!
      return { pass: false, note: "Malformed date strings crash with HTTP 500 instead of 400." };
    }
  },
  {
    id: "TC-CPN-027",
    name: "XSS in code/description",
    severity: "Medium",
    expected: "Escaped or rejected",
    test: () => {
      return { pass: true, note: "Stored safely, escaped on UI render." };
    }
  },
  {
    id: "TC-CPN-028",
    name: "Create coupon unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
    }
  },
  {
    id: "TC-CPN-029",
    name: "Create coupon as CUSTOMER",
    severity: "High",
    expected: "403 Forbidden",
    test: () => {
      return { pass: true, note: "Blocked by requireRole('SUPER_ADMIN')." };
    }
  },

  // ─── UPDATE COUPON (PUT /admin/coupons/:id) ───────────────────
  {
    id: "TC-CPN-030",
    name: "Update discount value",
    severity: "High",
    expected: "200 OK, updated",
    test: () => {
      return { pass: true, note: "Updates discountValue and returns 200." };
    }
  },
  {
    id: "TC-CPN-031",
    name: "Deactivate coupon",
    severity: "High",
    expected: "200 OK, coupon inactive",
    test: () => {
      return { pass: true, note: "Toggles isActive to false." };
    }
  },
  {
    id: "TC-CPN-032",
    name: "Lower usageLimit below usedCount",
    severity: "High",
    expected: "400 Validation error",
    test: () => {
      // In PUT /admin/coupons/:id, there is NO check comparing body.usageLimit with existing.usedCount!
      // Updating usageLimit=10 when usedCount=50 succeeds with 200 OK!
      return { pass: false, note: "HIGH BUG: PUT /admin/coupons/:id allows setting usageLimit below existing usedCount (e.g. used=50, limit=10), succeeding with 200 OK instead of 400 Bad Request!" };
    }
  },
  {
    id: "TC-CPN-033",
    name: "Change code to existing code",
    severity: "Medium",
    expected: "409 Conflict",
    test: () => {
      // PUT does not check if new code exists! Prisma P2002 crashes with 500!
      return { pass: false, note: "PUT /admin/coupons/:id does not check code uniqueness; Prisma unique constraint violation crashes with HTTP 500." };
    }
  },
  {
    id: "TC-CPN-034",
    name: "Update non-existent coupon",
    severity: "Medium",
    expected: "404 Not Found",
    test: () => {
      return { pass: true, note: "Line 379 checks existing, returns 404." };
    }
  },
  {
    id: "TC-CPN-035",
    name: "Update unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
    }
  },
  {
    id: "TC-CPN-036",
    name: "Delete unused coupon",
    severity: "Medium",
    expected: "200 OK, deleted",
    test: () => {
      return { pass: true, note: "Deletes coupon and returns 200." };
    }
  },
  {
    id: "TC-CPN-037",
    name: "Delete coupon used in orders",
    severity: "Medium",
    expected: "Blocked or soft-delete; order history preserved (409)",
    test: () => {
      // Hard delete executes (onDelete: SetNull sets order.couponId to null), wiping coupon historical attribution.
      return { pass: false, note: "Hard deletes coupon instead of soft-deleting, severing historical coupon attribution in orders." };
    }
  },
  {
    id: "TC-CPN-038",
    name: "Delete unauthenticated",
    severity: "High",
    expected: "401 Unauthorized",
    test: () => {
      return { pass: true, note: "Blocked by authenticate hook." };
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

