import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { installProtectedRouteCachePolicy } from "./protected-route-cache";
export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultPreload: false,
    defaultPreloadGcTime: 0,
    defaultGcTime: 0,
  });
  // Protected loaders always reauthorize; inactive teacher/management DTOs must
  // not become a client navigation cache after switching to the learner view.
  installProtectedRouteCachePolicy(router);
  return router;
}
declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
