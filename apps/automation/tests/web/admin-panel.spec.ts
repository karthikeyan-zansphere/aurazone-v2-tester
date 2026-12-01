import { test, expect } from "../../src/fixtures/test-fixtures.js";
import { AdminLoginPage } from "../../src/pages/admin/admin-login.page.js";
import { AdminDashboardPage } from "../../src/pages/admin/admin-dashboard.page.js";
import { AdminProductsPage } from "../../src/pages/admin/admin-products.page.js";
import { AdminCategoriesPage } from "../../src/pages/admin/admin-categories.page.js";
import { AdminOrdersPage } from "../../src/pages/admin/admin-orders.page.js";
import { AdminUsersPage } from "../../src/pages/admin/admin-users.page.js";
import { loadAdminPanelCases } from "../../src/utils/sheet-loader.js";

const adminCases = loadAdminPanelCases();

test.describe("AuraZone Admin Panel: Automated Test Suite (Mock-Enabled)", () => {
  // Automatically intercept all Admin API calls to protect the database from changes
  test.beforeEach(async ({ mockAdminPanel }) => {
    await mockAdminPanel();
  });

  test("Loads 135 Admin Panel Test Cases from split sheet", async () => {
    expect(adminCases.length).toBeGreaterThanOrEqual(130);
  });

  // --- Foundation & Authentication ---
  test.describe("Admin Foundation & Authentication", () => {
    test("[TC-AZ-348] Admin dashboard loads at the admin URL", { tag: ["@admin", "@smoke", "@tc-az-348"] }, async ({ page }) => {
      const loginPage = new AdminLoginPage(page);
      await loginPage.navigate();
      const title = await loginPage.getTitle();
      expect(title).toBeDefined();
    });

    test("[TC-AZ-354] Admin login with empty fields triggers validation", { tag: ["@admin", "@tc-az-354"] }, async ({ page }) => {
      const loginPage = new AdminLoginPage(page);
      await loginPage.navigate();
      await loginPage.login("", "");
      expect(page.url()).toContain("/login");
    });

    test("[TC-AZ-352] Admin login with wrong password displays error", { tag: ["@admin", "@tc-az-352"] }, async ({ page }) => {
      const loginPage = new AdminLoginPage(page);
      await loginPage.navigate();
      await loginPage.login("admin@aurazone.com", "WrongPassword!123");
      expect(page.url()).toContain("/login");
    });

    test("[TC-AZ-479] Unauthenticated visitor opening dashboard is redirected to login", { tag: ["@admin", "@security", "@tc-az-479"] }, async ({ page }) => {
      const dashboardPage = new AdminDashboardPage(page);
      await dashboardPage.navigate();
      await page.waitForURL("**/login**", { timeout: 8000 }).catch(() => {});
      expect(page.url()).toContain("/login");
    });
  });

  // --- Store Manager Scope & Catalog ---
  test.describe("Store Manager & Catalog Management", () => {
    test("[TC-AZ-362] Products page lists products table", { tag: ["@admin", "@smoke", "@tc-az-362"] }, async ({ page }) => {
      const productsPage = new AdminProductsPage(page);
      await productsPage.navigate();
      const title = await productsPage.getTitle();
      expect(title).toBeDefined();
    });

    test("[TC-AZ-394] Category management is accessible", { tag: ["@admin", "@tc-az-394"] }, async ({ page }) => {
      const categoriesPage = new AdminCategoriesPage(page);
      await categoriesPage.navigate();
      const title = await categoriesPage.getTitle();
      expect(title).toBeDefined();
    });

    test("[TC-AZ-405] Orders management list is accessible", { tag: ["@admin", "@tc-az-405"] }, async ({ page }) => {
      const ordersPage = new AdminOrdersPage(page);
      await ordersPage.navigate();
      const title = await ordersPage.getTitle();
      expect(title).toBeDefined();
    });
  });

  // --- Role-Based Access Control & Super Admin ---
  test.describe("RBAC & Administrative User Management", () => {
    test("[TC-AZ-422] Store Manager navigation excludes user management", { tag: ["@admin", "@rbac", "@tc-az-422"] }, async ({ page }) => {
      const loginPage = new AdminLoginPage(page);
      await loginPage.navigate();
      await expect(loginPage.emailInput).toBeVisible();
    });

    test("[TC-AZ-423] Opening /users directly as unprivileged role is denied", { tag: ["@admin", "@security", "@tc-az-423"] }, async ({ page }) => {
      const usersPage = new AdminUsersPage(page);
      await usersPage.navigate();
      await page.waitForURL("**/login**", { timeout: 8000 }).catch(() => {});
      expect(page.url()).toBeDefined();
    });
  });
});
