# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

### What you need

- [Node.js](https://nodejs.org) 24 or later (26 is the current LTS)
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which fetches Python 3.12 by itself
- Google Chrome, only for the end-to-end tests

### Start it

```
npm run dev
```

The first run installs the packages it needs, which takes a minute. Then open http://localhost:5180. The backend's API runs on http://localhost:8780.

The first start creates the database at `backend/data/support.db` and fills it with sample data: the team of four, the 24 customer organizations, about 150 tickets from the past three months, satisfaction ratings on most of the solved tickets, and 17 knowledge base articles linked to some of the tickets. Every change is saved there, so it's still there after a refresh or a restart.

### What it does so far

- **Ticket list**, the landing page: every ticket with its number, subject, customer, organization, priority, status, assignee, and when it was created and last updated.
- **Search** over subjects, customers, organizations and ticket numbers.
- **Filters** by status, priority, organization and assignee (including unassigned). The search, filters and sort are kept in the address, so a refresh keeps them.
- **Sorting** by any column. Click a column heading, and click again to reverse it.
- **New ticket**: add a ticket for a customer who emailed or phoned, with its priority, assignee and the customer's message.
- **Ticket page**: click a ticket in the list to open it. It shows the whole conversation, oldest first: the customer's messages, the team's replies, internal notes (on a yellow background, only for the team) and every change of status, priority or assignee.
- **Reply, note or customer's answer**: from the ticket, write a reply to the customer, add an internal note, or record what the customer answered by email or phone, and set the next status at the same time. Replies and notes are written as the ticket's assignee; on an unassigned ticket you choose who is writing, and the ticket is assigned to them. The first reply sets when the ticket was first answered; a note doesn't.
- **Change a ticket**: set its status, priority or assignee from the panel on the right. Solving a ticket records when it was solved.
- **SLA targets**: each priority has a target for the first reply and for solving the ticket: Urgent 1 hour and 4 hours, High 4 hours and 1 day, Normal 8 hours and 3 days, Low 1 day and 1 week. The clocks run in calendar hours from when the ticket was created and don't pause. The list shows the time left on each target, marks a ticket in amber once less than a quarter of a target is left, and flags it in red once it's past one. The **Breached** filter shows only tickets past a target. A ticket's page shows both targets in an SLA card, with when each is due or was met, and flags the ticket in its header when it's past a target or close to one.
- **Customer satisfaction**: every solved ticket has a private link to a satisfaction page, where the customer rates the answer from 1 to 5 and can leave a comment. The page is meant for customers, so it has no menu. No email is sent yet. A solved ticket's page shows the link, with buttons to open or copy it, and the rating and comment once the customer has rated it. The ticket list has a Rating column with each rating, and the comment shows when you point at it. A ticket that's opened again keeps its rating, and the customer can rate it again once it's solved.
- **Knowledge base**, in the sidebar: help articles with a title, a category and the text. Search titles and text, filter by category, and open an article to see the tickets linked to it. **New article** writes one and **Edit** changes it. On a ticket, the **Help articles** card lists the articles linked to it: **Link an article** searches the knowledge base to link one, and the cross unlinks it. Leave a blank line between paragraphs, and start lines with 1., 2., 3. for steps or with - for a list.
  If your database was made before the knowledge base was added, the knowledge base starts empty. Run `npm run seed` to get the sample articles.
- **Dashboard**: how support is going at a glance, for the last 4, 13 or 26 weeks. Totals for tickets, open tickets and those past a target, the median times to first reply and to solve, and satisfaction. Charts of ticket volume by week, the median time to first reply and to solve by priority against its target, SLA breaches by week, and the satisfaction score over time. Each chart can show its numbers as a table.

### Other commands

| Command | What it does |
|---|---|
| `npm run seed` | Resets the database to the sample data, after asking |
| `npm test` | Runs every test: type checks, unit tests and the end-to-end tests in Chrome |
| `npm run check:quick` | Runs the type checks and unit tests only, as CI does on every push |
| `npm run test:e2e` | Runs only the end-to-end tests |

The tests start their own copy of the app on ports 5181 and 8781, with databases of their own, so they don't touch your data.
