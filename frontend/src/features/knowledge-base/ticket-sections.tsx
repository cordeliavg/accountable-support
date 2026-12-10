import type { TicketSection } from "../ticket-detail/sections";
import { LinkedArticles } from "./LinkedArticles";

const section: TicketSection = {
  id: "knowledge-base",
  placement: "sidebar",
  order: 40,
  Component: ({ ticket }) => <LinkedArticles ticketNumber={ticket.number} />,
};

export default section;
