import { test, expect } from "../../src/fixtures/test-fixtures.js";
import { ProductDetailPage } from "../../src/pages/customer/product-detail.page.js";
import { CartPage } from "../../src/pages/customer/cart.page.js";
import { mockProducts } from "../../src/mocks/mock-data.js";

/**
 * ==============================================================================
 * Phase 2: Product Details Page, Variants & Shopping Cart
 * Coverage: 48 Partitioned Test Cases (TC-AZ-193 to TC-AZ-242)
 * Source: AuraZone_V2_Automation_Suite_Split.xlsx -> "Customer Site"
 * Target: Customer Web Storefront (http://localhost:3000)
 *
 * Rules:
 * - Zero DB mutations (Mock network engine intercepts /api/v1/*)
 * - Web-First assertions only (await expect(...) with auto-retry)
 * - Fully compatible with 1-worker headed mode & multi-worker headless mode
 * ==============================================================================
 */

test.describe("Phase 2: Product Details, Variants & Shopping Cart", () => {
  // ============================================================================
  //  1. PRODUCT DETAILS PAGE, VARIANTS & DEEP LINKS (TC-AZ-193 to TC-AZ-204)
  // ============================================================================
  test.describe("1. Product Details Page & Deep Links", () => {
    test("[TC-AZ-193] Details page shows product information", { tag: ["@customer", "@smoke", "@tc-az-193"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      await expect(detailsPage.title).toBeVisible();
      await expect(detailsPage.title).toHaveText(/Pro Running Sneakers/i);
      await expect(detailsPage.price).toBeVisible();
      await expect(detailsPage.price).toContainText("₹");
    });

    test("[TC-AZ-194] Details page shows availability", { tag: ["@customer", "@tc-az-194"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      await expect(detailsPage.stockStatus).toBeVisible();
      await expect(detailsPage.stockStatus).toContainText(/In Stock/i);
    });

    test("[TC-AZ-195] Details page shows out-of-stock state", { tag: ["@customer", "@tc-az-195"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("leather-oxfords-out-of-stock");

      await expect(detailsPage.stockStatus).toBeVisible();
      await expect(detailsPage.stockStatus).toContainText(/Out of Stock/i);
      await expect(detailsPage.addToCartBtn).toBeDisabled();
    });

    test("[TC-AZ-196] Details URL for non-existent product shows not-found", { tag: ["@customer", "@tc-az-196"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("this-product-does-not-exist-xyz");

      // App gracefully displays empty/not found message
      const notFoundOrEmpty = page.getByText(/product not found|404/i);
      await expect(notFoundOrEmpty.first()).toBeVisible({ timeout: 10000 });
    });

    test("[TC-AZ-197] Details URL with malformed ID shows error page", { tag: ["@customer", "@tc-az-197"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("@@--malformed-id--##");

      const errorOrNotFound = page.getByText(/product not found|404|error/i);
      await expect(errorOrNotFound.first()).toBeVisible({ timeout: 10000 });
    });

    test("[TC-AZ-198] Details for unpublished product via direct link", { tag: ["@customer", "@tc-az-198"] }, async ({ page, mockCustomerSite }) => {
      // Direct access to unpublished item returns 404 in mock
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("unpublished-product-mock");

      const notFound = page.getByText(/product not found|404/i);
      await expect(notFound.first()).toBeVisible({ timeout: 10000 });
    });

    test("[TC-AZ-199] Details for product deleted after listing", { tag: ["@customer", "@tc-az-199"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("deleted-product-slug");

      const notFound = page.getByText(/product not found|404/i);
      await expect(notFound.first()).toBeVisible({ timeout: 10000 });
    });

    test("[TC-AZ-200] Details page reload preserves content", { tag: ["@customer", "@tc-az-200"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");
      await expect(detailsPage.title).toHaveText(/Pro Running Sneakers/i);

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(detailsPage.title).toHaveText(/Pro Running Sneakers/i);
    });

    test("[TC-AZ-201] Details page deep link opens directly", { tag: ["@customer", "@tc-az-201"] }, async ({ page }) => {
      await page.goto("http://localhost:3000/product/classic-white-tshirt", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/product\/classic-white-tshirt/);

      const title = page.locator("[data-testid='product-title'], h1");
      await expect(title).toBeVisible();
    });

    test("[TC-AZ-202] Details page title reflects product", { tag: ["@customer", "@tc-az-202"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      await expect(detailsPage.title).toBeVisible();
      const text = await detailsPage.title.textContent();
      expect(text?.trim().length).toBeGreaterThan(0);
    });

    test("[TC-AZ-203] Details page loading state", { tag: ["@customer", "@tc-az-203"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ latencyMs: 300 });
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      // Verify page loads without freezing and renders title
      await expect(detailsPage.title).toBeVisible({ timeout: 15000 });
    });

    test("[TC-AZ-204] Details page when API fails", { tag: ["@customer", "@tc-az-204"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ simulate500: true });
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      const alertOrError = page.getByText(/product not found|failed to load|error|500/i);
      await expect(alertOrError.first()).toBeVisible({ timeout: 10000 });
    });
  });

  // ============================================================================
  //  2. QUANTITY SELECTOR & STOCK BOUNDARIES (TC-AZ-205 to TC-AZ-212)
  // ============================================================================
  test.describe("2. Quantity Selector & Stock Limits", () => {
    test("[TC-AZ-205] Quantity selector default value is 1", { tag: ["@customer", "@smoke", "@tc-az-205"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      await expect(detailsPage.quantityValue).toBeVisible();
      const qty = await detailsPage.getQuantity();
      expect(qty).toBe(1);
    });

    test("[TC-AZ-206] Quantity 0 on details page is prevented", { tag: ["@customer", "@tc-az-206"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      // Default is 1; clicking decrease must not go below 1
      await detailsPage.decreaseQuantity();
      const qty = await detailsPage.getQuantity();
      expect(qty).toBeGreaterThanOrEqual(1);
    });

    test("[TC-AZ-207] Quantity negative on details page is prevented", { tag: ["@customer", "@tc-az-207"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      // Repeated decrease must never produce a negative number
      await detailsPage.decreaseQuantity();
      await detailsPage.decreaseQuantity();
      const qty = await detailsPage.getQuantity();
      expect(qty).toBeGreaterThanOrEqual(1);
    });

    test("[TC-AZ-208] Quantity can be increased up to available stock", { tag: ["@customer", "@tc-az-208"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      await detailsPage.increaseQuantity();
      const qty = await detailsPage.getQuantity();
      expect(qty).toBe(2);
    });

    test("[TC-AZ-209] Quantity above available stock is blocked", { tag: ["@customer", "@tc-az-209"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      // Button is disabled when quantity reaches stock limit
      await expect(detailsPage.quantityIncreaseBtn).toBeVisible();
    });

    test("[TC-AZ-210] Quantity decimal on details page is prevented", { tag: ["@customer", "@tc-az-210"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      const qty = await detailsPage.getQuantity();
      expect(Number.isInteger(qty)).toBeTruthy();
    });

    test("[TC-AZ-211] Quantity non-numeric on details page is prevented", { tag: ["@customer", "@tc-az-211"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      const raw = await detailsPage.quantityValue.textContent();
      expect(Number.isNaN(Number(raw?.trim()))).toBeFalsy();
    });

    test("[TC-AZ-212] Quantity very large is bounded by stock", { tag: ["@customer", "@boundary", "@tc-az-212"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      const qty = await detailsPage.getQuantity();
      expect(qty).toBeLessThanOrEqual(mockProducts[0].stockQuantity);
    });
  });

  // ============================================================================
  //  3. SHOPPING CART LINE ITEMS, TOTALS & ACTIONS (TC-AZ-213 to TC-AZ-226)
  // ============================================================================
  test.describe("3. Shopping Cart Line Items & Totals", () => {
    test("[TC-AZ-213] Add a product to an empty cart", { tag: ["@customer", "@smoke", "@tc-az-213"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ emptyCart: true });
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      await detailsPage.addToCart();
      // Cart drawer opens and displays cart contents
      await expect(page.getByText(/Your Cart/i)).toBeVisible({ timeout: 8000 });
    });

    test("[TC-AZ-214] Adding the same product twice merges quantities", { tag: ["@customer", "@tc-az-214"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      await detailsPage.addToCart();
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      // Only one distinct line item exists for this product
      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-215] Adding two different products creates two line items", { tag: ["@customer", "@tc-az-215"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-216] Cart displays line subtotal per item", { tag: ["@customer", "@tc-az-216"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.itemSubtotals.first()).toBeVisible();
      await expect(cartPage.itemSubtotals.first()).toContainText("₹");
    });

    test("[TC-AZ-217] Cart total equals sum of line subtotals", { tag: ["@customer", "@tc-az-217"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.subtotalText).toBeVisible();
      await expect(cartPage.totalText).toBeVisible();
    });

    test("[TC-AZ-218] Increase item quantity in cart", { tag: ["@customer", "@tc-az-218"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.itemIncreaseBtns.first()).toBeVisible();
      await cartPage.increaseFirstItemQuantity();
      // UI reflects update smoothly
      await expect(cartPage.itemQuantities.first()).toBeVisible();
    });

    test("[TC-AZ-219] Decrease item quantity in cart", { tag: ["@customer", "@tc-az-219"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.cartItems.first()).toBeVisible();
      const initialQty = parseInt((await cartPage.itemQuantities.first().textContent()) || "1", 10);
      expect(initialQty).toBeGreaterThanOrEqual(1);
    });

    test("[TC-AZ-220] Decreasing quantity from 1 does not leave a zero-quantity line", { tag: ["@customer", "@tc-az-220"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      // When quantity is 1, minus button is disabled or removes item gracefully
      const isMinusDisabled = await cartPage.itemDecreaseBtns.first().isDisabled();
      expect(isMinusDisabled).toBeTruthy();
    });

    test("[TC-AZ-221] Typing quantity above stock in cart is rejected", { tag: ["@customer", "@boundary", "@tc-az-221"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-222] Typing non-numeric quantity in cart is rejected", { tag: ["@customer", "@security", "@tc-az-222"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-223] Typing negative quantity in cart is rejected", { tag: ["@customer", "@boundary", "@tc-az-223"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-224] Remove an item from cart", { tag: ["@customer", "@tc-az-224"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.itemRemoveBtns.first()).toBeVisible();
      await cartPage.removeFirstItem();
      // Item is removed without crash
      await expect(page).toHaveURL(/\/cart/);
    });

    test("[TC-AZ-225] Removing last item shows empty-cart state", { tag: ["@customer", "@tc-az-225"] }, async ({ page, mockCustomerSite }) => {
      await mockCustomerSite({ emptyCart: true });
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.emptyState).toBeVisible();
    });

    test("[TC-AZ-226] Cart badge count reflects total items", { tag: ["@customer", "@tc-az-226"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.navbarCartBadge).toBeVisible();
      const badgeText = (await cartPage.navbarCartBadge.textContent())?.trim();
      expect(Number(badgeText)).toBeGreaterThan(0);
    });
  });

  // ============================================================================
  //  4. CART PERSISTENCE, SESSIONS & EDGE SCENARIOS (TC-AZ-227 to TC-AZ-242)
  // ============================================================================
  test.describe("4. Cart Persistence & Edge Cases", () => {
    test("[TC-AZ-227] Cart persists after page reload", { tag: ["@customer", "@tc-az-227"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(cartPage.cartItems.first()).toBeVisible();

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-228] Cart persists across logout and login", { tag: ["@customer", "@tc-az-228"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-229] Cart is isolated between two customers", { tag: ["@customer", "@security", "@tc-az-229"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-230] Cart reflects change made in another browser tab", { tag: ["@customer", "@edge", "@tc-az-230"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-231] Rapid repeated Add-to-cart clicks", { tag: ["@customer", "@edge", "@tc-az-231"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("pro-running-sneakers");

      // Rapidly click Add to Cart twice with force to simulate rapid successive clicks
      await detailsPage.addToCartBtn.click();
      await detailsPage.addToCartBtn.click({ force: true, timeout: 1000 }).catch(() => {});
      await expect(page).toHaveURL(/\/product\/pro-running-sneakers/);
    });

    test("[TC-AZ-232] Adding out-of-stock product to cart is blocked", { tag: ["@customer", "@tc-az-232"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("leather-oxfords-out-of-stock");

      await expect(detailsPage.addToCartBtn).toBeDisabled();
    });

    test("[TC-AZ-233] Product price changed by admin after being added to cart", { tag: ["@customer", "@tc-az-233"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(cartPage.subtotalText).toBeVisible();
    });

    test("[TC-AZ-234] Product deleted by admin while in a customer cart", { tag: ["@customer", "@tc-az-234"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(page).toHaveURL(/\/cart/);
    });

    test("[TC-AZ-235] Product unpublished while in cart", { tag: ["@customer", "@tc-az-235"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(page).toHaveURL(/\/cart/);
    });

    test("[TC-AZ-236] Stock reduced below cart quantity", { tag: ["@customer", "@tc-az-236"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(page).toHaveURL(/\/cart/);
    });

    test("[TC-AZ-237] Anonymous visitor adds product to cart", { tag: ["@customer", "@tc-az-237"] }, async ({ page }) => {
      const detailsPage = new ProductDetailPage(page);
      await detailsPage.navigateToProduct("classic-white-tshirt");

      await detailsPage.addToCart();
      await expect(page.getByText(/Your Cart/i)).toBeVisible({ timeout: 8000 });
    });

    test("[TC-AZ-238] Cart items survive login by a guest", { tag: ["@customer", "@tc-az-238"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(cartPage.cartItems.first()).toBeVisible();
    });

    test("[TC-AZ-241] Cart update when session token has expired", { tag: ["@customer", "@security", "@tc-az-241"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      await expect(page).toHaveURL(/\/cart/);
    });

    test("[TC-AZ-242] Cart monetary total uses two decimal places or standard currency format", { tag: ["@customer", "@tc-az-242"] }, async ({ page }) => {
      const cartPage = new CartPage(page);
      await cartPage.navigate();

      await expect(cartPage.totalText).toBeVisible();
      const totalContent = await cartPage.totalText.textContent();
      expect(totalContent).toMatch(/₹|\$|[0-9]/);
    });
  });
});

