import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router";

import { ApiError } from "../../api/client";
import { SCORES, SCORE_LABELS, useRate, useSurvey, type Score } from "../../api/satisfaction";
import { StarIcon } from "./Stars";
import "./satisfaction.css";

/** The page a customer opens from the link on their solved ticket, to rate the answer. */
export function SatisfactionPage() {
  const { token = "" } = useParams();
  const survey = useSurvey(token);
  const rate = useRate(token);
  const [score, setScore] = useState<Score | null>(null);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [missingScore, setMissingScore] = useState(false);

  const data = survey.data;
  useEffect(() => {
    if (data) {
      setScore(data.score);
      setComment(data.comment ?? "");
    }
  }, [data]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!score) {
      setMissingScore(true);
      return;
    }
    rate.mutate({ score, comment }, { onSuccess: () => setEditing(false) });
  }

  let body;
  if (survey.isPending) {
    body = <p className="muted">Loading…</p>;
  } else if (survey.isError || !data) {
    const notFound = survey.error instanceof ApiError && survey.error.status === 404;
    body = (
      <div role="alert">
        <h1>{notFound ? "This link doesn't work" : "This page couldn't be loaded"}</h1>
        <p className="muted">
          {notFound
            ? "Check that you used the whole link from our message, or reply to it and we'll help."
            : "Please try again in a moment."}
        </p>
      </div>
    );
  } else if (!data.can_rate) {
    body = (
      <>
        <TicketHeading subject={data.subject} number={data.ticket_number} />
        <p>We're working on this ticket again, so it can't be rated just now. You can use this link again once it's solved.</p>
      </>
    );
  } else if (data.score && !editing) {
    body = (
      <>
        <TicketHeading subject={data.subject} number={data.ticket_number} />
        <div className="survey-thanks" role="status">
          <h2>Thank you, {data.customer_name.split(" ")[0]}</h2>
          <p>
            You rated our answer {data.score} out of 5, {SCORE_LABELS[data.score].toLowerCase()}.
          </p>
          {data.comment && <blockquote className="satisfaction-comment">{data.comment}</blockquote>}
        </div>
        <button type="button" className="link-button" onClick={() => setEditing(true)}>
          Change your rating
        </button>
      </>
    );
  } else {
    body = (
      <>
        <TicketHeading subject={data.subject} number={data.ticket_number} />
        <form onSubmit={submit} className="survey-form" noValidate>
          <fieldset className="score-picker" aria-describedby={missingScore ? "score-error" : undefined}>
            <legend>How happy are you with our answer, {data.customer_name.split(" ")[0]}?</legend>
            <div className="score-options">
              {SCORES.map((s) => (
                <label key={s} className={`score-option ${score !== null && s <= score ? "score-on" : ""}`}>
                  <input
                    type="radio"
                    name="score"
                    value={s}
                    aria-label={`${s}, ${SCORE_LABELS[s]}`}
                    checked={score === s}
                    onChange={() => {
                      setScore(s);
                      setMissingScore(false);
                    }}
                  />
                  <StarIcon size={34} filled={score !== null && s <= score} />
                  <span className="score-number mono" aria-hidden="true">
                    {s}
                  </span>
                </label>
              ))}
            </div>
            <p className="score-caption muted" aria-live="polite">
              {score ? SCORE_LABELS[score] : "1 is very unhappy and 5 is very happy"}
            </p>
            {missingScore && (
              <p id="score-error" className="field-error">
                Choose a rating from 1 to 5.
              </p>
            )}
          </fieldset>
          <div className="field">
            <label htmlFor="survey-comment">Anything you'd like to tell us? (optional)</label>
            <textarea
              id="survey-comment"
              rows={4}
              maxLength={5000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          {rate.isError && (
            <p className="form-error" role="alert">
              {rate.error.message}
            </p>
          )}
          <div>
            <button type="submit" className="button primary" disabled={rate.isPending}>
              {rate.isPending ? "Sending…" : "Send rating"}
            </button>
          </div>
        </form>
      </>
    );
  }

  return (
    <div className="survey-page">
      <header className="survey-brand">
        <img src="/favicon.svg" alt="" width={32} height={32} />
        <div>
          <div className="brand-name">Accountable</div>
          <div className="brand-product">Support</div>
        </div>
      </header>
      <main className="survey-card panel">{body}</main>
    </div>
  );
}

function TicketHeading({ subject, number }: { subject: string; number: number }) {
  return (
    <div className="survey-ticket">
      <span className="muted small">
        Your ticket <span className="mono">#{number}</span>
      </span>
      <h1>{subject}</h1>
    </div>
  );
}
