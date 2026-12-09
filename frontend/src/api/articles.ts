import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, queryString } from "./client";
import type { TicketSummary } from "./types";

export interface ArticleSummary {
  id: number;
  title: string;
  category: string;
  excerpt: string;
  created_at: string;
  updated_at: string;
  linked_tickets: number;
}

export interface Article {
  id: number;
  title: string;
  category: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface ArticleDetail extends Article {
  tickets: TicketSummary[];
}

export interface LinkedArticle {
  id: number;
  title: string;
  category: string;
  linked_at: string;
}

export interface ArticleDraft {
  title: string;
  category: string;
  body: string;
}

export interface ArticleQuery {
  q?: string;
  category?: string[];
}

export const articleKeys = {
  all: ["articles"] as const,
  categories: ["articles", "categories"] as const,
  list: (query: ArticleQuery) => ["articles", "list", query] as const,
  one: (id: number) => ["articles", "one", id] as const,
  forTicket: (number: number) => ["articles", "ticket", number] as const,
};

export function fetchArticles(query: ArticleQuery): Promise<ArticleSummary[]> {
  return api(`/articles${queryString({ q: query.q?.trim() || undefined, category: query.category })}`);
}

export function useArticles(query: ArticleQuery, enabled = true) {
  return useQuery({
    queryKey: articleKeys.list(query),
    queryFn: () => fetchArticles(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useArticle(id: number) {
  return useQuery({
    queryKey: articleKeys.one(id),
    queryFn: () => api<ArticleDetail>(`/articles/${id}`),
    enabled: Number.isInteger(id),
  });
}

export function useArticleCategories() {
  return useQuery({
    queryKey: articleKeys.categories,
    queryFn: () => api<string[]>("/articles/categories"),
    staleTime: Infinity,
  });
}

export function useSaveArticle(id?: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (draft: ArticleDraft) =>
      id === undefined
        ? api<Article>("/articles", { method: "POST", body: JSON.stringify(draft) })
        : api<Article>(`/articles/${id}`, { method: "PUT", body: JSON.stringify(draft) }),
    onSuccess: () => client.invalidateQueries({ queryKey: articleKeys.all }),
  });
}

export function useTicketArticles(number: number) {
  return useQuery({
    queryKey: articleKeys.forTicket(number),
    queryFn: () => api<LinkedArticle[]>(`/tickets/${number}/articles`),
  });
}

export function useLinkArticle(number: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (articleId: number) =>
      api<LinkedArticle[]>(`/tickets/${number}/articles`, {
        method: "POST",
        body: JSON.stringify({ article_id: articleId }),
      }),
    onSuccess: (linked) => {
      client.setQueryData(articleKeys.forTicket(number), linked);
      return client.invalidateQueries({ queryKey: articleKeys.all });
    },
  });
}

export function useUnlinkArticle(number: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (articleId: number) => api<null>(`/tickets/${number}/articles/${articleId}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: articleKeys.all }),
  });
}
