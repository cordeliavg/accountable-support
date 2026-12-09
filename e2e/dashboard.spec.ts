import { expect, test } from "@playwright/test";

test("shows the dashboard with charts from the sample data", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  const tiles = page.getByRole("region", { name: "At a glance" });
  await expect(tiles.getByText(/^1[2-5]\d$/)).toBeVisible();

  for (const title of [
    "Ticket volume by week",
    "Median time to first reply and to solve",
    "SLA breaches by week",
    "Satisfaction over time",
  ]) {
    await expect(page.getByRole("region", { name: title }).locator(".recharts-surface")).toBeVisible();
  }
  await expect(page.locator(".recharts-line")).toHaveCount(3);
  await expect(tiles.getByText(/^[1-5]\.\d \/ 5$/)).toBeVisible();
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();

  await page.getByRole("button", { name: "4 weeks" }).click();
  await expect(page).toHaveURL(/weeks=4/);
  const volume = page.getByRole("region", { name: "Ticket volume by week" });
  await volume.getByText("Show the numbers").click();
  await expect(volume.locator("tbody tr")).toHaveCount(4);

  await page.reload();
  await expect(page.getByRole("button", { name: "4 weeks" })).toHaveAttribute("aria-pressed", "true");
});

test("matches the tickets in the database", async ({ page }) => {
  const tickets: { created_at: string }[] = await (await page.request.get("/api/tickets")).json();
  const dashboard = await (await page.request.get("/api/dashboard?weeks=4")).json();
  const start = new Date(`${dashboard.weeks[0].week_start}T00:00:00Z`);
  const expected = tickets.filter((t) => new Date(t.created_at) >= start).length;

  await page.goto("/dashboard?weeks=4");
  await expect(
    page.getByRole("region", { name: "At a glance" }).getByText(String(expected), { exact: true }),
  ).toBeVisible();
  const volume = page.getByRole("region", { name: "Ticket volume by week" });
  await volume.getByText("Show the numbers").click();
  const created = await volume.locator("tbody tr td:nth-child(2)").allTextContents();
  expect(created.reduce((sum, n) => sum + Number(n), 0)).toBe(expected);
});
