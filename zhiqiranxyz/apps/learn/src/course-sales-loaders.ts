import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

function protect() {
  setResponseHeader("Cache-Control", "private, no-store");
  setResponseHeader("Vary", "Cookie");
}

export const getCheckout = createServerFn({ method: "GET" })
  .validator((input: { courseId: string; lessonId?: string }) => input)
  .handler(async ({ data }) => {
    protect();
    const { runtime } = await import("./server/runtime.server");
    try {
      return {
        data: await runtime.checkoutPage(
          getRequest(),
          data.courseId,
          data.lessonId ?? null,
        ),
      };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "UNAVAILABLE" };
    }
  });

export const getOrders = createServerFn({ method: "GET" })
  .validator((input: { orderNo?: string }) => input)
  .handler(async ({ data }) => {
    protect();
    const { runtime } = await import("./server/runtime.server");
    try {
      return { data: await runtime.myOrders(getRequest(), data.orderNo) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "UNAVAILABLE" };
    }
  });
