import { test, expect } from "@playwright/test";

test.describe("Public Website", () => {
  test("Homepage loads with branding, navigation and hero section", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/English World Academy/i);
    await expect(page.locator("nav")).toBeVisible();
    await expect(page.getByRole("link", { name: /English World Academy/i }).first()).toBeVisible();
  });

  test("Navigation links to public pages work", async ({ page }) => {
    await page.goto("/");

    // About link
    await page.locator("nav").getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);

    // Courses link
    await page.locator("nav").getByRole("link", { name: "Courses" }).click();
    await expect(page).toHaveURL(/\/courses$/);

    // Gallery link
    await page.locator("nav").getByRole("link", { name: "Gallery" }).click();
    await expect(page).toHaveURL(/\/gallery$/);

    // Contact link
    await page.locator("nav").getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveURL(/\/contact$/);
  });

  test("Courses page loads successfully", async ({ page }) => {
    await page.goto("/courses");
    await expect(page.locator("body")).toContainText(/Courses/i);
  });

  test("Gallery page loads successfully", async ({ page }) => {
    await page.goto("/gallery");
    await expect(page.locator("body")).toContainText(/Gallery/i);
  });

  test("Contact form displays correctly with required input fields", async ({ page }) => {
    await page.goto("/contact");

    const form = page.locator("form").first();
    await expect(form).toBeVisible();

    await expect(page.locator('input[name="full_name"]')).toBeVisible();
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="phone"]')).toBeVisible();
    await expect(page.locator('textarea[name="message"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /Send Message|Submit/i })).toBeVisible();
  });

  test("Demo request modal opens and closes properly", async ({ page }) => {
    await page.goto("/");

    // Click demo class button in header
    const demoButton = page.getByRole("button", { name: /Book Free Demo/i }).first();
    await expect(demoButton).toBeVisible();
    await demoButton.click();

    // Verify modal dialog appears
    const dialog = page.locator('div[role="dialog"]');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/Demo Class/i);

    // Close modal via close button
    const closeButton = dialog.getByRole("button", { name: /Close modal/i });
    await expect(closeButton).toBeVisible();
    await closeButton.click();

    // Verify modal is closed
    await expect(dialog).not.toBeVisible();
  });
});

