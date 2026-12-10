import type { TicketSection } from "../ticket-detail/sections";
import { SlaFlag, SlaPanel } from "./SlaPanel";

const sections: TicketSection[] = [
  { id: "sla-flag", placement: "header", order: 10, Component: ({ ticket }) => <SlaFlag sla={ticket.sla} /> },
  {
    id: "sla-targets",
    placement: "sidebar",
    order: 10,
    title: "SLA targets",
    Component: ({ ticket }) => <SlaPanel sla={ticket.sla} />,
  },
];

export default sections;
