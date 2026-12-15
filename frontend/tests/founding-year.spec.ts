import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Reads the same single source of truth the pages render from, so this
// test fails if a placeholder leaks or Home/About/Footer drift apart.
const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "src", "lib", "academyInfo.js"), "utf-8");
function readConstant(name: string): string {
  const match = source.match(new RegExp(`${name}\\s*=\\s*"([^"]+)"`));
  if (!match) throw new Error(`${name} not found in src/lib/academyInfo.js`);
  return match[1];
}
const ACADEMY_FOUNDED_YEAR = readConstant("ACADEMY_FOUNDED_YEAR");
const ACADEMY_TRAINING_SINCE = readConstant("ACADEMY_TRAINING_SINCE");

test.describe("Founding dates consistency (Home, About, Footer)", () => {
  test("constants hold real values, not placeholders", async () => {
    expect(ACADEMY_FOUNDED_YEAR).not.toBe("YEAR_HERE");
    expect(ACADEMY_TRAINING_SINCE).not.toBe("YEAR_HERE");
    expect(ACADEMY_FOUNDED_YEAR).toMatch(/^\d{4}$/);
  });

  test("no rendered page shows the YEAR_HERE placeholder", async ({ page }) => {
    for (const path of ["/", "/about"]) {
      await page.goto(path);
      await expect(page.locator("body")).toContainText("English World Academy", { timeout: 15000 });
      const text = await page.locator("body").innerText();
      expect(text, `${path} must not contain YEAR_HERE`).not.toContain("YEAR_HERE");
    }
  });

  test("Home and Footer use training-since; About uses founded year", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toContainText(ACADEMY_TRAINING_SINCE);
    await expect(page.locator("body")).toContainText(`since ${ACADEMY_TRAINING_SINCE}`);

    await page.goto("/about");
    await expect(page.locator("body")).toContainText(`founded in ${ACADEMY_FOUNDED_YEAR}`);
  });
});
