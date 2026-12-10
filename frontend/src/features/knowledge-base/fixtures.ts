import type { ArticleDetail, ArticleSummary, LinkedArticle } from "../../api/articles";
import { ticket } from "../../test/fixtures";

export const categories = ["Bookings", "Email", "Network and Wi-Fi"];

export function articleSummary(overrides: Partial<ArticleSummary> = {}): ArticleSummary {
  return {
    id: 1,
    title: "Emails going to spam",
    category: "Email",
    excerpt: "When a customer's emails start landing in spam, check the domain's sending records.",
    created_at: "2026-08-01T09:00:00Z",
    updated_at: "2026-11-20T09:00:00Z",
    linked_tickets: 3,
    ...overrides,
  };
}

export function articleDetail(overrides: Partial<ArticleDetail> = {}): ArticleDetail {
  return {
    id: 1,
    title: "Emails going to spam",
    category: "Email",
    body: "When emails land in spam, check the records.\n\n1. Check SPF\n2. Check DKIM",
    created_at: "2026-08-01T09:00:00Z",
    updated_at: "2026-11-20T09:00:00Z",
    tickets: [ticket({ number: 1042, subject: "Emails going to spam", status: "Solved" })],
    ...overrides,
  };
}

export function linkedArticle(overrides: Partial<LinkedArticle> = {}): LinkedArticle {
  return { id: 1, title: "Emails going to spam", category: "Email", linked_at: "2026-12-08T10:00:00Z", ...overrides };
}
