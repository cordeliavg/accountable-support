import type { FeatureRoute } from "../registry";
import { TicketDetailPage } from "./TicketDetailPage";

const route: FeatureRoute = {
  path: "tickets/:number",
  element: <TicketDetailPage />,
};

export default route;
