import type { AnyRouter } from "@tanstack/react-router";
function discardFailedData(router: AnyRouter) {
  router.clearCache();
  for (const match of router.state.matches) {
    if (
      ["error", "notFound", "redirected"].includes(match.status) &&
      match.loaderData !== undefined
    )
      router.updateMatch(match.id, (previous) => ({
        ...previous,
        loaderData: undefined,
      }));
  }
}
export function installProtectedRouteCachePolicy(router: AnyRouter) {
  const updateMatch = router.updateMatch;
  // Sanitize within the router's transition, before an error match is committed.
  // A later invalidate.finally can run after React already mounted the error UI.
  router.updateMatch = (id, updater) =>
    updateMatch(id, (previous) => {
      const next = updater(previous);
      return ["error", "notFound", "redirected"].includes(next.status)
        ? { ...next, loaderData: undefined }
        : next;
    });
  router.subscribe("onBeforeNavigate", () => router.clearCache());
  router.subscribe("onResolved", () => discardFailedData(router));
  const invalidate = router.invalidate;
  // A same-location invalidation can finish without a navigation lifecycle
  // event. Always discard the old successful data before callers can unmask.
  router.invalidate = async (...args) => {
    try {
      return await invalidate(...args);
    } finally {
      discardFailedData(router);
    }
  };
}
