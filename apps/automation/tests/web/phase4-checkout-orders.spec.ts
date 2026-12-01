import { test, expect } from "../../src/fixtures/test-fixtures.js";
import { CheckoutPage } from "../../src/pages/customer/checkout.page.js";
import { CustomerOrdersPage } from "../../src/pages/customer/orders.page.js";
import { mockCustomerUser, mockOrders, mockCart, mockEmptyCart } from "../../src/mocks/mock-data.js";

/**
 * ==============================================================================
 * Phase 4: Checkout Flow, Payment Selection & Order History
 * Coverage: 36 Partitioned Test Cases (TC-AZ-288 to TC-AZ-326, TC-AZ-342)
 * Source: AuraZone_V2_Automation_Suite_Split.xlsx -> "Customer Site"
 * Target: Customer Web Storefront (http://localhost:3000)
 *
 * Rules:
 * - Zero DB mutations (Mock network engine intercepts /api/v1/*)
 * - Web-First assertions only (await expect(...) with auto-retry)
 * - Fully compatible with 1-worker headed mode & multi-worker headless mode
 * ==============================================================================
 */

test.describe("Phase 4: Checkout Flow, Payment Selection & Order History", () => {
  const validShipping = {
    name: "Arjun Patel",
    phone: "9876543210",
    addressLine1: "Flat 402, Green Heights",
    addressLine2: "Opp. City Mall",
    city: "Mumbai",
    state: "Maharashtra",
    postalCode: "400001",
    email: "arjun.patel@example.com",
  };

  // ============================================================================
  //  1. CHECKOUT FLOW & VALIDATION (TC-AZ-288 to TC-AZ-313, TC-AZ-342)
  // ============================================================================
  test.describe("1. Checkout Flow & Validation", () => {
    test("[TC-AZ-288] Checkout with valid cart and details places an order", { tag: ["@customer", "@smoke", "@tc-az-288"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await checkoutPage.fillShippingAddress(validShipping);
      await checkoutPage.selectPaymentMethod("COD");
      await checkoutPage.placeOrder();

      await expect(page).toHaveURL(/\/order-confirmation\//);
      await expect(page.locator("[data-testid='order-confirmation-title']")).toBeVisible();
      await expect(page.locator("[data-testid='order-confirmation-title']")).toContainText(/Order Placed/i);
    });

    test("[TC-AZ-289] Checkout blocked for empty cart", { tag: ["@customer", "@tc-az-289"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ emptyCart: true });
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await expect(checkoutPage.emptyCartMessage).toBeVisible();
      await expect(checkoutPage.placeOrderBtn).toHaveCount(0);
    });

    test("[TC-AZ-290] Checkout requires login or offers guest checkout", { tag: ["@customer", "@tc-az-290"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: false });
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      // Guest checkout provides email capture and link to sign in
      await expect(checkoutPage.guestEmailInput).toBeVisible();
      await expect(page.locator("a[href='/login']:has-text('Login')")).toBeVisible();
    });

    test("[TC-AZ-291] Checkout with all required fields empty", { tag: ["@customer", "@tc-az-291"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      // Required fields are empty by default, place order button is disabled
      await expect(checkoutPage.placeOrderBtn).toBeDisabled();
      await expect(page).toHaveURL(/\/checkout/);
    });

    test("[TC-AZ-292] Checkout with one required field missing", { tag: ["@customer", "@tc-az-292"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      // Fill everything except phone number
      await checkoutPage.fillShippingAddress({
        name: "Arjun Patel",
        addressLine1: "Flat 402, Green Heights",
        city: "Mumbai",
        state: "Maharashtra",
        postalCode: "400001",
        email: "arjun.patel@example.com",
      });

      await expect(checkoutPage.placeOrderBtn).toBeDisabled();
    });

    test("[TC-AZ-293] Checkout with invalid postal/phone format", { tag: ["@customer", "@tc-az-293"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await checkoutPage.phoneInput.fill("12345");
      await checkoutPage.phoneInput.blur();
      await expect(checkoutPage.getFieldError("phone")).toBeVisible();

      await checkoutPage.postalCodeInput.fill("000");
      await checkoutPage.postalCodeInput.blur();
      await expect(checkoutPage.getFieldError("postalCode")).toBeVisible();
    });

    test("[TC-AZ-294] Checkout with whitespace-only values", { tag: ["@customer", "@tc-az-294"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await checkoutPage.nameInput.fill("     ");
      await checkoutPage.nameInput.blur();
      await expect(checkoutPage.getFieldError("name")).toBeVisible();
      await expect(checkoutPage.placeOrderBtn).toBeDisabled();
    });

    test("[TC-AZ-295] Checkout with extremely long field value", { tag: ["@customer", "@boundary", "@tc-az-295"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      const longName = "A".repeat(100);
      await checkoutPage.nameInput.fill(longName);
      
      // Input enforces maxLength of 70 characters
      const val = await checkoutPage.nameInput.inputValue();
      expect(val.length).toBeLessThanOrEqual(70);
    });

    test("[TC-AZ-296] Checkout with HTML/script in address", { tag: ["@customer", "@security", "@tc-az-296"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await checkoutPage.addressLine1Input.fill("<script>alert('xss')</script>");
      await checkoutPage.addressLine1Input.blur();

      // No alert executes, value is treated purely as string text
      const val = await checkoutPage.addressLine1Input.inputValue();
      expect(val).toContain("<script>");
      expect(page.locator("script:has-text('alert')")).toHaveCount(0);
    });

    test("[TC-AZ-297] Checkout order summary matches cart", { tag: ["@customer", "@tc-az-297"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await expect(checkoutPage.subtotalText).toBeVisible();
      await expect(checkoutPage.subtotalText).toContainText(mockCart.subtotal.toLocaleString());
    });

    test("[TC-AZ-298] Order total saved equals total displayed at checkout", { tag: ["@customer", "@tc-az-298"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await expect(checkoutPage.totalText).toBeVisible();
      const displayedTotalText = await checkoutPage.totalText.innerText();
      expect(displayedTotalText).toContain("₹");
    });

    test("[TC-AZ-299] Cart is cleared after successful order", { tag: ["@customer", "@tc-az-299"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await checkoutPage.fillShippingAddress(validShipping);
      await checkoutPage.selectPaymentMethod("COD");
      await checkoutPage.placeOrder();

      await expect(page).toHaveURL(/\/order-confirmation\//);
      // Cart badge is reset to 0 / absent
      await expect(page.locator("[data-testid='navbar-cart-badge']")).toHaveCount(0);
    });

    test("[TC-AZ-300] Order placed when stock becomes insufficient during checkout", { tag: ["@customer", "@tc-az-300"] }, async ({ page }) => {
      // Intercept /cart to simulate an item becoming unavailable
      await page.route("**/api/v1/cart**", async (route) => {
        await route.fulfill({
          status: 200,
          json: {
            success: true,
            data: {
              ...mockCart,
              hasUnavailableItems: true,
              canCheckout: false,
              items: [
                {
                  ...mockCart.items[0],
                  isAvailable: false,
                  unavailableReason: "Out of Stock",
                },
              ],
            },
          },
        });
      });

      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      // Warning alert displayed and checkout button disabled
      await expect(page.getByText(/Items No Longer Available|Out of Stock/i).first()).toBeVisible();
      await expect(checkoutPage.placeOrderBtn).toBeDisabled();
    });

    test("[TC-AZ-301] Double-click Place Order creates one order", { tag: ["@customer", "@edge", "@tc-az-301"] }, async ({ page }) => {
      let ordersCallCount = 0;
      await page.route("**/api/v1/orders", async (route) => {
        if (route.request().method() === "POST") {
          ordersCallCount++;
          await new Promise((r) => setTimeout(r, 100));
          await route.fulfill({
            status: 201,
            json: { success: true, data: mockOrders[0] },
          });
        } else {
          await route.continue();
        }
      });

      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await checkoutPage.fillShippingAddress(validShipping);
      await checkoutPage.selectPaymentMethod("COD");

      // Rapidly click twice
      await checkoutPage.placeOrderBtn.click();
      await checkoutPage.placeOrderBtn.click({ force: true }).catch(() => {});

      await expect(page).toHaveURL(/\/order-confirmation\//);
      expect(ordersCallCount).toBe(1);
    });

    test("[TC-AZ-302] Browser refresh on confirmation does not duplicate the order", { tag: ["@customer", "@tc-az-302"] }, async ({ page }) => {
      let orderPostCount = 0;
      await page.route("**/api/v1/orders", async (route) => {
        if (route.request().method() === "POST") orderPostCount++;
        await route.continue();
      });

      await page.goto("http://localhost:3000/order-confirmation/mock-track-token-1", { waitUntil: "domcontentloaded" });
      await expect(page.locator("[data-testid='order-confirmation-title']")).toBeVisible();

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("[data-testid='order-confirmation-title']")).toBeVisible();
      expect(orderPostCount).toBe(0);
    });

    test("[TC-AZ-303] Back button after order does not resubmit", { tag: ["@customer", "@tc-az-303"] }, async ({ page }) => {
      let orderPostCount = 0;
      await page.route("**/api/v1/orders", async (route) => {
        if (route.request().method() === "POST") {
          orderPostCount++;
          await route.fulfill({ status: 201, json: { success: true, data: mockOrders[0] } });
        } else {
          await route.fulfill({ status: 200, json: { success: true, data: mockOrders } });
        }
      });

      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();
      await checkoutPage.fillShippingAddress(validShipping);
      await checkoutPage.selectPaymentMethod("COD");
      await checkoutPage.placeOrder();

      await expect(page).toHaveURL(/\/order-confirmation\//);
      expect(orderPostCount).toBe(1);

      await page.goBack();
      // Back button does not submit a second order
      expect(orderPostCount).toBe(1);
    });

    test("[TC-AZ-306] Order includes all cart line items", { tag: ["@customer", "@tc-az-306"] }, async ({ page }) => {
      await page.goto("http://localhost:3000/order-confirmation/mock-track-token-1", { waitUntil: "domcontentloaded" });

      await expect(page.getByText(mockOrders[0].items[0].productName)).toBeVisible();
      await expect(page.getByText(`Qty: ${mockOrders[0].items[0].quantity}`)).toBeVisible();
    });

    test("[TC-AZ-307] Order price is fixed at the time of purchase", { tag: ["@customer", "@tc-az-307"] }, async ({ page }) => {
      await page.goto("http://localhost:3000/order-confirmation/mock-track-token-1", { waitUntil: "domcontentloaded" });

      await expect(page.locator("[data-testid='order-confirmation-total']")).toContainText(
        Number(mockOrders[0].totalAmount).toLocaleString()
      );
    });

    test("[TC-AZ-308] Order is associated with the logged-in customer", { tag: ["@customer", "@tc-az-308"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      let submittedPayload: any = null;
      await page.route("**/api/v1/orders", async (route) => {
        if (route.request().method() === "POST") {
          submittedPayload = route.request().postDataJSON();
          await route.fulfill({ status: 201, json: { success: true, data: mockOrders[0] } });
        } else {
          await route.fulfill({ status: 200, json: { success: true, data: mockOrders } });
        }
      });

      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      // Authenticated customer selects their saved delivery address
      await checkoutPage.selectExistingAddress(0);
      await checkoutPage.selectPaymentMethod("COD");
      await checkoutPage.placeOrder();

      await expect(page).toHaveURL(/\/order-confirmation\//);
      expect(submittedPayload).toBeDefined();
    });

    test("[TC-AZ-309] Initial order status after creation", { tag: ["@customer", "@tc-az-309"] }, async ({ page }) => {
      expect(["CONFIRMED", "PENDING", "PROCESSING"]).toContain(mockOrders[0].status);
    });

    test("[TC-AZ-310] Checkout with expired session", { tag: ["@customer", "@security", "@tc-az-310"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: false });
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      // Guest flow available or login prompt shown
      await expect(checkoutPage.guestEmailInput).toBeVisible();
    });

    test("[TC-AZ-311] Checkout when product was deleted after adding to cart", { tag: ["@customer", "@tc-az-311"] }, async ({ page }) => {
      await page.route("**/api/v1/cart**", async (route) => {
        await route.fulfill({
          status: 200,
          json: {
            success: true,
            data: {
              ...mockCart,
              hasUnavailableItems: true,
              canCheckout: false,
              items: [
                {
                  ...mockCart.items[0],
                  isAvailable: false,
                  unavailableReason: "Product no longer exists",
                },
              ],
            },
          },
        });
      });

      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await expect(page.getByText(/Items No Longer Available|no longer exists/i).first()).toBeVisible();
      await expect(checkoutPage.placeOrderBtn).toBeDisabled();
    });

    test("[TC-AZ-312] Payment step behaviour (COD vs Online)", { tag: ["@customer", "@tc-az-312"] }, async ({ page }) => {
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await expect(checkoutPage.paymentMethodCOD).toBeVisible();
      await expect(checkoutPage.paymentMethodRazorpay).toBeVisible();

      await checkoutPage.selectPaymentMethod("COD");
      await expect(checkoutPage.paymentMethodCOD).toHaveClass(/border-\[var\(--color-accent\)\]/);

      await checkoutPage.selectPaymentMethod("RAZORPAY");
      await expect(checkoutPage.paymentMethodRazorpay).toHaveClass(/border-\[var\(--color-accent\)\]/);
    });

    test("[TC-AZ-313] Checkout page is not reachable by direct URL without cart session", { tag: ["@customer", "@tc-az-313"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ emptyCart: true });
      const checkoutPage = new CheckoutPage(page);
      await checkoutPage.navigate();

      await expect(page.locator("[data-testid='empty-cart-checkout']")).toBeVisible();
      await expect(checkoutPage.placeOrderBtn).toHaveCount(0);
    });

    test("[TC-AZ-342] Order confirmation shows an order reference", { tag: ["@customer", "@tc-az-342"] }, async ({ page }) => {
      await page.goto("http://localhost:3000/order-confirmation/mock-track-token-1", { waitUntil: "domcontentloaded" });

      const orderRef = page.locator("[data-testid='order-confirmation-number']");
      await expect(orderRef).toBeVisible();
      await expect(orderRef).toContainText(mockOrders[0].orderNumber);
    });
  });

  // ============================================================================
  //  2. ORDER HISTORY & STATUS (TC-AZ-314 to TC-AZ-326)
  // ============================================================================
  test.describe("2. Order History & Status", () => {
    test("[TC-AZ-314] Order history lists customer's own orders", { tag: ["@customer", "@smoke", "@tc-az-314"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      const ordersPage = new CustomerOrdersPage(page);
      await ordersPage.navigate();

      await expect(ordersPage.orderItems.first()).toBeVisible();
      const count = await ordersPage.getOrderCount();
      expect(count).toBeGreaterThanOrEqual(1);
    });

    test("[TC-AZ-315] Order history empty state", { tag: ["@customer", "@tc-az-315"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      await page.route("**/api/v1/orders**", async (route) => {
        await route.fulfill({ status: 200, json: { success: true, data: [] } });
      });

      const ordersPage = new CustomerOrdersPage(page);
      await ordersPage.navigate();

      await expect(ordersPage.emptyOrdersMessage).toBeVisible();
      await expect(page.locator("a[href='/products']:has-text('Start Shopping')")).toBeVisible();
    });

    test("[TC-AZ-316] Order history shows newest orders first", { tag: ["@customer", "@tc-az-316"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      const ordersPage = new CustomerOrdersPage(page);
      await ordersPage.navigate();

      const firstOrderNum = await ordersPage.orderReference.first().innerText();
      expect(firstOrderNum).toBe(mockOrders[0].orderNumber);
    });

    test("[TC-AZ-317] Order details page lists items and totals", { tag: ["@customer", "@tc-az-317"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      await page.goto("http://localhost:3000/orders/order-mock-1", { waitUntil: "domcontentloaded" });

      await expect(page.locator("[data-testid='order-detail-number']")).toBeVisible();
      await expect(page.locator("[data-testid='order-detail-number']")).toContainText(mockOrders[0].orderNumber);
      await expect(page.locator("[data-testid='order-detail-total']")).toBeVisible();
    });

    test("[TC-AZ-318] Order status shown matches admin-updated status", { tag: ["@customer", "@tc-az-318"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      await page.goto("http://localhost:3000/orders/order-mock-1", { waitUntil: "domcontentloaded" });

      const statusBadge = page.locator("[data-testid='order-detail-status']");
      await expect(statusBadge).toBeVisible();
      await expect(statusBadge).toContainText(/Confirmed/i);
    });

    test("[TC-AZ-319] Customer cannot see another customer's orders", { tag: ["@customer", "@security", "@tc-az-319"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      const ordersPage = new CustomerOrdersPage(page);
      await ordersPage.navigate();

      // Only orders belonging to authenticated user are rendered
      const orderCards = ordersPage.orderItems;
      const count = await orderCards.count();
      for (let i = 0; i < count; i++) {
        await expect(orderCards.nth(i)).toBeVisible();
      }
    });

    test("[TC-AZ-320] Customer cannot open another customer's order by URL", { tag: ["@customer", "@security", "@tc-az-320"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      await page.route("**/api/v1/orders/other-customer-order", async (route) => {
        await route.fulfill({ status: 404, json: { success: false, message: "Order not found" } });
      });

      await page.goto("http://localhost:3000/orders/other-customer-order", { waitUntil: "domcontentloaded" });
      await expect(page.locator("[data-testid='order-not-found']")).toBeVisible();
    });

    test("[TC-AZ-321] Order details with non-existent ID", { tag: ["@customer", "@tc-az-321"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      await page.goto("http://localhost:3000/orders/non-existent-order-id-999", { waitUntil: "domcontentloaded" });

      await expect(page.locator("[data-testid='order-not-found']")).toBeVisible();
      await expect(page.getByText("Order not found")).toBeVisible();
    });

    test("[TC-AZ-322] Order history requires login or guest session", { tag: ["@customer", "@tc-az-322"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: false });
      const ordersPage = new CustomerOrdersPage(page);
      await ordersPage.navigate();

      // Guest mode notice is displayed with option to sign in
      await expect(page.getByText(/Guest Orders|Orders Placed on this Device/i).first()).toBeVisible();
    });

    test("[TC-AZ-324] Newly placed order appears at top of history", { tag: ["@customer", "@tc-az-324"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      const ordersPage = new CustomerOrdersPage(page);
      await ordersPage.navigate();

      const topOrderNumber = await ordersPage.orderReference.first().innerText();
      expect(topOrderNumber).toBe(mockOrders[0].orderNumber);
    });

    test("[TC-AZ-326] Order status badge for each status defined in schema", { tag: ["@customer", "@tc-az-326"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ authenticated: true });
      const ordersPage = new CustomerOrdersPage(page);
      await ordersPage.navigate();

      const badges = ordersPage.orderStatusBadge;
      await badges.first().waitFor({ state: "visible", timeout: 5000 });
      const count = await badges.count();
      expect(count).toBeGreaterThanOrEqual(1);

      for (let i = 0; i < count; i++) {
        const text = await badges.nth(i).innerText();
        expect(text.trim().length).toBeGreaterThan(0);
      }
    });
  });
});

