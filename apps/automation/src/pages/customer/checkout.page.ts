import { type Page, type Locator } from "@playwright/test";
import { BasePage } from "../base.page.js";

export class CheckoutPage extends BasePage {
  readonly guestEmailInput: Locator;
  readonly nameInput: Locator;
  readonly phoneInput: Locator;
  readonly addressLine1Input: Locator;
  readonly addressLine2Input: Locator;
  readonly cityInput: Locator;
  readonly stateInput: Locator;
  readonly postalCodeInput: Locator;
  readonly paymentMethodCOD: Locator;
  readonly paymentMethodRazorpay: Locator;
  readonly placeOrderBtn: Locator;
  readonly emptyCartMessage: Locator;
  readonly subtotalText: Locator;
  readonly totalText: Locator;

  constructor(page: Page) {
    super(page, "/checkout");
    this.guestEmailInput = page.locator("[data-testid='checkout-guest-email-input'], input[type='email']");
    this.nameInput = page.locator("[data-testid='checkout-name-input'], input[placeholder='Full Name']");
    this.phoneInput = page.locator("[data-testid='checkout-phone-input'], input[placeholder*='Phone']");
    this.addressLine1Input = page.locator("[data-testid='checkout-address1-input'], input[placeholder='Address Line 1']");
    this.addressLine2Input = page.locator("[data-testid='checkout-address2-input'], input[placeholder='Address Line 2 (Optional)']");
    this.cityInput = page.locator("[data-testid='checkout-city-input'], input[placeholder='City']");
    this.stateInput = page.locator("[data-testid='checkout-state-input'], input[placeholder='State']");
    this.postalCodeInput = page.locator("[data-testid='checkout-postal-input'], input[placeholder*='PIN']");
    this.paymentMethodCOD = page.locator("[data-testid='payment-method-cod'], button:has-text('Cash on Delivery')");
    this.paymentMethodRazorpay = page.locator("[data-testid='payment-method-razorpay'], button:has-text('Online Payment')");
    this.placeOrderBtn = page.locator("[data-testid='checkout-place-order-btn'], button:has-text('Place Order')");
    this.emptyCartMessage = page.locator("[data-testid='empty-cart-msg']");
    this.subtotalText = page.locator("[data-testid='checkout-subtotal']");
    this.totalText = page.locator("[data-testid='checkout-total']");
  }

  public override async navigate(): Promise<void> {
    await super.navigate();
    await this.page.waitForLoadState("networkidle").catch(() => {});
  }

  public getFieldError(field: string): Locator {
    return this.page.locator(`[data-testid='error-${field}']`);
  }

  public async selectExistingAddress(index: number = 0): Promise<void> {
    await this.page.locator(".space-y-2 button").nth(index).click();
  }

  public async fillShippingAddress(addr: {
    name?: string;
    phone?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    email?: string;
  }): Promise<void> {
    const addNewBtn = this.page.locator("button:has-text('+ Add New'), button:has-text('Add New')");
    if (await addNewBtn.isVisible().catch(() => false)) {
      await addNewBtn.click();
    }
    if (addr.email !== undefined && (await this.guestEmailInput.isVisible().catch(() => false))) {
      await this.guestEmailInput.fill(addr.email);
    }
    if (addr.name !== undefined) await this.nameInput.fill(addr.name);
    if (addr.phone !== undefined) await this.phoneInput.fill(addr.phone);
    if (addr.addressLine1 !== undefined) await this.addressLine1Input.fill(addr.addressLine1);
    if (addr.addressLine2 !== undefined) await this.addressLine2Input.fill(addr.addressLine2);
    if (addr.city !== undefined) await this.cityInput.fill(addr.city);
    if (addr.state !== undefined) await this.stateInput.fill(addr.state);
    if (addr.postalCode !== undefined) await this.postalCodeInput.fill(addr.postalCode);
  }

  public async selectPaymentMethod(method: "COD" | "RAZORPAY"): Promise<void> {
    if (method === "COD") {
      await this.paymentMethodCOD.click();
    } else {
      await this.paymentMethodRazorpay.click();
    }
  }

  public async placeOrder(): Promise<void> {
    await this.placeOrderBtn.click();
  }
}
