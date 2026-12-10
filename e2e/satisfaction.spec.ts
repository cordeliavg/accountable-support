import { expect, test } from "@playwright/test";

test("a customer rates a solved ticket, and the rating shows on the ticket and in the list", async ({ page, request }) => {
  const rated = new Set<number>(
    ((await (await request.get("/api/satisfaction/ratings")).json()) as { ticket_number: number }[]).map(
      (r) => r.ticket_number,
    ),
  );
  const solved = (await (await request.get("/api/tickets?status=Solved")).json()) as {
    number: number;
    subject: string;
  }[];
  const ticket = solved.find((t) => !rated.has(t.number))!;
  const { link } = await (await request.get(`/api/tickets/${ticket.number}/satisfaction`)).json();

  await page.goto(link);
  await expect(page.getByRole("heading", { name: ticket.subject })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await page.getByText("4", { exact: true }).click();
  await page.getByLabel(/Anything you'd like to tell us/).fill("Sorted the same morning.");
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: /^Thank you/ })).toBeVisible();

  await page.reload();
  await expect(page.getByText("You rated our answer 4 out of 5, happy.")).toBeVisible();

  await page.goto(`/tickets/${ticket.number}`);
  const card = page.getByRole("region", { name: "Customer satisfaction" });
  await expect(card.getByText("Sorted the same morning.")).toBeVisible();
  await expect(card.getByRole("img", { name: "Rated 4 out of 5, happy" })).toBeVisible();
  await expect(card.getByRole("link", { name: "Open the page" })).toHaveAttribute("href", link);

  await page.goto(`/tickets?q=%23${ticket.number}`);
  const row = page.locator("tbody tr", { hasText: ticket.subject }).first();
  await expect(row.locator(".rating-badge")).toHaveAttribute("title", /4 out of 5.*Sorted the same morning/);
});
