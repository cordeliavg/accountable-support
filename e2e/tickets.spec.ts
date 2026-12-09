import { expect, test } from "@playwright/test";

test("lands on the ticket list with the sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await expect(page.getByText(/^1[45]\d tickets$/)).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(150);
});

test("finds tickets by search and filters, and keeps them after a refresh", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("searchbox", { name: "Search tickets" }).fill("Lantern");
  await expect(page).toHaveURL(/q=Lantern/);
  const orgCells = page.locator("tbody tr td:nth-child(4)");
  await expect(orgCells.first()).toHaveText("Lantern Hotels");
  await expect(orgCells.filter({ hasNotText: "Lantern Hotels" })).toHaveCount(0);

  await page.getByRole("button", { name: "Solved" }).click();
  await expect(page).toHaveURL(/status=Solved/);
  const statusCells = page.locator("tbody tr td:nth-child(6)");
  await expect(statusCells.filter({ hasNotText: "Solved" })).toHaveCount(0);
  await expect(statusCells.first()).toHaveText("Solved");

  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search tickets" })).toHaveValue("Lantern");
  await expect(page.getByRole("button", { name: "Solved" })).toHaveAttribute("aria-pressed", "true");
});

test("sorts by priority", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "Priority" }).click();
  await expect(page.getByRole("columnheader", { name: /Priority/ })).toHaveAttribute("aria-sort", "descending");
  await expect(page.locator("tbody tr").first().locator("td").nth(4)).toHaveText("Urgent");
  await expect(page.locator("tbody tr").last().locator("td").nth(4)).toHaveText("Low");
});

test("adds a ticket that is still there after a refresh", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await dialog.getByLabel("Customer", { exact: true }).selectOption({ label: "Ben Adler, Co-founder" });
  await dialog.getByLabel("Subject").fill("Taproom card reader offline");
  await dialog.getByLabel("Priority").selectOption("Urgent");
  await dialog.getByLabel("Assignee").selectOption({ label: "Dev Patel" });
  await dialog.getByLabel("Customer's message").fill("The card reader in the taproom says it has no connection.");
  await dialog.getByRole("button", { name: "Add ticket" }).click();

  await expect(page.getByRole("status")).toContainText("added for Ben Adler");
  const row = page.locator("tbody tr").first();
  await expect(row).toContainText("Taproom card reader offline");
  await expect(row).toContainText("Quarry Lane Brewing");
  await expect(row).toContainText("Dev Patel");

  await page.reload();
  await expect(page.locator("tbody tr").first()).toContainText("Taproom card reader offline");
});
