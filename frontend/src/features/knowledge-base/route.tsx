import type { FeatureRoute } from "../registry";
import { ArticleEditorPage } from "./ArticleEditorPage";
import { ArticleListPage } from "./ArticleListPage";
import { ArticlePage } from "./ArticlePage";
import { BookIcon } from "./BookIcon";
import "./knowledge-base.css";

const routes: FeatureRoute[] = [
  {
    path: "articles",
    element: <ArticleListPage />,
    nav: { label: "Knowledge base", order: 40, icon: <BookIcon /> },
  },
  { path: "articles/new", element: <ArticleEditorPage /> },
  { path: "articles/:id", element: <ArticlePage /> },
  { path: "articles/:id/edit", element: <ArticleEditorPage /> },
];

export default routes;
