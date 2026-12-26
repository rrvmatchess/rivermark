import { expect, test } from "@playwright/test";

test("reviews a sample patch and copies a brief", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Drop a patch/i })).toBeVisible();

  await page.getByRole("button", { name: /Auth guard removed/i }).click();
  await expect(page.getByRole("heading", { name: "Findings" })).toBeVisible();
  await expect(page.getByText("TLS verification disabled")).toBeVisible();
  await expect(page.getByText("src/auth/session.ts").first()).toBeVisible();

  await page.getByRole("button", { name: /Copy brief/i }).click();
  await expect(page.getByRole("button", { name: /Brief copied/i })).toBeVisible();
});

test("shows an error for non-diff text", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Patch text").fill("this is not a patch");
  await page.getByRole("button", { name: "Review patch" }).click();
  await expect(page.getByText(/No unified diff headers were found/i)).toBeVisible();
});
