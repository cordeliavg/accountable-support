import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderAt } from "../../test/render";
import { ArticleListPage } from "./ArticleListPage";
import { articleSummary, categories } from "./fixtures";

const articles = [
  articleSummary(),
  articleSummary({ id: 2, title: "VPN won't connect", category: "Network and Wi-Fi", linked_tickets: 0 }),
];

function setup(path = "/articles") {
  const calls = mockApi({
    "GET /api/articles": () => articles,
    "GET /api/articles/categories": () => categories,
  });
  const view = renderAt(path, <ArticleListPage />);
  const listCalls = () => calls.filter((c) => c.url.pathname === "/api/articles");
  return { listCalls, ...view };
}

describe("knowledge base list", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows each article with its category, excerpt and linked tickets", async () => {
    setup();
    const card = (await screen.findByRole("link", { name: /Emails going to spam/ })) as HTMLAnchorElement;
    expect(card.getAttribute("href")).toBe("/articles/1");
    expect(card).toHaveTextContent("Email");
    expect(card).toHaveTextContent("check the domain's sending records");
    expect(card).toHaveTextContent("Linked to 3 tickets");
    expect(screen.getByRole("link", { name: /VPN won't connect/ })).toHaveTextContent("Not linked to any tickets");
    expect(screen.getByText("2 articles")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New article" })).toHaveAttribute("href", "/articles/new");
  });

  it("searches and filters by category, and keeps both in the address", async () => {
    const { listCalls, router } = setup();
    const user = userEvent.setup();
    await user.type(await screen.findByRole("searchbox", { name: "Search articles" }), "spam");
    await waitFor(() => expect(router.state.location.search).toBe("?q=spam"));
    await waitFor(() => expect(listCalls().at(-1)?.url.searchParams.get("q")).toBe("spam"));

    await user.click(await screen.findByRole("button", { name: "Email" }));
    expect(router.state.location.search).toBe("?q=spam&category=Email");
    await waitFor(() => expect(listCalls().at(-1)?.url.searchParams.getAll("category")).toEqual(["Email"]));
    expect(screen.getByRole("button", { name: "Email" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(router.state.location.search).toBe("");
  });

  it("reads the search from the address", async () => {
    setup("/articles?q=vpn&category=Bookings");
    expect(await screen.findByRole("searchbox", { name: "Search articles" })).toHaveValue("vpn");
    expect(await screen.findByRole("button", { name: "Bookings" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("2 articles match")).toBeInTheDocument();
  });
});
