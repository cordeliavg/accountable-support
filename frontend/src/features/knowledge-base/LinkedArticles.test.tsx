import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderAt } from "../../test/render";
import { articleSummary, linkedArticle } from "./fixtures";
import { LinkedArticles } from "./LinkedArticles";

describe("linked articles on a ticket", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lists the linked articles, searches and links another, and unlinks", async () => {
    let linked = [linkedArticle()];
    const vpn = articleSummary({ id: 2, title: "VPN won't connect", category: "Network and Wi-Fi" });
    const calls = mockApi({
      "GET /api/tickets/1042/articles": () => linked,
      "GET /api/articles": () => [articleSummary(), vpn],
      "POST /api/tickets/1042/articles": () => {
        linked = [...linked, linkedArticle({ id: 2, title: vpn.title, category: vpn.category })];
        return linked;
      },
      "DELETE /api/tickets/1042/articles/1": () => {
        linked = linked.filter((a) => a.id !== 1);
        return new Response(null, { status: 204 });
      },
    });
    renderAt("/tickets/1042", <LinkedArticles ticketNumber={1042} />);
    const user = userEvent.setup();

    const link = await screen.findByRole("link", { name: "Emails going to spam" });
    expect(link).toHaveAttribute("href", "/articles/1");

    await user.click(screen.getByRole("button", { name: "Link an article" }));
    await user.type(screen.getByRole("searchbox", { name: "Search articles to link" }), "vpn");
    const results = await screen.findByRole("list", { name: "Matching articles" });
    expect(calls.find((c) => c.url.pathname === "/api/articles")?.url.searchParams.get("q")).toBe("vpn");
    // An article already on the ticket can't be linked twice.
    expect(within(results).getByText("Linked")).toBeInTheDocument();

    await user.click(within(results).getByRole("button", { name: "Link VPN won't connect" }));
    expect(await screen.findByRole("link", { name: "VPN won't connect" })).toHaveAttribute("href", "/articles/2");
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ article_id: 2 });

    await user.click(screen.getByRole("button", { name: "Unlink Emails going to spam" }));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Emails going to spam" })).not.toBeInTheDocument());
  });

  it("says when nothing is linked", async () => {
    mockApi({ "GET /api/tickets/1042/articles": () => [] });
    renderAt("/tickets/1042", <LinkedArticles ticketNumber={1042} />);
    expect(await screen.findByText("No articles linked.")).toBeInTheDocument();
  });
});
