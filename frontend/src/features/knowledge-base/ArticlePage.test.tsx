import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderAt } from "../../test/render";
import { ArticlePage } from "./ArticlePage";
import { articleDetail } from "./fixtures";

describe("article page", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the article and the tickets linked to it", async () => {
    mockApi({ "GET /api/articles/1": () => articleDetail() });
    renderAt("/articles/1", <ArticlePage />, "/articles/:id");
    expect(await screen.findByRole("heading", { level: 1, name: "Emails going to spam" })).toBeInTheDocument();
    expect(screen.getByText("Check DKIM")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/articles/1/edit");
    const ticketLink = screen.getByRole("link", { name: /#1042/ });
    expect(ticketLink).toHaveAttribute("href", "/tickets/1042");
    expect(ticketLink).toHaveTextContent("Lantern Hotels");
    expect(ticketLink).toHaveTextContent("Solved");
  });

  it("says when no tickets are linked", async () => {
    mockApi({ "GET /api/articles/1": () => articleDetail({ tickets: [] }) });
    renderAt("/articles/1", <ArticlePage />, "/articles/:id");
    expect(await screen.findByText(/No tickets link to this article yet/)).toBeInTheDocument();
  });

  it("says when the article doesn't exist", async () => {
    mockApi({});
    renderAt("/articles/99", <ArticlePage />, "/articles/:id");
    expect(await screen.findByRole("heading", { name: "Article not found" })).toBeInTheDocument();
  });
});
