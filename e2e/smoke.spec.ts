import { expect, test } from "@playwright/test";

test("landing page explains SmartSpend and the claim demo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /SmartSpend/i }).first()).toBeVisible();
});

test("login and register pages render", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /log in|sign in/i })).toBeVisible();
  await page.goto("/register");
  await expect(page.getByRole("button", { name: /create|register|sign up/i })).toBeVisible();
});

test("dashboard redirects anonymous users to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);
});
