import { expect, test } from "@playwright/test";

test("Academy Assistant offers guided prompts and a clickable course link", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("ewa_welcome_enquiry_dismissed", "1");
  });

  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const body = url.pathname === "/api/assistant/chat/"
      ? {
          enabled: true,
          reply: "English World Academy currently lists public courses.",
          source: "course_list",
        }
      : [];

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  await page.goto("/privacy");
  await page.getByRole("button", { name: "Open Academy Assistant" }).click();

  const assistant = page.getByRole("dialog", { name: "English World Academy Visitor Assistant" });
  await expect(assistant).toBeVisible();
  await assistant.getByRole("button", { name: "Which courses do you offer?" }).click();
  await expect(assistant.getByRole("textbox", { name: "Ask the Academy Assistant" })).toHaveValue(
    "Which courses do you offer?"
  );
  await assistant.getByRole("button", { name: "Send" }).click();

  const coursesLink = assistant.getByRole("link", { name: "Browse Public Courses" });
  await expect(coursesLink).toBeVisible();
  await coursesLink.click();

  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.getByRole("dialog", { name: "English World Academy Visitor Assistant" })).toHaveCount(0);
});
