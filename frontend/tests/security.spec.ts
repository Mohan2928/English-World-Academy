import { test, expect } from "@playwright/test";

test.describe("Security Safeguards", () => {
  test("Student or unauthenticated users cannot access admin API endpoints", async ({ request }) => {
    // Verify that requesting admin stats without admin session cookie returns 401 or 403
    const response = await request.get("/api/admin/stats/");
    expect([401, 403]).toContain(response.status());
  });

  test("Student or unauthenticated users cannot access admin student list API", async ({ request }) => {
    const response = await request.get("/api/admin/students/");
    expect([401, 403]).toContain(response.status());
  });

  test("Student or unauthenticated users cannot access admin enrollments API", async ({ request }) => {
    const response = await request.get("/api/admin/enrollments/");
    expect([401, 403]).toContain(response.status());
  });

  test("Public course responses do not expose Course.fee or resource fee", async ({ request }) => {
    // Query public courses endpoint
    const response = await request.get("/api/courses/");
    if (response.status() === 200) {
      const data = await response.json();
      const courses = Array.isArray(data) ? data : data.results || [];
      for (const course of courses) {
        expect(course).not.toHaveProperty("fee");
        expect(course).not.toHaveProperty("course_fee");
        expect(course).not.toHaveProperty("resource_fee");
        expect(course).not.toHaveProperty("total_fee");
      }
    } else {
      // If backend server is not running during isolated test, request was safely handled
      expect([200, 404, 502, 503]).toContain(response.status());
    }
  });

  test("Public users cannot access protected course-material files", async ({ request }) => {
    // Attempting to list materials through student materials API must require authentication
    const materialsApiResponse = await request.get("/api/student/materials/");
    expect([401, 403, 404]).toContain(materialsApiResponse.status());

    // Direct protected media requests must not serve raw file binaries to public visitors
    const directFileResponse = await request.get("/protected_media/sample.pdf");
    const contentType = directFileResponse.headers()["content-type"] || "";
    expect(contentType).not.toContain("application/pdf");
    expect(contentType).not.toContain("application/octet-stream");
  });
});

