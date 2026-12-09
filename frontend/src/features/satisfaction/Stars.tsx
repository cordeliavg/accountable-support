import "./satisfaction.css";

import { SCORES, SCORE_LABELS, type Rating, type Score } from "../../api/satisfaction";

const STAR = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z";

export function StarIcon({ size = 16, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={STAR} />
    </svg>
  );
}

export function scoreTone(score: Score): "good" | "okay" | "poor" {
  return score >= 4 ? "good" : score === 3 ? "okay" : "poor";
}

export function scoreText(score: Score): string {
  return `${score} out of 5, ${SCORE_LABELS[score].toLowerCase()}`;
}

/** Five stars, filled up to the score. */
export function Stars({ score, size = 18 }: { score: Score; size?: number }) {
  return (
    <span className={`stars stars-${scoreTone(score)}`} role="img" aria-label={`Rated ${scoreText(score)}`}>
      {SCORES.map((s) => (
        <StarIcon key={s} size={size} filled={s <= score} />
      ))}
    </span>
  );
}

/** A compact rating for tables: a star and the score, with the comment on hover. */
export function RatingBadge({ rating }: { rating: Pick<Rating, "score" | "comment"> }) {
  const label = `Rated ${scoreText(rating.score)}`;
  return (
    <span
      className={`rating-badge rating-${scoreTone(rating.score)}`}
      title={rating.comment ? `${label}: “${rating.comment}”` : label}
    >
      <StarIcon size={13} />
      <span className="mono">{rating.score}</span>
      <span className="visually-hidden">{` ${label}`}</span>
      {rating.comment && <CommentDot />}
    </span>
  );
}

function CommentDot() {
  return (
    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
    </svg>
  );
}
