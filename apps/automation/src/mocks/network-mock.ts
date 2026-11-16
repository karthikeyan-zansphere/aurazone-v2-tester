import { type Page, type Route } from "@playwright/test";
import {
  mockProducts,
  mockCategories,
  mockStores,
  mockStorefront,
  mockCustomerUser,
  mockSuperAdminUser,
  mockStoreManagerUser,
  mockCart,
  mockEmptyCart,
  mockOrders,
  mockCustomerAddresses,
  mockAdminMetrics,
} from "./mock-data.js";

export interface MockOptions {
  emptyCart?: boolean;
  emptyProducts?: boolean;
  simulate500?: boolean;
  authenticated?: boolean;
  latencyMs?: number;
}

export class NetworkMockHelper {
  /**
   * Helper to respond with JSON and optional simulated latency
   */
  private static async jsonResponse(route: Route, data: any, status = 200, latencyMs = 0) {
    if (latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, latencyMs));
    }
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(data),
    });
  }

  /**
   * Sets up complete network mocking for the Customer Storefront website.
   * Intercepts all /api/v1 calls so no requests hit PostgreSQL.
   */
  public static async mockCustomerSite(page: Page, options: MockOptions = {}): Promise<void> {
    const latency = options.latencyMs || 0;

    // Simulate 500 server error scenario (e.g. TC-AZ-152, TC-AZ-204)
    if (options.simulate500) {
      await page.route("**/api/v1/**", async (route) => {
        await this.jsonResponse(route, { success: false, message: "Internal Server Error" }, 500);
      });
      return;
    }

    // 1. Storefront CMS & Navigation
    await page.route("**/api/v1/storefront**", async (route) => {
      await this.jsonResponse(route, { success: true, data: mockStorefront }, 200, latency);
    });

    await page.route("**/api/v1/stores**", async (route) => {
      await this.jsonResponse(route, { success: true, data: mockStores }, 200, latency);
    });

    await page.route("**/api/v1/categories**", async (route) => {
      await this.jsonResponse(route, { success: true, data: mockCategories }, 200, latency);
    });

    await page.route("**/api/v1/orders/coupons/storefront**", async (route) => {
      await this.jsonResponse(route, { success: true, data: [] }, 200, latency);
    });

    // 2. Product Search & Filter Query (used by /products page)
    await page.route("**/api/v1/products/search**", async (route) => {
      if (options.emptyProducts) {
        await this.jsonResponse(
          route,
          { success: true, data: { products: [], total: 0, facets: { brands: [] } } },
          200,
          latency
        );
        return;
      }

      const urlObj = new URL(route.request().url());
      const q = (urlObj.searchParams.get("q") || "").toLowerCase().trim();
      const catId = urlObj.searchParams.get("categoryId");
      const inStockOnly = urlObj.searchParams.get("inStock") === "true";

      let filtered = [...mockProducts];

      if (q) {
        filtered = filtered.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.slug.toLowerCase().includes(q)
        );
      }

      if (catId) {
        filtered = filtered.filter((p) => p.categoryId === catId);
      }

      if (inStockOnly) {
        filtered = filtered.filter((p) => p.stockQuantity > 0);
      }

      await this.jsonResponse(
        route,
        {
          success: true,
          data: {
            products: filtered,
            total: filtered.length,
            facets: {
              brands: [
                { name: "AuraRun", count: 1 },
                { name: "Aura Basics", count: 1 },
                { name: "DenimCo", count: 1 },
              ],
            },
          },
        },
        200,
        latency
      );
    });

    // 3. Product Sub-resources & Single Product Details
    await page.route("**/api/v1/products/*/related**", async (route) => {
      await this.jsonResponse(route, { success: true, data: [] }, 200, latency);
    });

    await page.route("**/api/v1/products/*/reviews**", async (route) => {
      await this.jsonResponse(route, { success: true, data: [] }, 200, latency);
    });

    await page.route("**/api/v1/sessions**", async (route) => {
      await this.jsonResponse(
        route,
        {
          success: true,
          data: { sessionId: "mock-session-id", guestId: "mock-guest-id" },
        },
        200,
        latency
      );
    });

    await page.route("**/api/v1/products**", async (route) => {
      const url = route.request().url();
      
      // Single product details (by slug or ID)
      if (url.match(/\/products\/[^?]+/)) {
        const pathPart = url.split("/products/")[1].split("?")[0];
        if (pathPart && pathPart !== "search") {
          const found = mockProducts.find((p) => p.slug === pathPart || p.id === pathPart);
          if (found) {
            await this.jsonResponse(route, { success: true, data: found }, 200, latency);
            return;
          } else {
            await this.jsonResponse(route, { success: false, message: "Product not found" }, 404, latency);
            return;
          }
        }
      }

      // Product list query
      const products = options.emptyProducts ? [] : mockProducts;
      await this.jsonResponse(
        route,
        {
          success: true,
          data: {
            products,
            items: products,
          },
          meta: { page: 1, limit: 20, total: products.length, totalPages: 1 },
        },
        200,
        latency
      );
    });

    // 3. Customer Authentication & Profile
    let currentUser = options.authenticated ? { ...mockCustomerUser } : null;

    await page.route("**/api/v1/auth/me**", async (route) => {
      if (currentUser) {
        await this.jsonResponse(route, { success: true, data: { user: currentUser } }, 200, latency);
      } else {
        await this.jsonResponse(route, { success: false, message: "Unauthorized" }, 401, latency);
      }
    });

    await page.route("**/api/v1/auth/login**", async (route) => {
      try {
        const body = route.request().postDataJSON() || {};
        const email = (body.email || "").trim().toLowerCase();
        const password = body.password || "";

        if (!email || !password) {
          await this.jsonResponse(route, { success: false, message: "Email and password are required" }, 400, latency);
          return;
        }

        if (password === "wrongpassword" || email.includes("wrong") || email.includes("unregistered")) {
          await this.jsonResponse(route, { success: false, message: "Invalid email or password" }, 401, latency);
          return;
        }

        currentUser = {
          ...mockCustomerUser,
          email,
        };

        await this.jsonResponse(
          route,
          {
            success: true,
            data: {
              accessToken: "mock-customer-jwt-token",
              user: currentUser,
            },
          },
          200,
          latency
        );
      } catch {
        currentUser = { ...mockCustomerUser };
        await this.jsonResponse(
          route,
          {
            success: true,
            data: {
              accessToken: "mock-customer-jwt-token",
              user: currentUser,
            },
          },
          200,
          latency
        );
      }
    });

    await page.route("**/api/v1/auth/signup**", async (route) => {
      try {
        const body = route.request().postDataJSON() || {};
        const email = (body.email || "").trim().toLowerCase();
        const fullName = body.fullName || "New Customer";

        if (!email || !body.password) {
          await this.jsonResponse(route, { success: false, message: "Email and password are required" }, 400, latency);
          return;
        }

        if (email.includes("existing") || email === "arjun.patel@example.com") {
          await this.jsonResponse(route, { success: false, message: "Email already registered" }, 409, latency);
          return;
        }

        currentUser = {
          ...mockCustomerUser,
          id: `cust-${Date.now()}`,
          email,
          fullName,
        };

        await this.jsonResponse(
          route,
          {
            success: true,
            data: { user: currentUser },
            message: "Account registered successfully",
          },
          201,
          latency
        );
      } catch {
        await this.jsonResponse(
          route,
          {
            success: true,
            data: { user: mockCustomerUser },
            message: "Account registered successfully",
          },
          201,
          latency
        );
      }
    });

    await page.route("**/api/v1/auth/logout**", async (route) => {
      currentUser = null;
      await this.jsonResponse(route, { success: true, message: "Logged out successfully" }, 200, latency);
    });

    await page.route("**/api/v1/users/profile**", async (route) => {
      const method = route.request().method();
      if (options.simulate500) {
        await this.jsonResponse(route, { success: false, message: "Internal server error" }, 500, latency);
        return;
      }

      if (method === "GET") {
        await this.jsonResponse(route, { success: true, data: currentUser || mockCustomerUser }, 200, latency);
      } else {
        try {
          const body = route.request().postDataJSON() || {};
          if (body.fullName !== undefined) {
            if (!body.fullName.trim()) {
              await this.jsonResponse(route, { success: false, message: "Full name cannot be empty" }, 400, latency);
              return;
            }
            if (currentUser) currentUser.fullName = body.fullName;
          }
          await this.jsonResponse(
            route,
            { success: true, data: currentUser || mockCustomerUser, message: "Profile updated successfully" },
            200,
            latency
          );
        } catch {
          await this.jsonResponse(
            route,
            { success: true, data: currentUser || mockCustomerUser, message: "Profile updated successfully" },
            200,
            latency
          );
        }
      }
    });

    await page.route("**/api/v1/users/change-password**", async (route) => {
      await this.jsonResponse(route, { success: true, message: "Password updated successfully" }, 200, latency);
    });

    // 4. Shopping Cart (Stateful In-Memory Mock)
    let cartState = JSON.parse(JSON.stringify(options.emptyCart ? mockEmptyCart : mockCart));

    await page.route("**/api/v1/cart**", async (route) => {
      const method = route.request().method();
      const url = route.request().url();

      if (method === "GET") {
        await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
        return;
      }

      if (method === "POST") {
        try {
          const body = route.request().postDataJSON() || {};
          const variantId = body.variantId || "var-1";
          const qty = Number(body.quantity || 1);
          const matchedProd = mockProducts.find((p) => p.variants?.some((v) => v.id === variantId)) || mockProducts[0];
          const matchedVar = matchedProd.variants?.find((v) => v.id === variantId) || matchedProd.variants[0];

          const existingItem = cartState.items.find((i: any) => i.variantId === variantId);
          if (existingItem) {
            existingItem.quantity += qty;
            existingItem.totalPrice = Number(existingItem.unitPrice) * existingItem.quantity;
          } else {
            cartState.items.push({
              id: `item-mock-${Date.now()}`,
              cartId: cartState.id,
              productId: matchedProd.id,
              product: matchedProd,
              variantId: matchedVar.id,
              variant: {
                ...matchedVar,
                product: matchedProd,
              },
              quantity: qty,
              unitPrice: Number(matchedVar.price),
              totalPrice: Number(matchedVar.price) * qty,
              isAvailable: true,
            });
          }

          cartState.subtotal = cartState.items.reduce((acc: number, item: any) => acc + Number(item.totalPrice), 0);
          cartState.total = cartState.subtotal;
          cartState.itemCount = cartState.items.length;
          cartState.totalQuantity = cartState.items.reduce((acc: number, item: any) => acc + item.quantity, 0);
          cartState.canCheckout = cartState.items.length > 0;
          await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
        } catch {
          await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
        }
        return;
      }

      if (method === "PATCH") {
        try {
          const body = route.request().postDataJSON() || {};
          const itemId = url.split("/cart/")[1]?.split("?")[0];
          const target = cartState.items.find((i: any) => i.id === itemId);
          if (target && body.quantity !== undefined) {
            target.quantity = body.quantity;
            target.totalPrice = Number(target.unitPrice) * target.quantity;
          }
          cartState.subtotal = cartState.items.reduce((acc: number, item: any) => acc + Number(item.totalPrice), 0);
          cartState.total = cartState.subtotal;
          cartState.itemCount = cartState.items.length;
          cartState.totalQuantity = cartState.items.reduce((acc: number, item: any) => acc + item.quantity, 0);
          await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
        } catch {
          await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
        }
        return;
      }

      if (method === "DELETE") {
        const itemId = url.split("/cart/")[1]?.split("?")[0];
        if (itemId) {
          cartState.items = cartState.items.filter((i: any) => i.id !== itemId);
        } else {
          cartState.items = [];
        }
        cartState.subtotal = cartState.items.reduce((acc: number, item: any) => acc + Number(item.totalPrice), 0);
        cartState.total = cartState.subtotal;
        cartState.itemCount = cartState.items.length;
        cartState.totalQuantity = cartState.items.reduce((acc: number, item: any) => acc + item.quantity, 0);
        cartState.canCheckout = cartState.items.length > 0;
        await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
        return;
      }

      await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
    });

    await page.route("**/api/v1/cart/items**", async (route) => {
      await this.jsonResponse(route, { success: true, data: cartState }, 200, latency);
    });

    // 5. Checkout, Addresses & Orders
    await page.route("**/api/v1/users/addresses**", async (route) => {
      await this.jsonResponse(route, { success: true, data: mockCustomerAddresses }, 200, latency);
    });

    await page.route("**/api/v1/orders**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();

      if (method === "POST") {
        // Clear cart upon order placement
        cartState = {
          items: [],
          itemCount: 0,
          totalQuantity: 0,
          subtotal: 0,
          hasUnavailableItems: false,
          canCheckout: false,
        };

        await this.jsonResponse(
          route,
          {
            success: true,
            data: mockOrders[0],
            message: "Order placed successfully",
          },
          201,
          latency
        );
        return;
      }

      // Order tracking details & lookup
      if (url.includes("/orders/track")) {
        if (url.includes("/lookup")) {
          await this.jsonResponse(route, { success: true, data: { trackingToken: mockOrders[0].trackingToken } }, 200, latency);
          return;
        }
        await this.jsonResponse(route, { success: true, data: mockOrders[0] }, 200, latency);
        return;
      }

      // Single order detail
      if (url.match(/\/orders\/[^?]+/)) {
        const pathPart = url.split("/orders/")[1].split("?")[0];
        if (pathPart && pathPart !== "track") {
          const found = mockOrders.find((o) => o.id === pathPart);
          if (found) {
            await this.jsonResponse(route, { success: true, data: found }, 200, latency);
            return;
          } else {
            await this.jsonResponse(route, { success: false, message: "Order not found" }, 404, latency);
            return;
          }
        }
      }

      await this.jsonResponse(route, { success: true, data: mockOrders }, 200, latency);
    });

    await page.route("**/api/v1/payments/create**", async (route) => {
      await this.jsonResponse(
        route,
        {
          success: true,
          data: {
            keyId: "rzp_test_mock",
            amount: 349900,
            currency: "INR",
            orderNumber: "AZ-2026-MOCK-001",
            razorpayOrderId: "order_mock_rzp_1",
          },
        },
        200,
        latency
      );
    });

    await page.route("**/api/v1/payments/verify**", async (route) => {
      await this.jsonResponse(route, { success: true, message: "Payment verified successfully" }, 200, latency);
    });
  }

  /**
   * Sets up complete network mocking for the Admin Panel portal.
   * Intercepts all administrative API calls so no data mutations touch PostgreSQL.
   */
  public static async mockAdminPanel(page: Page, options: MockOptions = {}): Promise<void> {
    const latency = options.latencyMs || 0;

    // 1. Admin Authentication
    await page.route("**/api/v1/auth/login**", async (route) => {
      await this.jsonResponse(
        route,
        {
          success: true,
          data: {
            accessToken: "mock-admin-jwt-token",
            user: mockSuperAdminUser,
          },
        },
        200,
        latency
      );
    });

    // 2. Admin Dashboard Metrics
    await page.route("**/api/v1/admin/dashboard**", async (route) => {
      await this.jsonResponse(route, { success: true, data: mockAdminMetrics }, 200, latency);
    });

    // 3. Products Management
    await page.route("**/api/v1/admin/products**", async (route) => {
      const method = route.request().method();
      if (method === "POST") {
        await this.jsonResponse(
          route,
          { success: true, data: mockProducts[0], message: "Product created successfully" },
          201,
          latency
        );
      } else {
        await this.jsonResponse(
          route,
          { success: true, data: { products: mockProducts, total: mockProducts.length } },
          200,
          latency
        );
      }
    });

    await page.route("**/api/v1/admin/products/*", async (route) => {
      const method = route.request().method();
      if (method === "DELETE") {
        await this.jsonResponse(route, { success: true, message: "Product deleted" }, 200, latency);
      } else {
        await this.jsonResponse(route, { success: true, data: mockProducts[0] }, 200, latency);
      }
    });

    // 4. Categories Management
    await page.route("**/api/v1/admin/categories**", async (route) => {
      const method = route.request().method();
      if (method === "POST") {
        await this.jsonResponse(route, { success: true, data: mockCategories[0] }, 201, latency);
      } else {
        await this.jsonResponse(route, { success: true, data: mockCategories }, 200, latency);
      }
    });

    // 5. Orders Management
    await page.route("**/api/v1/admin/orders**", async (route) => {
      await this.jsonResponse(
        route,
        { success: true, data: { orders: mockOrders, total: mockOrders.length } },
        200,
        latency
      );
    });

    await page.route("**/api/v1/admin/orders/*/status", async (route) => {
      await this.jsonResponse(route, { success: true, message: "Order status updated" }, 200, latency);
    });

    // 6. Admin User Management
    await page.route("**/api/v1/admin/users**", async (route) => {
      const method = route.request().method();
      if (method === "POST") {
        await this.jsonResponse(
          route,
          { success: true, data: mockStoreManagerUser, message: "Admin user created" },
          201,
          latency
        );
      } else {
        await this.jsonResponse(
          route,
          { success: true, data: [mockSuperAdminUser, mockStoreManagerUser] },
          200,
          latency
        );
      }
    });
  }
}

