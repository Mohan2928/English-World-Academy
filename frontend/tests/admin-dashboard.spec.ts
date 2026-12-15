import { expect, test, type Page } from "@playwright/test";

const validStats = {
  total_students: 12,
  total_courses: 4,
  active_courses: 3,
  total_enrollments: 10,
  pending_enrollments: 2,
  approved_enrollments: 8,
  total_enquiries: 6,
  demo_enquiries: 2,
  general_enquiries: 4,
  pending_enquiries: 3,
  pending_reviews: 1,
  total_gallery_images: 5,
};

async function mockAdminDashboard(page: Page, dashboardResponse: unknown) {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body = {};

    if (path === "/api/auth/status/") {
      body = { authenticated: true, role: "admin" };
    } else if (path === "/api/admin/me/") {
      body = { username: "test-admin", is_superuser: false };
    } else if (path === "/api/admin/stats/") {
      body = dashboardResponse;
    } else if (path.startsWith("/api/admin/students/")) {
      body = { count: 0, results: [], next: null, previous: null };
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

test.describe("Admin dashboard", () => {
  test("metric cards are keyboard operable and navigate to their records", async ({ page }) => {
    await mockAdminDashboard(page, {
      stats: validStats,
      recent_enrollments: [],
      recent_enquiries: [],
    });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/admin-portal");
    await expect(page.getByRole("heading", { name: "Dashboard Statistics" })).toBeVisible();

    const studentsCard = page.getByRole("button", { name: /Registered Students/ });
    await studentsCard.focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/admin-portal\/students$/);
    expect(pageErrors).toEqual([]);
  });

  test("reports incomplete dashboard data with a retry instead of crashing", async ({ page }) => {
    await mockAdminDashboard(page, {
      stats: validStats,
      recent_enrollments: null,
      recent_enquiries: [],
    });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/admin-portal");

    await expect(
      page.getByText("Dashboard data is incomplete. Please refresh and try again.")
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry Fetching" })).toBeVisible();
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
});
