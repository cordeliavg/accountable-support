import { useEffect, useState } from "react";

import { useAgents, useOrganizations } from "../../api/tickets";
import { PRIORITIES, STATUSES, type TicketQuery } from "../../api/types";
import { Icon } from "../../components/Icon";
import { hasFilters } from "./query";

interface Props {
  query: TicketQuery;
  onChange: (next: Partial<TicketQuery>) => void;
  onClear: () => void;
}

function toggle<T>(list: T[] | undefined, value: T): T[] {
  const current = list ?? [];
  return current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
}

export function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value);

  useEffect(() => setText(value), [value]);

  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onSearch(text), 250);
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);

  return (
    <label className="search">
      <Icon name="search" size={18} />
      <span className="visually-hidden">Search tickets</span>
      <input
        type="search"
        placeholder="Search by subject, customer or organization"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </label>
  );
}

export function TicketFilters({ query, onChange, onClear }: Props) {
  const agents = useAgents();
  const organizations = useOrganizations();

  return (
    <div className="filters">
      <SearchBox value={query.q ?? ""} onSearch={(q) => onChange({ q })} />

      <fieldset className="chip-group">
        <legend>Status</legend>
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            className="chip"
            aria-pressed={query.status?.includes(status) ?? false}
            onClick={() => onChange({ status: toggle(query.status, status) })}
          >
            {status}
          </button>
        ))}
      </fieldset>

      <fieldset className="chip-group">
        <legend>Priority</legend>
        {[...PRIORITIES].reverse().map((priority) => (
          <button
            key={priority}
            type="button"
            className="chip"
            aria-pressed={query.priority?.includes(priority) ?? false}
            onClick={() => onChange({ priority: toggle(query.priority, priority) })}
          >
            {priority}
          </button>
        ))}
      </fieldset>

      <fieldset className="chip-group">
        <legend>SLA</legend>
        <button
          type="button"
          className="chip"
          aria-pressed={query.breached ?? false}
          onClick={() => onChange({ breached: !query.breached })}
        >
          Breached
        </button>
      </fieldset>

      <label className="select">
        <span>Organization</span>
        <select
          value={query.organizationId?.[0] ?? ""}
          onChange={(e) => onChange({ organizationId: e.target.value ? [Number(e.target.value)] : [] })}
        >
          <option value="">All organizations</option>
          {organizations.data?.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      </label>

      <label className="select">
        <span>Assignee</span>
        <select
          value={query.assignee?.[0] ?? ""}
          onChange={(e) => onChange({ assignee: e.target.value ? [e.target.value] : [] })}
        >
          <option value="">Anyone</option>
          <option value="unassigned">Unassigned</option>
          {agents.data?.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>
      </label>

      {hasFilters(query) && (
        <button type="button" className="link-button" onClick={onClear}>
          Clear filters
        </button>
      )}
    </div>
  );
}
