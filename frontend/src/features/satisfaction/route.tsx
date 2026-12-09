import type { FeatureRoute } from "../registry";
import { SatisfactionPage } from "./SatisfactionPage";

/** The customer's satisfaction page, opened from a link, without the team's sidebar. */
const route: FeatureRoute = {
  path: "satisfaction/:token",
  element: <SatisfactionPage />,
  standalone: true,
};

export default route;
