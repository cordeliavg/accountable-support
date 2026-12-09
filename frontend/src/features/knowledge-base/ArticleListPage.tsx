import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";

import { useArticleCategories, useArticles, type ArticleQuery } from "../../api/articles";
import { Icon } from "../../components/Icon";
import { timeAgo } from "../../lib/format";
import { SearchField } from "./SearchField";

export function readArticleQuery(params: URLSearchParams): ArticleQuery {
  const category = params.getAll("category");
  return { q: params.get("q") ?? undefined, category: category.length ? category : undefined };
}

export function writeArticleQuery(query: ArticleQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set("q", query.q);
  for (const c of query.category ?? []) params.append("category", c);
  return params;
}

export function ArticleListPage() {
  const [params, setParams] = useSearchParams();
  const query = readArticleQuery(params);
  const articles = useArticles(query);
  const categories = useArticleCategories();

  const update = useCallback(
    (next: Partial<ArticleQuery>) => {
      setParams((current) => writeArticleQuery({ ...readArticleQuery(current), ...next }), { replace: true });
    },
    [setParams],
  );
  const onSearch = useCallback((q: string) => update({ q }), [update]);

  function toggleCategory(category: string) {
    const current = query.category ?? [];
    update({
      category: current.includes(category) ? current.filter((c) => c !== category) : [...current, category],
    });
  }

  const count = articles.data?.length ?? 0;
  const filtered = Boolean(query.q?.trim() || query.category?.length);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Knowledge base</h1>
          <p className="muted" aria-live="polite">
            {articles.isPending
              ? "Loading articles…"
              : `${count} ${count === 1 ? "article" : "articles"}${filtered ? (count === 1 ? " matches" : " match") : ""}`}
          </p>
        </div>
        <Link to="/articles/new" className="button primary">
          <Icon name="plus" size={18} />
          New article
        </Link>
      </header>

      <section className="panel">
        <div className="filters">
          <SearchField
            label="Search articles"
            placeholder="Search titles and text, such as VPN or deposit"
            value={query.q ?? ""}
            onSearch={onSearch}
          />
          <fieldset className="chip-group">
            <legend>Category</legend>
            {categories.data?.map((category) => (
              <button
                key={category}
                type="button"
                className="chip"
                aria-pressed={query.category?.includes(category) ?? false}
                onClick={() => toggleCategory(category)}
              >
                {category}
              </button>
            ))}
          </fieldset>
          {filtered && (
            <button type="button" className="link-button" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              Clear
            </button>
          )}
        </div>

        {articles.isError ? (
          <div className="empty" role="alert">
            <h2>Articles couldn't be loaded</h2>
            <p className="muted">Check that the app is still running, then try again.</p>
            <button type="button" className="button secondary" onClick={() => articles.refetch()}>
              Try again
            </button>
          </div>
        ) : articles.data && articles.data.length === 0 ? (
          <div className="empty">
            <h2>{filtered ? "No articles match" : "No articles yet"}</h2>
            <p className="muted">{filtered ? "Try other words or clear the filters." : "Write the first one."}</p>
          </div>
        ) : (
          <ul className="article-list">
            {articles.data?.map((article) => (
              <li key={article.id}>
                <Link to={`/articles/${article.id}`} className="article-card">
                  <div className="article-card-top">
                    <span className="category">{article.category}</span>
                    <span className="muted small">Updated {timeAgo(article.updated_at)}</span>
                  </div>
                  <h2>{article.title}</h2>
                  <p className="muted">{article.excerpt}</p>
                  <span className="small linked-count">
                    {article.linked_tickets === 0
                      ? "Not linked to any tickets"
                      : `Linked to ${article.linked_tickets} ${article.linked_tickets === 1 ? "ticket" : "tickets"}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
