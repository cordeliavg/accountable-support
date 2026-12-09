import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Navigate, RouterProvider, type RouteObject } from "react-router";

import { Layout, NotFound } from "./components/Layout";
import { featureRoutes } from "./features/registry";

export function appRoutes(): RouteObject[] {
  return [
    {
      path: "/",
      element: <Layout />,
      children: [
        { index: true, element: <Navigate to="/tickets" replace /> },
        ...featureRoutes.filter((r) => !r.standalone).map(({ path, element }) => ({ path, element })),
        { path: "*", element: <NotFound /> },
      ],
    },
    ...featureRoutes.filter((r) => r.standalone).map(({ path, element }) => ({ path: `/${path}`, element })),
  ];
}

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { refetchOnWindowFocus: true, retry: 1 } },
  });
}

const router = createBrowserRouter(appRoutes());
const queryClient = makeQueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
