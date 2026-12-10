import { useId, useState, type FormEvent, type KeyboardEvent } from "react";

import { useAddCustomerAnswer, useAddNote, useAddReply } from "../../api/ticketDetail";
import { useAgents } from "../../api/tickets";
import { STATUSES, type Status, type TicketSummary } from "../../api/types";

type Mode = "reply" | "note" | "answer";

const MODES: { mode: Mode; label: string }[] = [
  { mode: "reply", label: "Reply" },
  { mode: "note", label: "Internal note" },
  { mode: "answer", label: "Customer's answer" },
];

/** The status a ticket usually moves to after each kind of entry. */
export function defaultStatus(mode: Mode, current: Status): Status {
  if (mode === "answer") return "Open";
  if (mode === "reply") return current === "Solved" ? "Solved" : "Waiting on customer";
  return current;
}

export function Composer({ ticket }: { ticket: TicketSummary }) {
  const id = useId();
  const agents = useAgents();
  const reply = useAddReply(ticket.number);
  const note = useAddNote(ticket.number);
  const answer = useAddCustomerAnswer(ticket.number);

  const [mode, setMode] = useState<Mode>("reply");
  const [drafts, setDrafts] = useState<Record<Mode, string>>({ reply: "", note: "", answer: "" });
  const [status, setStatus] = useState<Status | null>(null);
  const [writerId, setWriterId] = useState("");
  const [triedToSave, setTriedToSave] = useState(false);

  const mutation = { reply, note, answer }[mode];
  const body = drafts[mode];
  const chosenStatus = status ?? defaultStatus(mode, ticket.status);
  const needsWriter = mode !== "answer" && ticket.assignee === null;
  const missingBody = !body.trim();
  const missingWriter = needsWriter && !writerId;

  function switchTo(next: Mode) {
    setMode(next);
    setStatus(null);
    setTriedToSave(false);
    mutation.reset();
  }

  function submit(e?: FormEvent) {
    e?.preventDefault();
    setTriedToSave(true);
    if (missingBody || missingWriter || mutation.isPending) return;
    const text = body.trim();
    const agent = needsWriter ? { agent_id: Number(writerId) } : {};
    const done = {
      onSuccess: () => {
        setDrafts((d) => ({ ...d, [mode]: "" }));
        setStatus(null);
        setTriedToSave(false);
      },
    };
    if (mode === "reply") reply.mutate({ body: text, status: chosenStatus, ...agent }, done);
    else if (mode === "note") note.mutate({ body: text, ...agent }, done);
    else answer.mutate({ body: text, status: chosenStatus }, done);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
  }

  const customer = ticket.contact.name;
  const textLabel = { reply: `Reply to ${customer}`, note: "Note for the team", answer: `${customer}'s answer` }[mode];
  const placeholder = {
    reply: "Write your reply",
    note: "Only the team sees this",
    answer: "Paste or write what the customer told us",
  }[mode];
  const button = { reply: "Send reply", note: "Add note", answer: "Add answer" }[mode];

  return (
    <section className={`panel composer composer-${mode}`} aria-label="Add to the conversation">
      <div className="composer-modes" role="group" aria-label="What to add">
        {MODES.map((m) => (
          <button
            key={m.mode}
            type="button"
            className="chip"
            aria-pressed={mode === m.mode}
            onClick={() => switchTo(m.mode)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={`${id}-body`}>{textLabel}</label>
          <textarea
            id={`${id}-body`}
            rows={5}
            value={body}
            placeholder={placeholder}
            onChange={(e) => setDrafts((d) => ({ ...d, [mode]: e.target.value }))}
            onKeyDown={onKeyDown}
            aria-invalid={triedToSave && missingBody}
          />
          {triedToSave && missingBody && <span className="field-error">Write something first.</span>}
          {mode === "reply" && (
            <span className="field-hint">Support doesn't send email yet, so send the reply from the inbox too.</span>
          )}
          {mode === "answer" && (
            <span className="field-hint">For when the customer answers by email or phone.</span>
          )}
        </div>

        <div className="composer-footer">
          {needsWriter && (
            <div className="field">
              <label htmlFor={`${id}-writer`}>Written by</label>
              <select
                id={`${id}-writer`}
                value={writerId}
                onChange={(e) => setWriterId(e.target.value)}
                aria-invalid={triedToSave && missingWriter}
              >
                <option value="">Choose who</option>
                {agents.data?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <span className={triedToSave && missingWriter ? "field-error" : "field-hint"}>
                The ticket is assigned to them.
              </span>
            </div>
          )}
          {mode !== "note" && (
            <div className="field">
              <label htmlFor={`${id}-status`}>Then set status to</label>
              <select
                id={`${id}-status`}
                value={chosenStatus}
                onChange={(e) => setStatus(e.target.value as Status)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button type="submit" className="button primary composer-submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : button}
          </button>
        </div>

        {mutation.isError && (
          <p className="form-error" role="alert">
            That wasn't saved: {mutation.error.message}
          </p>
        )}
      </form>
    </section>
  );
}
