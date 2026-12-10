import type { FeatureRoute } from "../registry";
import { DashboardPage } from "./DashboardPage";

function DashboardIcon() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 20h16 M7 16v-5 M12 16V6 M17 16v-8" />
    </svg>
  );
}

const route: FeatureRoute = {
  path: "dashboard",
  element: <DashboardPage />,
  nav: { label: "Dashboard", order: 90, icon: <DashboardIcon /> },
};

export default route;
