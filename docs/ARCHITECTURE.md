# Architecture

How the code is laid out, and how to add a feature without editing files that other features also change.

## Backend (`backend/app`)

- `db.py`: the engine, the shared SQLAlchemy `metadata`, and `UTCDateTime`, which stores times in UTC and returns them timezone-aware. Use `utcnow()` for the current time.
- `models/`: table definitions with SQLAlchemy Core. `core.py` has the team (`agents`), `organizations`, `contacts`, `tickets` and `ticket_events`. Every module in `models/` is loaded automatically.
- `routers/`: API routes. Every module here that defines `router` is mounted under `/api` automatically.
- `seed/`: sample data. Every module with `seed(conn, ctx)` runs in `ORDER`, lowest first. `core.py` (`ORDER = 10`) makes the team, the customers and the tickets, and puts their ids in `ctx.data`. Use `ctx.now` for dates and `ctx.rng` for randomness so the data stays the same shape every time.
- `seed_cli.py`: `npm run seed`.

A new database is filled with the sample data when the backend starts. When a feature adds a table, the backend creates it in an existing database at start-up, but it stays empty until `npm run seed`. Add new tables rather than columns on the core tables where you can: an existing database won't get a new column without a reseed.

### Tickets and their timeline

A ticket's number is its id, starting at 1001. Its timeline is in `ticket_events`, oldest first, with a `kind` of:

| kind | who | fields |
|---|---|---|
| `customer_message` | `contact_id` | `body`: the first message, or a later answer |
| `reply` | `agent_id` | `body`: the team's reply to the customer |
| `note` | `agent_id` | `body`: internal, only the team sees it |
| `status_change`, `priority_change`, `assignee_change` | `agent_id` | `old_value`, `new_value` as shown to people; "Unassigned" for no assignee |

`tickets.first_answered_at` is the time of the first `reply`, `solved_at` is when the status became Solved, and `updated_at` is the time of the latest event. The sample data keeps these in step with the timeline.

`routers/ticket_detail.py` has the timeline (`GET /api/tickets/{number}/timeline`), replies, notes and customer answers (`POST .../replies`, `.../notes`, `.../customer-messages`) and changes (`PATCH /api/tickets/{number}`). They keep `first_answered_at`, `solved_at` and `updated_at` in step with the timeline. A change is recorded as made by the ticket's assignee, or with no agent when nobody has it.

`routers/tickets.py` has `ticket_summary_query()` and `to_summary()`, which other routes can reuse to return a ticket with its customer, organization and assignee.

### SLA targets

`sla.py` has the first reply and solve targets by priority (`TARGET_HOURS`) and `ticket_sla()`, which works out both clocks for a ticket from its priority, `created_at`, `first_answered_at` and `solved_at`. Every ticket the API returns carries an `sla` with each clock's `due_at`, `close_at`, `done_at` and `state` (`running`, `close`, `breached` or `met`), plus `breached` and `close` for the ticket as a whole. A clock is close once less than a quarter of its target is left. `GET /api/sla/targets` lists the targets. The dashboard and the sample data use the same `TARGET_HOURS` and `ticket_sla()`, so the targets live in one place. The frontend's `features/sla/` has `SlaBadge`, `SlaCell` (the list) and `SlaPanel` and `SlaFlag`, which `ticket-sections.tsx` adds to the ticket page's sidebar and header, and `lib/sla.ts` keeps the time left current while a page stays open.

## Frontend (`frontend/src`)

- `features/<name>/route.tsx` default-exports a `FeatureRoute` (or a list of them) with a `path`, an `element`, and optionally a `nav` entry for the sidebar with an `order`. They're picked up automatically; the ticket list uses order 10.
- `features/ticket-detail/`: the ticket page at `/tickets/:number`. Other features add to it without editing it: a feature folder's `ticket-sections.tsx` default-exports a `TicketSection` (or a list) with a `placement` of `header` (small, next to the status and priority), `sidebar` (a card under the ticket's details) or `main` (a panel under the conversation), an `order` and a `Component` that gets the `ticket`. See `features/ticket-detail/sections.ts`.
- `api/`: the fetch client, shared types and TanStack Query hooks. Invalidate `ticketKeys.all` after anything that changes a ticket.
- `components/`: the layout, badges and icons.
- `styles/global.css`: the brand colors and fonts as CSS variables, and the shared styles.

## Tests

- Backend: `backend/tests`, with pytest. The `client` fixture is a fresh copy of the sample database, seeded with a fixed "today" (`NOW` in `conftest.py`).
- Frontend: `*.test.ts(x)` next to the code, with Vitest and Testing Library. `test/render.tsx` has `renderAt()` and `mockApi()`.
- End to end: `e2e/`, with Playwright in Chrome, against a copy of the app on ports 5181 and 8781 with its own database.
