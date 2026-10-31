import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { installProtectedRouteCachePolicy } from "./protected-route-cache";
export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: false,
    defaultPreloadStaleTime: 0,
    defaultPreloadGcTime: 0,
    defaultGcTime: 0,
  });
  installProtectedRouteCachePolicy(router);
  return router;
}
