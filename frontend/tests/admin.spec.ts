import { test, expect } from "@playwright/test";

test.describe("Admin Portal (Authenticated)", () => {
  const adminUsername = process.env.TEST_ADMIN_USERNAME;
  const adminPassword = process.env.TEST_ADMIN_PASSWORD;

  test.beforeEach(async () => {
    // Critical Safeguard: Never use invented credentials or modify production database.
    // Tests requiring authentication are safely skipped if TEST_ADMIN_USERNAME is not provided.
    test.skip(
      !adminUsername || !adminPassword,
      "Safe test credentials not configured in environment (TEST_ADMIN_USERNAME / TEST_ADMIN_PASSWORD)."
    );
  });

  test("Admin dashboard loads after valid test authentication", async ({ page }) => {
    await page.goto("/admin-portal/login");
    await page.locator('input[type="text"]').fill(adminUsername!);
    await page.locator('input[type="password"]').fill(adminPassword!);
    await page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i }).click();

    await expect(page).toHaveURL(/\/admin-portal$/);
    await expect(page.getByText(/Dashboard Stats|EWA Management Portal/i)).toBeVisible();
  });

  test("Admin navigation works", async ({ page }) => {
    await page.goto("/admin-portal/login");
    await page.locator('input[type="text"]').fill(adminUsername!);
    await page.locator('input[type="password"]').fill(adminPassword!);
    await page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i }).click();

    await expect(page).toHaveURL(/\/admin-portal$/);

    // Navigate to students
    await page.getByRole("link", { name: /Student Management/i }).click();
    await expect(page).toHaveURL(/\/admin-portal\/students/);

    // Navigate to enrollments
    await page.getByRole("link", { name: /Course Enrollments/i }).click();
    await expect(page).toHaveURL(/\/admin-portal\/enrollments/);
  });

  test("Enquiries page loads", async ({ page }) => {
    await page.goto("/admin-portal/login");
    await page.locator('input[type="text"]').fill(adminUsername!);
    await page.locator('input[type="password"]').fill(adminPassword!);
    await page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i }).click();

    await page.goto("/admin-portal/enquiries");
    await expect(page).toHaveURL(/\/admin-portal\/enquiries/);
    await expect(page.getByText(/Enquiries|Contact & Demo Requests/i)).toBeVisible();
  });

  test("Course management page loads", async ({ page }) => {
    await page.goto("/admin-portal/login");
    await page.locator('input[type="text"]').fill(adminUsername!);
    await page.locator('input[type="password"]').fill(adminPassword!);
    await page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i }).click();

    await page.goto("/admin-portal/courses");
    await expect(page).toHaveURL(/\/admin-portal\/courses/);
    await expect(page.getByText(/Course Management/i)).toBeVisible();
  });

  test("Review moderation page loads", async ({ page }) => {
    await page.goto("/admin-portal/login");
    await page.locator('input[type="text"]').fill(adminUsername!);
    await page.locator('input[type="password"]').fill(adminPassword!);
    await page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i }).click();

    await page.goto("/admin-portal/reviews");
    await expect(page).toHaveURL(/\/admin-portal\/reviews/);
    await expect(page.getByText(/Review Moderation/i)).toBeVisible();
  });

  test("Gallery management page loads", async ({ page }) => {
    await page.goto("/admin-portal/login");
    await page.locator('input[type="text"]').fill(adminUsername!);
    await page.locator('input[type="password"]').fill(adminPassword!);
    await page.getByRole("button", { name: /Authorize & Enter Portal|Sign In/i }).click();

    await page.goto("/admin-portal/gallery");
    await expect(page).toHaveURL(/\/admin-portal\/gallery/);
    await expect(page.getByText(/Gallery Management/i)).toBeVisible();
  });
});

