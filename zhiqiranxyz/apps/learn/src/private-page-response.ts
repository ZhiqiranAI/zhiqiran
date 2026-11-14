import { createIsomorphicFn, createMiddleware } from "@tanstack/react-start";
import { getResponseStatus, setResponseStatus } from "@tanstack/react-start/server";

export const denyPrivatePage = createIsomorphicFn().server(() => setResponseStatus(403));

// Start renders a successful loader as 200. Preserve its SSR body and apply the
// authorization status only to the final response of these two pages.
export const privatePageResponse = createMiddleware().server(async ({ next }) => {
  const result = await next();
  const { response } = result;
  if (response.status !== 200 || getResponseStatus() !== 403) return result;

  return {
    ...result,
    response: new Response(response.body, {
      status: 403,
      headers: response.headers,
    }),
  };
});
