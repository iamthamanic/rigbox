import { test, expect } from "@playwright/test";

test.describe("App", () => {
  test("dashboard loads", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible();
    await expect(page.getByText(/rigbox/i)).toBeVisible();
  });

  test("navigation to library", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /library/i }).click();
    await expect(page.getByText(/library/i)).toBeVisible();
  });
});
