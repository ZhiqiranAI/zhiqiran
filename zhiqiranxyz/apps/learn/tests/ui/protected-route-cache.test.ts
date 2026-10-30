import { it, expect } from "vitest";
import {
  createRouter,
  createRootRoute,
  createRoute,
  createMemoryHistory,
} from "@tanstack/react-router";
import { installProtectedRouteCachePolicy } from "../../src/protected-route-cache";
it("F0603-CACHE real router same-location denial discards the previous successful private loaderData before invalidate returns", async () => {
  let allowed = true;
  const root = createRootRoute(),
    lecture = createRoute({
      getParentRoute: () => root,
      path: "/lecture",
      loader: () => {
        if (!allowed) throw Error("ACCESS_DENIED");
        return { body: "PRIVATE_HANDOUT" };
      },
    });
  const router = createRouter({
    routeTree: root.addChildren([lecture]),
    history: createMemoryHistory({ initialEntries: ["/lecture"] }),
  });
  installProtectedRouteCachePolicy(router);
  await router.load();
  expect(JSON.stringify(router.state.matches)).toContain("PRIVATE_HANDOUT");
  allowed = false;
  await router.invalidate();
  expect(router.state.matches.at(-1)?.status).toBe("error");
  expect(JSON.stringify(router.state.matches)).not.toContain("PRIVATE_HANDOUT");
});
