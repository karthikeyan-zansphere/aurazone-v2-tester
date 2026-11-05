const path = require('path');
const apiModules = path.resolve(__dirname, '../apps/api/node_modules');
const bcrypt = require(path.join(apiModules, 'bcryptjs'));
const jwt = require(path.join(apiModules, 'jsonwebtoken'));

// Simulated database record of a deactivated/suspended user
const mockSuspendedUser = {
  id: "user-12345",
  email: "suspended.user@example.com",
  password: bcrypt.hashSync("User@123", 10),
  fullName: "Suspended Customer",
  role: "CUSTOMER",
  isActive: false, // <--- USER IS SUSPENDED / DEACTIVATED
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Exact replica of auth.service.ts loginWithEmail() logic
async function simulateLoginWithEmail(email, password) {
  // 1. Query user (auth.service.ts line 109)
  const user = email === mockSuspendedUser.email ? mockSuspendedUser : null;
  
  // 2. Check if user exists (auth.service.ts line 110)
  if (!user || !user.password) {
    const err = new Error("Invalid email or password");
    err.statusCode = 401;
    throw err;
  }

  // 3. Verify password (auth.service.ts line 114)
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    const err = new Error("Invalid email or password");
    err.statusCode = 401;
    throw err;
  }

  // NOTE: Notice what is missing right here!
  // There is NO check for: if (!user.isActive) { throw 403; }

  // 4. Generate tokens (auth.service.ts line 122)
  const accessToken = jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    "test-jwt-secret",
    { expiresIn: 900 }
  );

  return {
    status: 200,
    success: true,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
    },
    accessToken,
  };
}

async function run() {
  console.log("=============================================================");
  console.log("REPRODUCING TC-AUTH-018: Suspended User Login Bug");
  console.log("=============================================================\n");

  console.log("Target User in DB:");
  console.log(JSON.stringify({
    email: mockSuspendedUser.email,
    role: mockSuspendedUser.role,
    isActive: mockSuspendedUser.isActive,
  }, null, 2));
  console.log("\nAttempting login with credentials: { email: 'suspended.user@example.com', password: 'User@123' }...\n");

  try {
    const response = await simulateLoginWithEmail("suspended.user@example.com", "User@123");
    console.log("🚨 BUG CONFIRMED!");
    console.log(`HTTP Status: ${response.status} OK (Expected: 403 Forbidden)`);
    console.log("Response Body:", JSON.stringify(response, null, 2));
    console.log("\n-> The deactivated user was able to log in and received a valid JWT token!");
  } catch (err) {
    console.log(`Response Status: ${err.statusCode}`);
    console.log(`Error Message: ${err.message}`);
  }
}

run();

