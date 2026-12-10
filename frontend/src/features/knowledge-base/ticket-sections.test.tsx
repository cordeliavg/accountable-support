import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ticket } from "../../test/fixtures";
import { mockApi, renderAt } from "../../test/render";
import { sectionsFor, ticketSections } from "../ticket-detail/sections";
import { linkedArticle } from "./fixtures";

describe("knowledge base on the ticket page", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("adds the linked articles card to the ticket's sidebar", async () => {
    const section = sectionsFor("sidebar", ticketSections).find((s) => s.id === "knowledge-base");
    expect(section).toBeDefined();
    mockApi({ "GET /api/tickets/1042/articles": () => [linkedArticle()] });
    const { Component } = section!;
    renderAt("/tickets/1042", <Component ticket={ticket({ number: 1042 })} />);
    expect(await screen.findByRole("heading", { name: "Help articles" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Emails going to spam" })).toHaveAttribute("href", "/articles/1");
  });
});
