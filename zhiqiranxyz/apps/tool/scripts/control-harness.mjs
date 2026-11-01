// API transport harness only, never a production entry or externally bound server.
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1" ||
  !process.send
)
  throw Error("F0903_HARNESS_ONLY");
import http from "node:http";
import { Readable } from "node:stream";
const {
  createToolPersistence,
  createRuntime,
  createFixtureAuthority,
  readConfig,
  sendOnce,
} = await import("../.output/worker/index.mjs");
const driver = await globalThis.__toolFixtureDriver();
const config = {
  engineBuild: "fixture-control-v1",
  adapterVersion: "v1",
  upstreamCommit: "fixture-only",
  templateVersion: "v1",
  modelConfigDigest: "v1",
  messageAssemblyVersion: "v1",
  schemaVersion: "v1",
  provider: "fixture-provider",
  safeIdempotency: false,
  priceVersion: "fixture-price-v1",
  maxCost: 100,
};
await driver.transaction((c) =>
  c.query("UPDATE tool_definitions SET configuration=$1,status='enabled'", [
    JSON.stringify(config),
  ]),
);
const store = createToolPersistence(driver, () => Date.now(), {
    adapterAvailable: async () => true,
  }),
  authority = createFixtureAuthority(),
  auth = readConfig({ TOOL_ORIGIN: "http://127.0.0.1:3041" }),
  runtime = createRuntime(auth, {
    ports: store.ports,
    runs: store.runs,
    store: store.grants,
    lifecycle: store.lifecycle,
    management: store.management,
    authority,
  });
let modelCalls = 0,
  transportInvocations = 0;
const server = http.createServer(async (req, res) => {
  const stop = new AbortController();
  let reader;
  res.on("close", () => {
    stop.abort();
    void reader?.cancel().catch(() => {});
  });
  try {
    const request = new Request("http://127.0.0.1:3041" + req.url, {
      method: req.method,
      headers: req.headers,
      signal: stop.signal,
      ...(["GET", "HEAD"].includes(req.method)
        ? {}
        : { body: Readable.toWeb(req), duplex: "half" }),
    });
    const result = await runtime.api(request);
    const headers = Object.fromEntries(result.headers);
    const cookies = result.headers.getSetCookie();
    if (cookies.length) headers["set-cookie"] = cookies;
    res.writeHead(result.status, headers);
    res.flushHeaders();
    if (result.body) {
      reader = result.body.getReader();
      for (;;) {
        const v = await reader.read();
        if (v.done) break;
        if (!res.write(Buffer.from(v.value)))
          await new Promise((resolve) => {
            res.once("drain", resolve);
            res.once("close", resolve);
          });
      }
    }
    res.end();
  } catch {
    if (!res.headersSent) res.writeHead(503);
    res.end();
  }
});
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(3041, "127.0.0.1", resolve);
});
process.send({ ready: true });
process.on("message", async ({ id, command, args = [] }) => {
  try {
    let data;
    if (command === "register")
      data = await store.administration.register([
        {
          id: "synthetic-third",
          routeBase: "/synthetic-third",
          title: "第三合成工具",
          order: 0,
          status: "preparing",
          sections: ["runs"],
          operations: ["qa"],
          configuration: config,
        },
      ]);
    else if (command === "entitle")
      data = await store.administration.entitlement(...args);
    else if (command === "resource")
      data = await store.lifecycle.register("u1", "prompt-optimizer", {
        id: args[0],
        kind: "prompt",
        label: "来源契约样本",
        contentDigest: "a".repeat(64),
        sample: true,
        sources: [],
      });
    else if (command === "bind")
      data = await store.lifecycle.bind("u1", "prompt-optimizer", ...args);
    else if (command === "step") {
      const lease = await store.execution.claim(
        args[0],
        "fixture-api-worker",
        config.engineBuild,
        config.adapterVersion,
      );
      data = await sendOnce(
        store,
        lease,
        { step: "main", mode: "normal" },
        async () => {
          transportInvocations++;
          return {
            completion: "completed",
            quality: "valid",
            receiptId: "fixture-" + args[0],
            providerOperationId: "fixture-op-" + args[0],
            cost: 15,
            output: { text: "FIXTURE_CONTROL_OUTPUT" },
          };
        },
        new AbortController().signal,
      );
    } else if (command === "counts")
      data = await driver.transaction(async (c) => ({
        attempts: Number(
          (await c.query("SELECT count(*) n FROM xyz_ai_dispatch_attempts"))
            .rows[0].n,
        ),
        successes: Number(
          (
            await c.query(
              "SELECT count(*) n FROM xyz_ai_requests WHERE success_charged",
            )
          ).rows[0].n,
        ),
        transportInvocations,
        modelCalls,
        realCloudCalls: 0,
      }));
    else if (command === "shutdown") {
      await new Promise((resolve) => server.close(resolve));
      await driver.close();
      process.send({ id, data: { closed: true } });
      process.exit(0);
    } else throw Error("UNKNOWN_HARNESS_COMMAND");
    process.send({ id, data: data ?? null });
  } catch (e) {
    process.send({ id, error: e.code ?? "HARNESS_FAILED" });
  }
});
