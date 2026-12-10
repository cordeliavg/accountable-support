import { Icon } from "../../components/Icon";
import { Link, useParams } from "react-router";

import { useArticle } from "../../api/articles";
import { PriorityBadge, StatusBadge } from "../../components/Badge";
import { formatDateTime } from "../../lib/format";
import { ArticleBody } from "./ArticleBody";

export function ArticlePage() {
  const id = Number(useParams().id);
  const article = useArticle(id);

  if (article.isPending) {
    return (
      <div className="page">
        <p className="muted">Loading article…</p>
      </div>
    );
  }

  if (article.isError) {
    const missing = "status" in article.error && article.error.status === 404;
    return (
      <div className="page">
        <BackLink />
        <div className="panel empty" role="alert">
          <h2>{missing ? "Article not found" : "The article couldn't be loaded"}</h2>
          <p className="muted">
            {missing ? "It may have been a wrong link." : "Check that the app is still running, then try again."}
          </p>
        </div>
      </div>
    );
  }

  const { data } = article;
  const edited = data.updated_at !== data.created_at;

  return (
    <div className="page">
      <BackLink />
      <div className="article-layout">
        <article className="panel article">
          <header className="article-header">
            <div>
              <span className="category">{data.category}</span>
              <h1>{data.title}</h1>
              <p className="muted small">
                {edited ? "Updated" : "Written"} {formatDateTime(data.updated_at)}
              </p>
            </div>
            <Link to={`/articles/${data.id}/edit`} className="button secondary">
              Edit
            </Link>
          </header>
          <ArticleBody body={data.body} />
        </article>

        <aside className="panel linked-tickets" aria-labelledby="linked-tickets-title">
          <h2 id="linked-tickets-title">Linked tickets</h2>
          {data.tickets.length === 0 ? (
            <p className="muted">No tickets link to this article yet. Link it from a ticket when it helps.</p>
          ) : (
            <>
              <p className="muted small">
                {data.tickets.length} {data.tickets.length === 1 ? "ticket" : "tickets"}, newest first
              </p>
              <ul>
                {data.tickets.map((ticket) => (
                  <li key={ticket.number}>
                    <Link to={`/tickets/${ticket.number}`} className="linked-ticket">
                      <span className="mono muted">#{ticket.number}</span>
                      <span className="linked-ticket-subject">{ticket.subject}</span>
                      <span className="muted small">{ticket.organization.name}</span>
                      <span className="linked-ticket-badges">
                        <StatusBadge status={ticket.status} />
                        <PriorityBadge priority={ticket.priority} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/articles" className="back-link">
      <Icon name="back" size={18} />
        Knowledge base
    </Link>
  );
}
