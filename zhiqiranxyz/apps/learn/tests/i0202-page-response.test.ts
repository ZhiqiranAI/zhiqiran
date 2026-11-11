import { expect, it } from "vitest";
import { inspectReviewPage } from "./i0202/page-response";

it.each([
  [401, "AUTH_REQUIRED", "AUTH_REQUIRED"],
  [403, "ACCESS_DENIED", "ACCESS_DENIED"],
  [503, "DATABASE_UNAVAILABLE", "DATABASE_UNAVAILABLE"],
  [503, "SYNTHETIC_PRIVATE_CODE", "UNCLASSIFIED"],
])(
  "keeps the HTTP status and allowlisted page error (%s %s)",
  async (status, code, safe) => {
    const response = Response.json(
      {
        requestId: "synthetic-private-request",
        error: {
          code,
          message: "synthetic-private-detail",
          cookie: "synthetic-cookie",
        },
      },
      { status },
    );
    expect(await inspectReviewPage(response)).toEqual({
      status,
      contentType: "application/json",
      code: safe,
      png: false,
    });
  },
);

it("requires PNG bytes in addition to the declared media type", async () => {
  const headers = { "content-type": "image/png" };
  await expect(
    inspectReviewPage(new Response("not a PNG", { headers })),
  ).resolves.toEqual({
    status: 200,
    contentType: "image/png",
    code: null,
    png: false,
  });
  await expect(
    inspectReviewPage(
      new Response(Uint8Array.from(Buffer.from("89504e470d0a1a0a", "hex")), {
        headers,
      }),
    ),
  ).resolves.toEqual({
    status: 200,
    contentType: "image/png",
    code: null,
    png: true,
  });
});
