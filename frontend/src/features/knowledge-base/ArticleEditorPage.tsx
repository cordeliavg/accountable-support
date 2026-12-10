import { useId, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import { Link, useNavigate, useParams } from "react-router";

import { useArticle, useArticleCategories, useSaveArticle, type Article } from "../../api/articles";

/** Writes a new article, or edits one when the path has an id. */
export function ArticleEditorPage() {
  const params = useParams();
  const id = params.id === undefined ? undefined : Number(params.id);
  const existing = useArticle(id ?? NaN);

  if (id === undefined) return <ArticleForm />;
  if (existing.isPending) {
    return (
      <div className="page">
        <p className="muted">Loading article…</p>
      </div>
    );
  }
  if (existing.isError) {
    return (
      <div className="page">
        <div className="panel empty" role="alert">
          <h2>The article couldn't be loaded</h2>
          <Link to="/articles" className="link-button">
            Back to the knowledge base
          </Link>
        </div>
      </div>
    );
  }
  return <ArticleForm article={existing.data} />;
}

function ArticleForm({ article }: { article?: Article }) {
  const formId = useId();
  const id = (name: string) => `${formId}-${name}`;
  const navigate = useNavigate();
  const categories = useArticleCategories();
  const save = useSaveArticle(article?.id);

  const [title, setTitle] = useState(article?.title ?? "");
  const [category, setCategory] = useState(article?.category ?? "");
  const [body, setBody] = useState(article?.body ?? "");
  const [triedToSave, setTriedToSave] = useState(false);

  const missing = { title: !title.trim(), category: !category, body: !body.trim() };
  const showError = (field: keyof typeof missing) => triedToSave && missing[field];
  const backTo = article ? `/articles/${article.id}` : "/articles";

  function submit(e: FormEvent) {
    e.preventDefault();
    setTriedToSave(true);
    if (missing.title || missing.category || missing.body) return;
    save.mutate(
      { title: title.trim(), category, body: body.trim() },
      { onSuccess: (saved) => navigate(`/articles/${saved.id}`) },
    );
  }

  return (
    <div className="page">
      <Link to={backTo} className="back-link">
        <Icon name="back" size={18} />
        {article ? "Back to the article" : "Knowledge base"}
      </Link>
      <form className="panel article-form" onSubmit={submit} noValidate aria-labelledby={id("heading")}>
        <h1 id={id("heading")}>{article ? "Edit article" : "New article"}</h1>

        <div className="field">
          <label htmlFor={id("title")}>Title</label>
          <input
            id={id("title")}
            type="text"
            autoFocus
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What the article helps with, such as VPN won't connect"
            aria-invalid={showError("title")}
          />
          {showError("title") && <span className="field-error">Add a title.</span>}
        </div>

        <div className="field">
          <label htmlFor={id("category")}>Category</label>
          <select
            id={id("category")}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-invalid={showError("category")}
          >
            <option value="">Choose a category</option>
            {categories.data?.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {showError("category") && <span className="field-error">Choose a category.</span>}
        </div>

        <div className="field">
          <label htmlFor={id("body")}>Article</label>
          <textarea
            id={id("body")}
            rows={16}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            aria-describedby={id("body-hint")}
            aria-invalid={showError("body")}
          />
          <span id={id("body-hint")} className="muted small">
            Leave a blank line between paragraphs. Start lines with 1., 2., 3. for steps, or with - for a list.
          </span>
          {showError("body") && <span className="field-error">Write the article.</span>}
        </div>

        {save.isError && (
          <p className="form-error" role="alert">
            The article wasn't saved: {save.error.message}
          </p>
        )}

        <footer className="dialog-footer">
          <Link to={backTo} className="button secondary">
            Cancel
          </Link>
          <button type="submit" className="button primary" disabled={save.isPending}>
            {save.isPending ? "Saving…" : article ? "Save changes" : "Save article"}
          </button>
        </footer>
      </form>
    </div>
  );
}
