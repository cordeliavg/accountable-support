import { useCallback, useState } from "react";
import { Link } from "react-router";

import { useArticles, useLinkArticle, useTicketArticles, useUnlinkArticle } from "../../api/articles";
import { Icon } from "../../components/Icon";
import { SearchField } from "./SearchField";

/**
 * The knowledge base panel for a ticket: the articles linked to it, and a search to link another.
 * Shown in the ticket page's sidebar through ticket-sections.tsx.
 */
export function LinkedArticles({ ticketNumber }: { ticketNumber: number }) {
  const linked = useTicketArticles(ticketNumber);
  const link = useLinkArticle(ticketNumber);
  const unlink = useUnlinkArticle(ticketNumber);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const results = useArticles({ q }, searching && q.trim().length > 0);
  const onSearch = useCallback((text: string) => setQ(text), []);

  const linkedIds = new Set(linked.data?.map((a) => a.id));
  const error = link.error ?? unlink.error;

  return (
    <section className="panel side-card kb-panel" aria-labelledby={`kb-${ticketNumber}`}>
      <header className="kb-panel-header">
        <h2 id={`kb-${ticketNumber}`} className="side-title">
          Help articles
        </h2>
        {!searching && (
          <button type="button" className="link-button" onClick={() => setSearching(true)}>
            Link an article
          </button>
        )}
      </header>

      {linked.isError ? (
        <p className="muted" role="alert">
          Linked articles couldn't be loaded.
        </p>
      ) : linked.data && linked.data.length === 0 ? (
        <p className="muted small">No articles linked.</p>
      ) : (
        <ul className="kb-linked">
          {linked.data?.map((article) => (
            <li key={article.id}>
              <Link to={`/articles/${article.id}`}>{article.title}</Link>
              <span className="muted small">{article.category}</span>
              <button
                type="button"
                className="icon-button small-icon"
                aria-label={`Unlink ${article.title}`}
                disabled={unlink.isPending}
                onClick={() => unlink.mutate(article.id)}
              >
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {searching && (
        <div className="kb-search">
          <SearchField label="Search articles to link" placeholder="Search articles" value={q} onSearch={onSearch} autoFocus />
          {q.trim() && results.data && (
            <ul className="kb-results" aria-label="Matching articles">
              {results.data.length === 0 && <li className="muted small">No articles match.</li>}
              {results.data.slice(0, 8).map((article) => (
                <li key={article.id}>
                  <div>
                    <span className="kb-result-title">{article.title}</span>
                    <span className="muted small">{article.category}</span>
                  </div>
                  {linkedIds.has(article.id) ? (
                    <span className="muted small">Linked</span>
                  ) : (
                    <button
                      type="button"
                      className="button secondary small-button"
                      disabled={link.isPending}
                      aria-label={`Link ${article.title}`}
                      onClick={() => link.mutate(article.id)}
                    >
                      Link
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setSearching(false);
              setQ("");
            }}
          >
            Done
          </button>
        </div>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error.message}
        </p>
      )}
    </section>
  );
}
