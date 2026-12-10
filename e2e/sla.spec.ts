import { expect, test } from "@playwright/test";

test("shows the time left on each SLA target and filters to breached tickets", async ({ page }) => {
  await page.goto("/tickets?status=New&status=Open&status=Waiting+on+customer");
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toBeVisible();
  const total = await rows.count();

  // Open tickets show the time left, and the sample data has some close to a target and some past one.
  await expect(page.locator("tbody .sla", { hasText: / left$/ }).first()).toBeVisible();
  await expect(page.locator('tbody .sla[data-state="close"]').first()).toBeVisible();
  await expect(page.locator('tbody .sla[data-state="breached"]').first()).toBeVisible();

  await page.getByRole("button", { name: "Breached" }).click();
  await expect(page).toHaveURL(/breached=1/);
  await expect.poll(() => rows.count()).toBeLessThan(total);
  const breachedRows = await rows.count();
  expect(breachedRows).toBeGreaterThan(0);
  await expect(rows.filter({ has: page.locator('.sla[data-state="breached"]') })).toHaveCount(breachedRows);

  await page.reload();
  await expect(page.getByRole("button", { name: "Breached" })).toHaveAttribute("aria-pressed", "true");
  await expect(rows).toHaveCount(breachedRows);
});

test("shows the SLA targets on a breached ticket's page", async ({ page }) => {
  await page.goto("/tickets?breached=1&status=New&status=Open");
  await page.locator("tbody tr").first().locator("td.col-subject").click();
  await expect(page).toHaveURL(/\/tickets\/\d+/);
  await expect(page.locator(".ticket-header").getByText("SLA breached")).toBeVisible();
  const card = page.getByRole("region", { name: "SLA targets" });
  await expect(card.getByText(/^First reply within/)).toBeVisible();
  await expect(card.getByText(/^Solve within/)).toBeVisible();
  await expect(card.locator('.sla[data-state="breached"]').first()).toBeVisible();
});
