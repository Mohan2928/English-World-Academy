import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test("Student login page loads correctly", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('input[type="email"], input[name="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign In/i })).toBeVisible();
  });

  test("Admin login page loads correctly with security notice", async ({ page }) => {
    await page.goto("/admin-portal/login");
    await expect(page.getByText(/Administrator Portal/i)).toBeVisible();
    await expect(page.locator('input[type="text"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i })).toBeVisible();
  });

  test("Empty login form validation works on student login", async ({ page }) => {
    await page.goto("/login");
    const emailInput = page.locator('input[type="email"], input[name="email"]');
    const submitBtn = page.getByRole("button", { name: /Sign In/i });

    // Submit empty form and verify HTML5 validation prevents submission
    await submitBtn.click();
    const isValid = await emailInput.evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test("Empty login form validation works on admin login", async ({ page }) => {
    await page.goto("/admin-portal/login");
    const usernameInput = page.locator('input[type="text"]');
    const submitBtn = page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i });

    // Submit empty form and verify HTML5 validity check
    await submitBtn.click();
    const isValid = await usernameInput.evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test("Unauthenticated users cannot access protected admin dashboard", async ({ page }) => {
    await page.goto("/admin-portal");
    // Verify redirect to admin login
    await expect(page).toHaveURL(/\/admin-portal\/login/);
  });

  test("Unauthenticated users cannot access protected admin student management", async ({ page }) => {
    await page.goto("/admin-portal/students");
    await expect(page).toHaveURL(/\/admin-portal\/login/);
  });

  test("Unauthenticated users cannot access protected admin enrollments", async ({ page }) => {
    await page.goto("/admin-portal/enrollments");
    await expect(page).toHaveURL(/\/admin-portal\/login/);
  });
});

