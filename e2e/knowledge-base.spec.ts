import { expect, test } from "@playwright/test";

test("finds a sample article by search and shows its linked tickets", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("link", { name: "Knowledge base" }).click();
  await expect(page.getByRole("heading", { name: "Knowledge base" })).toBeVisible();
  await expect(page.getByText(/^1[5-9] articles$/)).toBeVisible();

  await page.getByRole("searchbox", { name: "Search articles" }).fill("DKIM");
  await expect(page).toHaveURL(/q=DKIM/);
  await page.getByRole("link", { name: /Emails going to spam/ }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Emails going to spam" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Linked tickets" })).toBeVisible();
  await expect(page.locator(".linked-ticket").first()).toHaveAttribute("href", /\/tickets\/\d+$/);
});

test("writes an article and edits it, and both are kept after a refresh", async ({ page }) => {
  await page.goto("/articles");
  await page.getByRole("link", { name: "New article" }).click();
  await page.getByLabel("Title").fill("Resetting the kitchen screen");
  await page.getByLabel("Category").selectOption("Online ordering");
  await page.getByLabel("Article", { exact: true }).fill("Hold the power button for ten seconds.\n\n1. Unplug it\n2. Plug it back in");
  await page.getByRole("button", { name: "Save article" }).click();

  await expect(page).toHaveURL(/\/articles\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Resetting the kitchen screen" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Plug it back in" })).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Title").fill("Restarting the kitchen screen");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Restarting the kitchen screen" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Restarting the kitchen screen" })).toBeVisible();
  await page.goto("/articles?q=kitchen%20screen");
  await expect(page.getByRole("link", { name: /Restarting the kitchen screen/ })).toBeVisible();
});
