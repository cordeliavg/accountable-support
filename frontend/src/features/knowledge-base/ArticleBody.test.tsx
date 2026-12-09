import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ArticleBody, toBlocks } from "./ArticleBody";

describe("article body", () => {
  it("splits paragraphs, numbered steps and bullet lists", () => {
    const body = "Intro line one.\nIntro line two.\n\n1. First\n2. Second\n\n3. Third\n\n- One\n- Two\n\nThe end.";
    expect(toBlocks(body)).toEqual([
      { kind: "paragraph", lines: ["Intro line one.", "Intro line two."] },
      { kind: "steps", items: ["First", "Second", "Third"] },
      { kind: "bullets", items: ["One", "Two"] },
      { kind: "paragraph", lines: ["The end."] },
    ]);
  });

  it("renders steps as an ordered list", () => {
    render(<ArticleBody body={"Check these:\n\n1. The router\n2. The cable"} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((i) => i.textContent)).toEqual(["The router", "The cable"]);
    expect(items[0].closest("ol")).not.toBeNull();
    expect(screen.getByText("Check these:")).toBeInTheDocument();
  });

  it("keeps text that only starts like a list as a paragraph", () => {
    expect(toBlocks("2024 was busy.\nMore text.")).toEqual([
      { kind: "paragraph", lines: ["2024 was busy.", "More text."] },
    ]);
  });
});
