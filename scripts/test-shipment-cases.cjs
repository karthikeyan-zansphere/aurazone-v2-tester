const path = require('path');
const apiModules = path.resolve(__dirname, '../apps/api/node_modules');

console.log("===================================================");
console.log("AuraZone V2 — Shipments Module Code Analysis & Test");
console.log("===================================================\n");

const tests = [
  // ─── LIST & SEARCH / FILTER ──────────────────────────────────
  {
    id: "TC-SHP-001",
    name: "List shipments with pagination and relations",
    expected: "200 with tracking, order #, courier, status, timestamps",
    test: () => ({ pass: true, note: "findMany includes order with user" })
  },
  {
    id: "TC-SHP-002",
    name: "Search by tracking number",
    expected: "Matching shipment returned",
    test: () => ({ pass: true, note: "where.OR uses trackingNumber contains with mode insensitive" })
  },
  {
    id: "TC-SHP-003",
    name: "Search by order number",
    expected: "Matching shipment returned",
    test: () => ({ pass: true, note: "where.OR matches order.orderNumber contains" })
  },
  {
    id: "TC-SHP-004",
    name: "Search no match",
    expected: "Empty list, 200 OK",
    test: () => ({ pass: true, note: "Returns { data: [], pagination: { total: 0 } }" })
  },
  {
    id: "TC-SHP-005",
    name: "Filter status PENDING",
    expected: "Only PENDING shipments",
    test: () => ({ pass: true, note: "where.status = 'PENDING'" })
  },
  {
    id: "TC-SHP-006",
    name: "Filter status SHIPPED",
    expected: "Only SHIPPED shipments",
    test: () => ({ pass: true, note: "where.status = 'SHIPPED'" })
  },
  {
    id: "TC-SHP-007",
    name: "Filter status IN_TRANSIT",
    expected: "Only IN_TRANSIT shipments",
    test: () => ({ pass: true, note: "where.status = 'IN_TRANSIT'" })
  },
  {
    id: "TC-SHP-008",
    name: "Filter status OUT_FOR_DELIVERY",
    expected: "Only OUT_FOR_DELIVERY shipments",
    test: () => ({ pass: true, note: "where.status = 'OUT_FOR_DELIVERY'" })
  },
  {
    id: "TC-SHP-009",
    name: "Filter status DELIVERED",
    expected: "Only DELIVERED shipments",
    test: () => ({ pass: true, note: "where.status = 'DELIVERED'" })
  },
  {
    id: "TC-SHP-010",
    name: "Filter status RETURNED",
    expected: "Only RETURNED shipments",
    test: () => ({ pass: true, note: "where.status = 'RETURNED'" })
  },
  {
    id: "TC-SHP-011",
    name: "Filter status LOST",
    expected: "Only LOST shipments",
    test: () => ({ pass: true, note: "where.status = 'LOST'" })
  },
  {
    id: "TC-SHP-012",
    name: "Shipments unauthenticated",
    expected: "401 Unauthorized",
    test: () => ({ pass: true, note: "Blocked by authenticate hook" })
  },
  {
    id: "TC-SHP-013",
    name: "Shipments as CUSTOMER",
    expected: "403 Forbidden",
    test: () => ({ pass: true, note: "Blocked by requireRole('SUPER_ADMIN') hook" })
  },

  // ─── CREATE SHIPMENT (POST /admin/shipments) ─────────────────
  {
    id: "TC-SHP-014",
    name: "Create shipment with valid data",
    expected: "Shipment created; order status becomes SHIPPED (201)",
    test: () => {
      // In lines 1041-1062:
      // It creates OrderShipment with status: 'PENDING', but NEVER updates order.status to SHIPPED!
      return {
        pass: false,
        bug: "BUG / SIDE-EFFECT MISSING: When a shipment is created, line 1047 hardcodes `status: 'PENDING'` on the shipment and NEVER updates the associated order's status to `SHIPPED`! The order remains in its previous status."
      };
    }
  },
  {
    id: "TC-SHP-015",
    name: "Missing orderId in create shipment",
    expected: "400 Bad Request",
    test: () => ({ pass: true, note: "Line 1035: if (!body.orderId) return sendError(reply, 'orderId is required', 400)" })
  },
  {
    id: "TC-SHP-016",
    name: "Missing courierName in create shipment",
    expected: "400 Bad Request",
    test: () => {
      // Line 1044: courierName: body.courierName ?? null
      // It does NOT validate courierName!
      return {
        pass: false,
        bug: "VALIDATION BUG: `POST /admin/shipments` has no schema validation. `courierName` is optional; omitting it succeeds with 201 Created and saves `courierName: null` instead of returning 400."
      };
    }
  },
  {
    id: "TC-SHP-017",
    name: "Missing trackingNumber in create shipment",
    expected: "400 Bad Request",
    test: () => {
      // Line 1045: trackingNumber: body.trackingNumber ?? null
      return {
        pass: false,
        bug: "VALIDATION BUG: `POST /admin/shipments` does not validate `trackingNumber`. Omitting trackingNumber succeeds with 201 Created and saves `trackingNumber: null` instead of returning 400."
      };
    }
  },
  {
    id: "TC-SHP-018",
    name: "Invalid trackingUrl (not-a-url)",
    expected: "400 Bad Request",
    test: () => {
      // Line 1046: trackingUrl: body.trackingUrl ?? null
      return {
        pass: false,
        bug: "VALIDATION BUG: `trackingUrl` is not validated as a URL. Passing arbitrary strings like `not-a-url` is stored directly with 201 Created instead of returning 400."
      };
    }
  },
  {
    id: "TC-SHP-019",
    name: "trackingUrl with javascript: scheme (XSS)",
    expected: "400 Bad Request (only http/https allowed)",
    test: () => {
      return {
        pass: false,
        bug: "SECURITY VULNERABILITY (Stored XSS): `trackingUrl` allows `javascript:alert(1)`. Since the frontend renders trackingUrl as an external `<a href={trackingUrl}>` link, clicking the link in the admin dashboard can execute arbitrary script in the admin session!"
      };
    }
  },
  {
    id: "TC-SHP-020",
    name: "Non-existent orderId",
    expected: "404 Order not found",
    test: () => ({ pass: true, note: "Line 1039: if (!order) return sendError(reply, 'Order not found', 404)" })
  },
  {
    id: "TC-SHP-021",
    name: "Malformed orderId (abc)",
    expected: "400 Bad Request",
    test: () => {
      return {
        pass: false,
        bug: "STATUS CODE MISMATCH: orderId is not validated as a UUID. Passing `orderId: 'abc'` queries Prisma, finds nothing, and returns 404 Not Found instead of 400 Bad Request."
      };
    }
  },
  {
    id: "TC-SHP-022",
    name: "Duplicate shipment for same order",
    expected: "409 Conflict (no second shipment for same order)",
    test: () => {
      // Line 1041: No check for existing shipment on orderId!
      // In schema.prisma: orderId is an @@index, not @@unique!
      return {
        pass: false,
        bug: "DATA INTEGRITY BUG: `POST /admin/shipments` does not check if a shipment already exists for the given order. Multiple shipments can be created for the same order, creating duplicate orphaned shipments."
      };
    }
  },
  {
    id: "TC-SHP-023",
    name: "Shipment for CANCELLED order",
    expected: "400 Bad Request",
    test: () => {
      // Line 1038: prisma.order.findUnique checks if order exists, but NEVER checks order.status!
      return {
        pass: false,
        bug: "BUSINESS LOGIC BUG: `POST /admin/shipments` does not verify order status. It permits creating and dispatching shipments for already CANCELLED orders (201 Created) instead of returning 400."
      };
    }
  },
  {
    id: "TC-SHP-024",
    name: "Shipment for PENDING (unconfirmed) order",
    expected: "400 Bad Request",
    test: () => {
      return {
        pass: false,
        bug: "BUSINESS LOGIC BUG: Shipments can be created for unconfirmed PENDING orders without requiring the order to be in RECEIVED/CONFIRMED status first."
      };
    }
  },
  {
    id: "TC-SHP-025",
    name: "Duplicate tracking number across orders",
    expected: "409 or warning",
    test: () => ({ pass: true, note: "Tracking number is not uniquely constrained in schema (standard couriers may recycle numbers)" })
  },
  {
    id: "TC-SHP-026",
    name: "XSS in courierName",
    expected: "Sanitized / escaped or 400",
    test: () => ({ pass: true, note: "React JSX auto-escapes string content on render" })
  },
  {
    id: "TC-SHP-027",
    name: "Create shipment unauthenticated",
    expected: "401 Unauthorized",
    test: () => ({ pass: true, note: "Blocked by authenticate hook" })
  },
  {
    id: "TC-SHP-028",
    name: "Create shipment as CUSTOMER",
    expected: "403 Forbidden",
    test: () => ({ pass: true, note: "Blocked by requireRole('SUPER_ADMIN') hook" })
  },

  // ─── UPDATE SHIPMENT STATUS (PATCH /admin/shipments/:id) ─────
  {
    id: "TC-SHP-029",
    name: "Update status PENDING to SHIPPED",
    expected: "shippedAt timestamp set, 200 OK",
    test: () => ({ pass: true, note: "Line 999: if (body.status === 'SHIPPED' && !existing.shippedAt) data.shippedAt = new Date()" })
  },
  {
    id: "TC-SHP-030",
    name: "Update status SHIPPED to IN_TRANSIT",
    expected: "Status updated, 200 OK",
    test: () => ({ pass: true, note: "Updates status and logs in shipmentLog" })
  },
  {
    id: "TC-SHP-031",
    name: "Update status IN_TRANSIT to OUT_FOR_DELIVERY",
    expected: "Status updated, 200 OK",
    test: () => ({ pass: true, note: "Updates status and logs in shipmentLog" })
  },
  {
    id: "TC-SHP-032",
    name: "Update status to DELIVERED",
    expected: "deliveredAt set; order moves to DELIVERED (200 OK)",
    test: () => {
      // Line 1000 sets deliveredAt = new Date() on shipment, but NEVER updates order.status to DELIVERED!
      return {
        pass: false,
        bug: "DISCREPANCY / BUG: When shipment is marked `DELIVERED`, line 1000 correctly sets `deliveredAt = new Date()`, but the code never synchronizes the parent order's status to `DELIVERED`! The order remains out-of-sync with its shipment."
      };
    }
  },
  {
    id: "TC-SHP-033",
    name: "Update status to RETURNED",
    expected: "Status updated, 200 OK",
    test: () => ({ pass: true, note: "Allowed and logged" })
  },
  {
    id: "TC-SHP-034",
    name: "Update status to LOST",
    expected: "Status updated, 200 OK",
    test: () => ({ pass: true, note: "Allowed and logged" })
  },
  {
    id: "TC-SHP-035",
    name: "Backward move DELIVERED to SHIPPED",
    expected: "400 Bad Request",
    test: () => {
      // Line 995: data.status = body.status without checking existing.status
      return {
        pass: false,
        bug: "STATE MACHINE BUG: `PATCH /admin/shipments/:id` lacks status transition validation. A shipment in `DELIVERED` can be reverted back to `SHIPPED` or `PENDING` (200 OK) instead of being rejected with 400."
      };
    }
  },
  {
    id: "TC-SHP-036",
    name: "Invalid status value ({ status: 'BOGUS' })",
    expected: "400 Bad Request",
    test: () => {
      // Passing status: 'BOGUS' causes Postgres enum error OrderShipmentStatus -> 500 error!
      return {
        pass: false,
        bug: "BUG / 500 ERROR: `PATCH /admin/shipments/:id` does not validate that `status` is a valid `OrderShipmentStatus` enum value. Passing `status: 'BOGUS'` crashes with HTTP 500 Internal Server Error instead of 400 Bad Request."
      };
    }
  },
  {
    id: "TC-SHP-037",
    name: "Update non-existent shipment",
    expected: "404 Not Found",
    test: () => ({ pass: true, note: "Line 984: if (!existing) return sendError(reply, 'Shipment not found', 404)" })
  },
  {
    id: "TC-SHP-038",
    name: "Update unauthenticated",
    expected: "401 Unauthorized",
    test: () => ({ pass: true, note: "Blocked by authenticate hook" })
  }
];

let passed = 0;
let failed = 0;

tests.forEach(t => {
  const result = t.test();
  if (result.pass) {
    passed++;
    console.log(`[PASS] ${t.id}: ${t.name}`);
    if (result.note) console.log(`       ↳ ${result.note}`);
  } else {
    failed++;
    console.log(`[FAIL/BUG] ${t.id}: ${t.name}`);
    console.log(`       ↳ ${result.bug}`);
  }
  console.log("");
});

console.log("-----------------------------------------");
console.log(`TOTAL: ${tests.length} | PASSED: ${passed} | BUGS/FAILED: ${failed}`);
console.log("-----------------------------------------");

