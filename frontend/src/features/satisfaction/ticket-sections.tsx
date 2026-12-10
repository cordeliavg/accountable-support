import type { TicketSection } from "../ticket-detail/sections";
import { SatisfactionPanel } from "./SatisfactionPanel";

/** The customer's rating and the link to their satisfaction page, in the ticket page's sidebar. */
const section: TicketSection = {
  id: "satisfaction",
  placement: "sidebar",
  order: 50,
  Component: ({ ticket }) => <SatisfactionPanel ticketNumber={ticket.number} status={ticket.status} />,
};

export default section;
