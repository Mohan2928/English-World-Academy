import { test, expect } from "@playwright/test";

test.describe("Legal Pages and Consent Acceptance", () => {
  test("Footer contains working links to Privacy Policy and Terms & Conditions", async ({ page }) => {
    await page.goto("http://localhost:5173/");

    // Check footer Privacy Policy link
    const privacyLink = page.locator("footer a[href='/privacy']").first();
    await expect(privacyLink).toBeVisible();
    await privacyLink.click();
    await expect(page).toHaveURL(/.*\/privacy/);
    await expect(page.locator("h1")).toContainText("Privacy Policy");

    // Return to home and check Terms link
    await page.goto("http://localhost:5173/");
    const termsLink = page.locator("footer a[href='/terms']").first();
    await expect(termsLink).toBeVisible();
    await termsLink.click();
    await expect(page).toHaveURL(/.*\/terms/);
    await expect(page.locator("h1")).toContainText("Terms & Conditions");
  });

  test("Privacy Policy page renders institutional details without error", async ({ page }) => {
    await page.goto("http://localhost:5173/privacy");
    await expect(page.locator("h1")).toContainText("Privacy Policy");
    await expect(page.locator("text=Dharwad").first()).toBeVisible();
    await expect(page.locator("text=Personal Information We Collect")).toBeVisible();
  });

  test("Terms & Conditions page renders offline admission and fee policy", async ({ page }) => {
    await page.goto("http://localhost:5173/terms");
    await expect(page.locator("h1")).toContainText("Terms & Conditions");
    await expect(page.locator("text=Admissions and fee collections are conducted strictly offline").first()).toBeVisible();
    await expect(page.locator("text=Dharwad").first()).toBeVisible();
  });

  test("Registration page transparently explains offline admission and links to legal policies", async ({ page }) => {
    await page.goto("http://localhost:5173/register");
    await expect(page.locator("h1")).toContainText("Student Admission & Registration");
    await expect(page.locator("text=Institutional Offline Admission Policy")).toBeVisible();
    await expect(page.locator("text=public online self-registration is disabled").first()).toBeVisible();

    // Verify it guides to portal login and contact
    await expect(page.locator("a[href='/login']").first()).toBeVisible();
    await expect(page.locator("a[href='/contact']").first()).toBeVisible();

    // Verify legal links
    await expect(page.locator("a[href='/terms']").first()).toBeVisible();
    await expect(page.locator("a[href='/privacy']").first()).toBeVisible();
  });

  test("First-login activation page renders mandatory terms agreement checkbox", async ({ page }) => {
    await page.goto("http://localhost:5173/change-password");
    const checkbox = page.locator("#agree_terms_activation");
    await expect(checkbox).toBeVisible();
    await expect(checkbox).not.toBeChecked();

    const termsLink = page.locator("label[for='agree_terms_activation'] a[href='/terms']");
    const privacyLink = page.locator("label[for='agree_terms_activation'] a[href='/privacy']");
    await expect(termsLink).toBeVisible();
    await expect(privacyLink).toBeVisible();
  });
});
