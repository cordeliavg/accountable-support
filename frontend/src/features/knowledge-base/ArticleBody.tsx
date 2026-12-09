import type { ReactNode } from "react";

export type Block = { kind: "paragraph"; lines: string[] } | { kind: "steps" | "bullets"; items: string[] };

const STEP = /^\d+[.)]\s+/;
const BULLET = /^[-*•]\s+/;

/** Splits an article's plain text into paragraphs, numbered steps and bullet lists. */
export function toBlocks(body: string): Block[] {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((chunk) => chunk.split("\n").map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0)
    .map((lines): Block => {
      if (lines.every((l) => STEP.test(l))) return { kind: "steps", items: lines.map((l) => l.replace(STEP, "")) };
      if (lines.every((l) => BULLET.test(l))) return { kind: "bullets", items: lines.map((l) => l.replace(BULLET, "")) };
      return { kind: "paragraph", lines };
    })
    .reduce<Block[]>((blocks, block) => {
      // Numbered steps written with blank lines between them make one list.
      const last = blocks.at(-1);
      if (last && last.kind !== "paragraph" && block.kind === last.kind) {
        last.items.push(...block.items);
      } else {
        blocks.push(block);
      }
      return blocks;
    }, []);
}

export function ArticleBody({ body }: { body: string }) {
  return (
    <div className="article-body">
      {toBlocks(body).map((block, i): ReactNode => {
        if (block.kind === "steps")
          return (
            <ol key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ol>
          );
        if (block.kind === "bullets")
          return (
            <ul key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        if (block.kind !== "paragraph") return null;
        return (
          <p key={i}>
            {block.lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
