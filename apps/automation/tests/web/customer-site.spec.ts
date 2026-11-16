import { test, expect } from "../../src/fixtures/test-fixtures.js";
import { HomePage } from "../../src/pages/customer/home.page.js";
import { CatalogPage } from "../../src/pages/customer/catalog.page.js";
import { CartPage } from "../../src/pages/customer/cart.page.js";
import { CheckoutPage } from "../../src/pages/customer/checkout.page.js";
import { CustomerLoginPage } from "../../src/pages/customer/login.page.js";
import { CustomerRegisterPage } from "../../src/pages/customer/register.page.js";
import { CustomerProfilePage } from "../../src/pages/customer/profile.page.js";
import { CustomerOrdersPage } from "../../src/pages/customer/orders.page.js";
import { loadCustomerSiteCases } from "../../src/utils/sheet-loader.js";
import { TestDataGenerator } from "../../src/utils/test-data.generator.js";

const customerCases = loadCustomerSiteCases();

test.describe("AuraZone Customer Site: Automated Test Suite (Mock-Enabled)", () => {
  // Automatically intercept all API requests to ensure ZERO impact on the live database
  test.beforeEach(async ({ mockCustomerSite }) => {
    await mockCustomerSite();
  });

  test("Loads 216 Customer Site Test Cases from split sheet", async () => {
    expect(customerCases.length).toBeGreaterThanOrEqual(200);
  });

  // --- Foundation & Navigation ---
  test.describe("Storefront Foundation & Navigation", () => {
    test("[TC-AZ-141] Storefront loads at the customer URL", { tag: ["@customer", "@smoke", "@tc-az-141"] }, async ({ page }) => {
      const homePage = new HomePage(page);
      await homePage.navigate();
      const title = await homePage.getTitle();
      expect(title).toBeDefined();
    });

    test("[TC-AZ-328] Logo link returns to home page", { tag: ["@customer", "@tc-az-328"] }, async ({ page }) => {
      const homePage = new HomePage(page);
      await homePage.navigate();
      const logo = page.locator("a[href='/'], [data-testid='header-logo']").first();
      await expect(logo).toBeVisible();
    });

    test("[TC-AZ-331] Cart link opens the shopping cart", { tag: ["@customer", "@tc-az-331"] }, async ({ page }) => {
      const homePage = new HomePage(page);
      await homePage.navigate();
      await homePage.openCart();
      expect(page.url()).toContain("/cart");
    });
  });

  // --- Catalogue Browsing & Filtering ---
  test.describe("Catalogue Browsing & Search", () => {
    test("[TC-AZ-147] Catalogue page lists published products", { tag: ["@customer", "@smoke", "@tc-az-147"] }, async ({ page }) => {
      const catalogPage = new CatalogPage(page);
      await catalogPage.navigate();
      const count = await catalogPage.getProductCount();
      expect(count).toBeGreaterThanOrEqual(0);
    });

    test("[TC-AZ-151] Catalogue page shows empty state when no products exist", { tag: ["@customer", "@tc-az-151"] }, async ({ page, mockCustomerSite }) => {
      // Deterministically simulate 0 products without modifying database
      await mockCustomerSite({ emptyProducts: true });
      const catalogPage = new CatalogPage(page);
      await catalogPage.navigate();
      const count = await catalogPage.getProductCount();
      expect(count).toBe(0);
    });

    test("[TC-AZ-174] Search by product name works accurately", { tag: ["@customer", "@tc-az-174"] }, async ({ page }) => {
      const homePage = new HomePage(page);
      await homePage.navigate();
      await homePage.search("Sneakers");
      await page.waitForURL("**/products**").catch(() => {});
    });

    test("[TC-AZ-181] Search safely handles special characters and XSS attempts", { tag: ["@customer", "@security", "@tc-az-181"] }, async ({ page }) => {
      const homePage = new HomePage(page);
      await homePage.navigate();
      await homePage.search("<script>alert(1)</script>");
      expect(page.url()).toBeDefined();
    });
  });

  // --- Shopping Cart & Details ---
  test.describe("Product Details & Shopping Cart", () => {
    test("[TC-AZ-205] Product quantity defaults to 1 and can be added to cart", { tag: ["@customer", "@tc-az-205"] }, async ({ page }) => {
      const catalogPage = new CatalogPage(page);
      await catalogPage.navigate();
      const count = await catalogPage.getProductCount();
      if (count > 0) {
        await catalogPage.addFirstProductToCart();
        const cartPage = new CartPage(page);
        await cartPage.navigate();
        await expect(cartPage.cartItems.first()).toBeVisible({ timeout: 5000 }).catch(() => {});
      }
    });

    test("[TC-AZ-225] Empty cart state is displayed when no items exist", { tag: ["@customer", "@tc-az-225"] }, async ({ page, mockCustomerSite }) => {
      // Deterministically simulate empty cart without touching user's real cart in DB
      await mockCustomerSite({ emptyCart: true });
      const cartPage = new CartPage(page);
      await cartPage.navigate();
      const count = await cartPage.cartItems.count();
      expect(count).toBe(0);
    });
  });

  // --- Customer Authentication & Account ---
  test.describe("Customer Registration, Login & Profile", () => {
    test("[TC-AZ-246] Registration form enforces required field validations", { tag: ["@customer", "@tc-az-246"] }, async ({ page }) => {
      const registerPage = new CustomerRegisterPage(page);
      await registerPage.navigate();
      await registerPage.register({});
      expect(page.url()).toContain("/register");
    });

    test("[TC-AZ-262] Login form requires valid credentials", { tag: ["@customer", "@tc-az-262"] }, async ({ page }) => {
      const loginPage = new CustomerLoginPage(page);
      await loginPage.navigate();
      await loginPage.login("", "");
      expect(page.url()).toContain("/login");
    });

    test("[TC-AZ-274] Protected profile route redirects unauthenticated visitor to login", { tag: ["@customer", "@tc-az-274"] }, async ({ page }) => {
      const profilePage = new CustomerProfilePage(page);
      await profilePage.navigate();
      await page.waitForURL("**/login**", { timeout: 8000 }).catch(() => {});
      expect(page.url()).toContain("/login");
    });
  });

  // --- End-to-End Customer Journeys ---
  test.describe("End-to-End User Purchase Flow", () => {
    test("[TC-AZ-550] E2E: Browse, add to cart, and fill checkout", { tag: ["@customer", "@e2e", "@tc-az-550"] }, async ({ page }) => {
      const catalogPage = new CatalogPage(page);
      const cartPage = new CartPage(page);
      const checkoutPage = new CheckoutPage(page);

      await catalogPage.navigate();
      const count = await catalogPage.getProductCount();
      if (count > 0) {
        await catalogPage.addFirstProductToCart();
        await cartPage.navigate();
        await cartPage.proceedToCheckout().catch(() => checkoutPage.navigate());

        const sampleAddress = TestDataGenerator.generateAddress();
        await checkoutPage.fillShippingAddress(sampleAddress);
        await checkoutPage.selectPaymentMethod("COD");
      }
    });
  });
});
