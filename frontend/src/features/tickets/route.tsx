import { Icon } from "../../components/Icon";
import type { FeatureRoute } from "../registry";
import { TicketListPage } from "./TicketListPage";

const route: FeatureRoute = {
  path: "tickets",
  element: <TicketListPage />,
  nav: { label: "Tickets", order: 10, icon: <Icon name="tickets" /> },
};

export default route;
