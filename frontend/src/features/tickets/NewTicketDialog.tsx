import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";

import { useAgents, useContacts, useCreateTicket } from "../../api/tickets";
import { PRIORITIES, type Contact, type Priority, type TicketSummary } from "../../api/types";
import { Icon } from "../../components/Icon";

interface Props {
  onClose: () => void;
  onCreated: (ticket: TicketSummary) => void;
}

function groupByOrganization(contacts: Contact[]) {
  const groups = new Map<string, Contact[]>();
  for (const contact of contacts) {
    const list = groups.get(contact.organization_name) ?? [];
    list.push(contact);
    groups.set(contact.organization_name, list);
  }
  return [...groups.entries()];
}

export function NewTicketDialog({ onClose, onCreated }: Props) {
  const titleId = useId();
  const id = (name: string) => `${titleId}-${name}`;
  const firstField = useRef<HTMLSelectElement>(null);
  const contacts = useContacts();
  const agents = useAgents();
  const create = useCreateTicket();

  const [contactId, setContactId] = useState("");
  const [subject, setSubject] = useState("");
  const [priority, setPriority] = useState<Priority>("Normal");
  const [assigneeId, setAssigneeId] = useState("");
  const [message, setMessage] = useState("");
  const [triedToSave, setTriedToSave] = useState(false);

  const groups = useMemo(() => groupByOrganization(contacts.data ?? []), [contacts.data]);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const missing = {
    contact: !contactId,
    subject: !subject.trim(),
    message: !message.trim(),
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    setTriedToSave(true);
    if (missing.contact || missing.subject || missing.message) return;
    create.mutate(
      {
        contact_id: Number(contactId),
        subject: subject.trim(),
        priority,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        message: message.trim(),
      },
      { onSuccess: onCreated },
    );
  }

  const showError = (field: keyof typeof missing) => triedToSave && missing[field];

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="dialog-header">
          <div>
            <h2 id={titleId}>New ticket</h2>
            <p className="muted">Add a ticket for a customer who emailed or phoned.</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>

        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor={id("contact")}>Customer</label>
            <select
              id={id("contact")}
              ref={firstField}
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              aria-invalid={showError("contact")}
            >
              <option value="">Choose a customer</option>
              {groups.map(([org, list]) => (
                <optgroup key={org} label={org}>
                  {list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}, {c.job_title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {showError("contact") && <span className="field-error">Choose who raised the ticket.</span>}
          </div>

          <div className="field">
            <label htmlFor={id("subject")}>Subject</label>
            <input
              id={id("subject")}
              type="text"
              value={subject}
              maxLength={200}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="A short summary of the problem"
              aria-invalid={showError("subject")}
            />
            {showError("subject") && <span className="field-error">Add a subject.</span>}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor={id("priority")}>Priority</label>
              <select id={id("priority")} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={id("assignee")}>Assignee</label>
              <select id={id("assignee")} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                <option value="">Unassigned</option>
                {agents.data?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor={id("message")}>Customer's message</label>
            <textarea
              id={id("message")}
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What the customer told us, in their words"
              aria-invalid={showError("message")}
            />
            {showError("message") && <span className="field-error">Add the customer's message.</span>}
          </div>

          {create.isError && (
            <p className="form-error" role="alert">
              The ticket wasn't saved: {create.error.message}
            </p>
          )}

          <footer className="dialog-footer">
            <button type="button" className="button secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button primary" disabled={create.isPending}>
              {create.isPending ? "Adding…" : "Add ticket"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
