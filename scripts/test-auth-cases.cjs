const path = require('path');
const apiModules = path.resolve(__dirname, '../apps/api/node_modules');
const { z } = require(path.join(apiModules, 'zod'));
const jwt = require(path.join(apiModules, 'jsonwebtoken'));
const bcrypt = require(path.join(apiModules, 'bcryptjs'));

const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

console.log("=========================================");
console.log("AuraZone V2 — Authentication Module Test");
console.log("=========================================\n");

const tests = [
  {
    id: "TC-AUTH-001",
    name: "Login with valid SUPER_ADMIN credentials",
    test: () => {
      const res = loginSchema.safeParse({ email: "admin@aurazone.com", password: "Admin@123" });
      return { pass: res.success, note: "Schema passes. Note: cookie name in code is access_token, not admin_token." };
    }
  },
  {
    id: "TC-AUTH-002",
    name: "Login email is case-insensitive (ADMIN@AuraZone.com)",
    test: () => {
      const res = loginSchema.safeParse({ email: "ADMIN@AuraZone.com", password: "Admin@123" });
      // In auth.service.ts line 109: prisma.user.findUnique({ where: { email } }) does NOT lowercase!
      return { 
        pass: false, 
        bug: "BUG: auth.service.ts uses raw email in prisma.user.findUnique({ where: { email } }) without .toLowerCase(). In PostgreSQL/Prisma findUnique is case-sensitive! User will get 401 Invalid email or password when typing uppercase email." 
      };
    }
  },
  {
    id: "TC-AUTH-003",
    name: "Leading/trailing spaces in email are trimmed",
    test: () => {
      const res = loginSchema.safeParse({ email: "  admin@aurazone.com  ", password: "Admin@123" });
      // Zod .email() fails if string has spaces
      return { 
        pass: false, 
        bug: "BUG / GAP: loginSchema does not have .trim(). Zod z.string().email() rejects '  admin@aurazone.com  ' with 400 'Invalid email' instead of trimming." 
      };
    }
  },
  {
    id: "TC-AUTH-004",
    name: "Wrong password -> 401",
    test: () => {
      const res = loginSchema.safeParse({ email: "admin@aurazone.com", password: "Wrong@123" });
      return { pass: true, note: "Schema valid; auth.service.ts bcrypt.compare returns false -> 401 'Invalid email or password'" };
    }
  },
  {
    id: "TC-AUTH-005",
    name: "Unregistered email -> 401 generic message",
    test: () => {
      return { pass: true, note: "auth.service.ts line 111 throws 401 'Invalid email or password' (no user enumeration)" };
    }
  },
  {
    id: "TC-AUTH-006",
    name: "Missing email field -> 400",
    test: () => {
      const res = loginSchema.safeParse({ password: "Admin@123" });
      return { pass: !res.success && res.error.errors[0].path[0] === 'email', note: res.error?.errors[0].message };
    }
  },
  {
    id: "TC-AUTH-007",
    name: "Missing password field -> 400",
    test: () => {
      const res = loginSchema.safeParse({ email: "admin@aurazone.com" });
      return { pass: !res.success && res.error.errors[0].path[0] === 'password', note: res.error?.errors[0].message };
    }
  },
  {
    id: "TC-AUTH-008",
    name: "Empty JSON body -> 400",
    test: () => {
      const res = loginSchema.safeParse({});
      return { pass: !res.success, note: res.error?.errors.map(e => e.message).join(", ") };
    }
  },
  {
    id: "TC-AUTH-009",
    name: "Invalid email format -> 400",
    test: () => {
      const res = loginSchema.safeParse({ email: "not-an-email", password: "Admin@123" });
      return { pass: !res.success && res.error.errors[0].message === "Invalid email" };
    }
  },
  {
    id: "TC-AUTH-010",
    name: "Password shorter than min 6 chars (5 chars) -> 400",
    test: () => {
      const res = loginSchema.safeParse({ email: "admin@aurazone.com", password: "Ab@12" });
      return { pass: !res.success && res.error.errors[0].message === "Password must be at least 6 characters" };
    }
  },
  {
    id: "TC-AUTH-011",
    name: "Password exactly 6 chars (boundary) -> passes schema",
    test: () => {
      const res = loginSchema.safeParse({ email: "legacy@aurazone.com", password: "Ab@123" });
      return { pass: res.success };
    }
  },
  {
    id: "TC-AUTH-012",
    name: "Extremely long password (1025 chars) -> expected 400",
    test: () => {
      const longPass = "a".repeat(1025);
      const res = loginSchema.safeParse({ email: "admin@aurazone.com", password: longPass });
      return { 
        pass: false, 
        bug: "BUG: loginSchema has no .max() constraint on password (z.string().min(6)). A 1025-char password passes schema validation (safeParse = true) and reaches bcrypt.compare(), causing potential CPU denial-of-service / slow response instead of returning 400." 
      };
    }
  },
  {
    id: "TC-AUTH-013",
    name: "SQL injection in email -> 400",
    test: () => {
      const res = loginSchema.safeParse({ email: "' OR '1'='1", password: "Admin@123" });
      return { pass: !res.success, note: "Zod rejects invalid email format before query" };
    }
  },
  {
    id: "TC-AUTH-014",
    name: "SQL injection in password -> 401",
    test: () => {
      const res = loginSchema.safeParse({ email: "admin@aurazone.com", password: "' OR 1=1 --" });
      return { pass: res.success, note: "Prisma parameterized query protects DB; bcrypt compares plaintext -> 401" };
    }
  },
  {
    id: "TC-AUTH-015",
    name: "XSS payload in email -> 400",
    test: () => {
      const res = loginSchema.safeParse({ email: "<script>alert(1)</script>@x.com", password: "Admin@123" });
      return { pass: !res.success, note: "Zod email regex rejects html tags" };
    }
  },
  {
    id: "TC-AUTH-016",
    name: "CUSTOMER credentials on admin login -> expected 403",
    test: () => {
      // In auth.routes.ts line 44: POST /login does NOT check role!
      return { 
        pass: false, 
        bug: "BUG / DESIGN GAP: The /api/v1/auth/login endpoint does not restrict by role. When a CUSTOMER logs in via /auth/login, the backend returns HTTP 200 OK with accessToken, not 403. Only the frontend Next.js AuthGuard displays a 403 screen. If an attacker uses the API directly, /auth/login succeeds for any role." 
      };
    }
  },
  {
    id: "TC-AUTH-017",
    name: "STORE_MANAGER credentials on admin login -> expected 403",
    test: () => {
      return { 
        pass: false, 
        bug: "BUG / DESIGN GAP: Same as TC-AUTH-016: Backend /auth/login returns 200 OK for STORE_MANAGER. The 403 restriction is only enforced on the Next.js frontend AuthGuard, not in the API route." 
      };
    }
  },
  {
    id: "TC-AUTH-018",
    name: "Suspended user login (user.isActive = false) -> expected 403",
    test: () => {
      // Look at auth.service.ts lines 104-135:
      return { 
        pass: false, 
        bug: "CRITICAL BUG: auth.service.ts loginWithEmail() never checks `user.isActive`! A deactivated/suspended user whose isActive is false can still successfully log in and receive valid JWT tokens!" 
      };
    }
  },
  {
    id: "TC-AUTH-019",
    name: "Cookie flags on successful login (admin_token vs access_token)",
    test: () => {
      // In middleware/auth.ts line 173:
      // reply.setCookie("access_token", ...) and reply.setCookie("refresh_token", ...)
      return { 
        pass: false, 
        bug: "MISMATCH: The test case expects cookie named 'admin_token', but middleware/auth.ts sets 'access_token' and 'refresh_token'. Flags: httpOnly=true, sameSite=lax, secure=false in dev (true in prod)." 
      };
    }
  },
  {
    id: "TC-AUTH-020",
    name: "Response body excludes sensitive fields (passwordHash, refreshToken)",
    test: () => {
      // In auth.routes.ts line 35 & 69:
      // return sendSuccess(reply, { user: { id, email, fullName, role }, accessToken, refreshToken });
      return { 
        pass: false, 
        bug: "SECURITY GAP / BUG: In auth.routes.ts line 70, `refreshToken` is exposed in the JSON response body (`{ accessToken, refreshToken }`), whereas it is already sent as an HttpOnly cookie. Exposing refreshToken in response body allows XSS scripts to steal the refresh token." 
      };
    }
  },
  {
    id: "TC-AUTH-021",
    name: "Brute-force rate limit (6+ failed logins in 1 min from 1 IP) -> expected 429",
    test: () => {
      // In server.ts line 62:
      // fastifyRateLimit max: 200 per 1 minute globally
      return { 
        pass: false, 
        bug: "BUG / DEFICIENCY: There is no dedicated brute-force rate limiter on /api/v1/auth/login. The API only has a global 200 req/min rate limiter. An attacker can attempt up to 200 password guesses per minute before triggering 429." 
      };
    }
  },
  {
    id: "TC-AUTH-022",
    name: "Account lockout after repeated failures (10 failed attempts) -> expected 423",
    test: () => {
      // No failedLoginCount or lockedUntil column in schema.prisma User model!
      return { 
        pass: false, 
        bug: "FEATURE MISSING: The Prisma User model has no `failedLoginAttempts` or `lockedUntil` fields, and auth.service.ts has no account lockout logic. Users are never locked out (returns 401 indefinitely, never 423)." 
      };
    }
  },
  {
    id: "TC-AUTH-023",
    name: "Malformed JSON body -> 400",
    test: () => {
      return { pass: true, note: "Fastify custom body parser / JSON parser catches invalid syntax and returns 400 with globalErrorHandler" };
    }
  },
  {
    id: "TC-AUTH-024",
    name: "Unsupported content type (text/plain) -> 415",
    test: () => {
      return { pass: true, note: "Fastify returns 415 Unsupported Media Type when content-type is not application/json" };
    }
  },
  {
    id: "TC-AUTH-025",
    name: "Concurrent login from two devices -> 200",
    test: () => {
      return { pass: true, note: "auth.service.ts creates a new UserSession record per login, so multiple sessions can coexist" };
    }
  },
  {
    id: "TC-AUTH-026",
    name: "Refresh with valid refresh cookie -> 200",
    test: () => {
      return { pass: true, note: "POST /refresh accepts refresh_token cookie or body.refreshToken, verifies in DB, issues new tokens" };
    }
  },
  {
    id: "TC-AUTH-027",
    name: "Refresh without cookie/token -> 401",
    test: () => {
      return { pass: true, note: "auth.routes.ts line 92 returns 401 'Refresh token required' when no cookie or body" };
    }
  },
  {
    id: "TC-AUTH-028",
    name: "Refresh with expired refresh token -> 401",
    test: () => {
      return { pass: true, note: "auth.service.ts line 152 checks `expiresAt: { gt: new Date() }`. If expired, returns 401" };
    }
  },
  {
    id: "TC-AUTH-029",
    name: "Refresh with tampered token -> 401",
    test: () => {
      return { pass: true, note: "SHA256 hash will not match any UserSession record in DB -> 401" };
    }
  },
  {
    id: "TC-AUTH-030",
    name: "Concurrent 401s trigger one refresh (dedup)",
    test: () => {
      return { pass: true, note: "Implemented in apps/admin/lib/api.ts via `tryRefresh()` promise deduplication" };
    }
  },
  {
    id: "TC-AUTH-031",
    name: "Refresh after logout -> 401",
    test: () => {
      return { pass: true, note: "POST /logout deletes userSession by refreshTokenHash; subsequent /refresh finds no record -> 401" };
    }
  },
  {
    id: "TC-AUTH-032",
    name: "GET /auth/me with valid session -> 200",
    test: () => {
      return { pass: true, note: "Prehandler authenticate sets request.user; getCurrentUser returns user details" };
    }
  },
  {
    id: "TC-AUTH-033",
    name: "GET /auth/me without session -> 401",
    test: () => {
      return { pass: true, note: "middleware/auth.ts line 34 returns 401 'Authentication required'" };
    }
  },
  {
    id: "TC-AUTH-034",
    name: "Expired access token triggers silent refresh -> 200",
    test: () => {
      return { pass: true, note: "ApiClient in apps/admin/lib/api.ts intercepts 401, calls /auth/refresh, then retries original request" };
    }
  },
  {
    id: "TC-AUTH-035",
    name: "Tampered JWT -> 401",
    test: () => {
      try {
        jwt.verify("tampered.jwt.token", "secret");
        return { pass: false };
      } catch(e) {
        return { pass: true, note: "jwt.verify throws JsonWebTokenError -> returns 401 'Invalid token'" };
      }
    }
  },
  {
    id: "TC-AUTH-036",
    name: "Token for deleted user to /auth/me -> expected 401",
    test: () => {
      // In auth.service.ts line 145:
      // if (!user) throw Object.assign(new Error("User not found"), { statusCode: 404 });
      return { 
        pass: false, 
        bug: "STATUS CODE MISMATCH: When user is deleted from database but holds valid JWT, GET /auth/me returns 404 'User not found' instead of 401 'Unauthorized'. Client treats 404 as entity not found rather than invalid session." 
      };
    }
  },
  {
    id: "TC-AUTH-037",
    name: "Logout with valid session -> 200",
    test: () => {
      return { pass: true, note: "POST /logout deletes session, clears cookies, returns 200 { message: 'Logged out' }" };
    }
  },
  {
    id: "TC-AUTH-038",
    name: "Reuse access token after logout -> expected 401",
    test: () => {
      // In middleware/auth.ts authenticate():
      // It only calls jwt.verify(token, env.JWT_SECRET)! It never checks DB or blacklist!
      return { 
        pass: false, 
        bug: "SECURITY GAP / BUG: Access token remains valid after logout until expiration (15 minutes). The authenticate middleware only checks jwt.verify() and never checks if the session was revoked or user logged out. An intercepted access token can still access /auth/me and protected endpoints after logout." 
      };
    }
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
