import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderAt } from "../../test/render";
import { ArticleEditorPage } from "./ArticleEditorPage";
import { articleDetail, categories } from "./fixtures";

describe("article editor", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("writes a new article and opens it", async () => {
    const calls = mockApi({
      "GET /api/articles/categories": () => categories,
      "POST /api/articles": () => ({ ...articleDetail({ id: 7 }), tickets: undefined }),
    });
    const { router } = renderAt("/articles/new", <ArticleEditorPage />, "/articles/new");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Save article" }));
    expect(screen.getByText("Add a title.")).toBeInTheDocument();
    expect(screen.getByText("Choose a category.")).toBeInTheDocument();
    expect(screen.getByText("Write the article.")).toBeInTheDocument();
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);

    await user.type(screen.getByLabelText("Title"), "  Resetting the till ");
    await user.selectOptions(screen.getByLabelText("Category"), "Bookings");
    await user.type(screen.getByLabelText("Article"), "Hold the power button.");
    await user.click(screen.getByRole("button", { name: "Save article" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/articles/7"));
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      title: "Resetting the till",
      category: "Bookings",
      body: "Hold the power button.",
    });
  });

  it("edits an existing article", async () => {
    const calls = mockApi({
      "GET /api/articles/categories": () => categories,
      "GET /api/articles/1": () => articleDetail(),
      "PUT /api/articles/1": () => articleDetail({ title: "Emails landing in spam" }),
    });
    const { router } = renderAt("/articles/1/edit", <ArticleEditorPage />, "/articles/:id/edit");
    const user = userEvent.setup();

    const title = await screen.findByLabelText("Title");
    expect(title).toHaveValue("Emails going to spam");
    expect(screen.getByLabelText("Article")).toHaveValue(articleDetail().body);
    await waitFor(() => expect(screen.getByLabelText("Category")).toHaveValue("Email"));

    await user.clear(title);
    await user.type(title, "Emails landing in spam");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/articles/1"));
    const put = calls.find((c) => c.method === "PUT");
    expect(put?.body).toMatchObject({ title: "Emails landing in spam", category: "Email" });
  });

  it("shows the reason when saving fails", async () => {
    mockApi({
      "GET /api/articles/categories": () => categories,
      "POST /api/articles": () => new Response(JSON.stringify({ detail: "Choose a category from the list" }), { status: 422 }),
    });
    renderAt("/articles/new", <ArticleEditorPage />, "/articles/new");
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Title"), "T");
    await user.selectOptions(screen.getByLabelText("Category"), "Email");
    await user.type(screen.getByLabelText("Article"), "B");
    await user.click(screen.getByRole("button", { name: "Save article" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a category from the list");
  });
});
