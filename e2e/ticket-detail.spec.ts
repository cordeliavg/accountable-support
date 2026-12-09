import { expect, test } from "@playwright/test";

test("opens a ticket from the list and goes back to the same filters", async ({ page }) => {
  await page.goto("/tickets?q=Lantern");
  const first = page.locator("tbody tr").first();
  const subject = (await first.locator("td").nth(1).textContent())!;
  await first.getByRole("link").click();

  await expect(page).toHaveURL(/\/tickets\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: subject })).toBeVisible();
  const conversation = page.getByRole("list", { name: "Conversation" });
  await expect(conversation.getByText("Opened the ticket")).toBeVisible();

  await page.getByRole("link", { name: "All tickets" }).click();
  await expect(page).toHaveURL(/\/tickets\?q=Lantern$/);
});

test("answers and solves a ticket, and keeps it after a refresh", async ({ page }) => {
  await page.goto("/tickets?status=New");
  await page.locator("tbody tr").first().getByRole("link").click();
  await expect(page.getByText("First answered").locator("+ dd")).toHaveText("Not yet");

  // A note doesn't count as the first answer.
  await page.getByRole("button", { name: "Internal note" }).click();
  const writer = page.getByLabel("Written by");
  if (await writer.isVisible()) await writer.selectOption({ label: "Dev Patel" });
  await page.getByLabel("Note for the team").fill("Checked the router logs.");
  await page.getByRole("button", { name: "Add note" }).click();
  const conversation = page.getByRole("list", { name: "Conversation" });
  await expect(conversation.getByRole("article", { name: /^Internal note from/ }).last()).toContainText(
    "Checked the router logs.",
  );
  await expect(page.getByText("First answered").locator("+ dd")).toHaveText("Not yet");

  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByLabel(/^Reply to/).fill("We've restarted the service. Can you try again?");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(conversation.getByText("We've restarted the service. Can you try again?")).toBeVisible();
  await expect(conversation.getByText(/changed the status from New to Waiting on customer/)).toBeVisible();
  await expect(page.getByText("First answered").locator("+ dd")).not.toHaveText("Not yet");

  await page.getByRole("button", { name: "Customer's answer" }).click();
  await page.getByLabel(/'s answer$/).fill("Working now, thank you.");
  await page.getByLabel("Then set status to").selectOption("Solved");
  await page.getByRole("button", { name: "Add answer" }).click();
  await expect(conversation.getByText("Working now, thank you.")).toBeVisible();

  const priority = (await page.getByLabel("Priority").inputValue()) === "Low" ? "High" : "Low";
  await page.getByLabel("Priority").selectOption(priority);
  await expect(conversation.getByText(new RegExp(`changed the priority from \\w+ to ${priority}`))).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("Solved");
  await expect(page.getByLabel("Priority")).toHaveValue(priority);
  await expect(conversation.getByText("Working now, thank you.")).toBeVisible();
  await expect(page.getByText("Solved", { exact: true }).locator("+ dd")).not.toHaveText("Not yet");
});
