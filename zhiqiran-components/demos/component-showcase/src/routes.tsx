import { createRootRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { ShowcaseLayout } from "./components/showcase-shell";

const rootRoute = createRootRoute({
  component: ShowcaseLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: lazyRouteComponent(() => import("./pages/lab-page.tsx"), "LabPage"),
});

const coreRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "core",
  component: lazyRouteComponent(() => import("./pages/core-page.tsx"), "CorePage"),
});

const renderingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "rendering",
  component: lazyRouteComponent(() => import("./pages/rendering-page.tsx"), "RenderingPage"),
});

const canvasRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "canvas",
  component: lazyRouteComponent(() => import("./pages/canvas-page.tsx"), "CanvasPage"),
});

const mathRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "math",
  component: lazyRouteComponent(() => import("./pages/math-page.tsx"), "MathPage"),
});

const questionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "questions",
  component: lazyRouteComponent(() => import("./pages/questions-page.tsx"), "QuestionsPage"),
});

const teachingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "teaching",
  component: lazyRouteComponent(() => import("./pages/teaching-page.tsx"), "TeachingPage"),
});

const runtimeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "runtime",
  component: lazyRouteComponent(() => import("./pages/runtime-page.tsx"), "RuntimePage"),
});

const labRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "lab",
  component: lazyRouteComponent(() => import("./pages/lab-page.tsx"), "LabPage"),
});

export const routeTree = rootRoute.addChildren([
  indexRoute,
  coreRoute,
  renderingRoute,
  canvasRoute,
  mathRoute,
  questionsRoute,
  teachingRoute,
  runtimeRoute,
  labRoute,
]);
