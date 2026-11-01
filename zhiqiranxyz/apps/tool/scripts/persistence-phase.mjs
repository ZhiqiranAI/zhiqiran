// Invoked only by the F0902 controlled multi-process verifier, under the egress guard.
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1" ||
  !process.env.TOOL_FIXTURE_DIRECTORY
)
  throw Error("F0902_PHASE_FIXTURE_ONLY");
const { createToolPersistence, sendOnce } =
  await import("../.output/worker/index.mjs");
const driver = await globalThis.__toolFixtureDriver();
const phase = process.argv[2],
  id = process.argv[3];
const configuration = {
  engineBuild: "fixture-process-engine-v1",
  adapterVersion: "v1",
  upstreamCommit: "fixture",
  templateVersion: "v1",
  modelConfigDigest: "v1",
  messageAssemblyVersion: "v1",
  schemaVersion: "v1",
  provider: "fixture-provider",
  safeIdempotency: false,
  priceVersion: "fixture-price-v1",
  maxCost: 100,
};
const store = createToolPersistence(
  driver,
  () => Date.now() + (phase === "recover" ? 16001 : 0),
);
const query = (s, p = []) => driver.transaction((c) => c.query(s, p));
const create = (key) =>
  store.runs.create("u1", "prompt-optimizer", {
    operation: "optimize",
    idempotencyKey: key,
    input: { text: "controlled persistent process input" },
  });
let out;
try {
  if (phase === "create") {
    await query(
      "UPDATE tool_definitions SET status='enabled',configuration=$1",
      [JSON.stringify(configuration)],
    );
    const run = await create("process-success");
    out = { phase, id: run.id, state: run.state };
  } else if (phase === "complete") {
    const lease = await store.execution.claim(
      id,
      "independent-worker",
      configuration.engineBuild,
      configuration.adapterVersion,
    );
    let calls = 0;
    const intent = await sendOnce(
      store,
      lease,
      { step: "main", mode: "normal" },
      async () => {
        calls++;
        return {
          completion: "completed",
          quality: "valid",
          receiptId: "fixture-success",
          providerOperationId: "fixture-provider-op",
          cost: 30,
          output: { text: "fixture transport output" },
        };
      },
      new AbortController().signal,
    );
    out = {
      phase,
      id,
      state: (await store.runs.read("u1", "prompt-optimizer", id)).state,
      transportInvocations: calls,
      attemptId: intent.attemptId,
    };
  } else if (phase === "inspect") {
    const replay = await create("process-success");
    if (replay.id !== id || replay.state !== "succeeded")
      throw Error("DURABLE_REPLAY_FAILED");
    const counts = (
      await query(
        "SELECT (SELECT count(*) FROM xyz_ai_requests WHERE success_charged) successes,(SELECT count(*) FROM xyz_ai_dispatch_attempts) attempts",
      )
    ).rows[0];
    out = {
      phase,
      id,
      replayState: replay.state,
      successes: Number(counts.successes),
      attempts: Number(counts.attempts),
    };
  } else if (phase === "crash") {
    const r = await create("process-crash"),
      lease = await store.execution.claim(
        r.id,
        "crashing-worker",
        configuration.engineBuild,
        configuration.adapterVersion,
      ),
      intent = await store.execution.prepare(lease, {
        step: "main",
        mode: "normal",
      });
    await driver.sync();
    console.log(
      JSON.stringify({
        phase,
        id: r.id,
        attemptId: intent.attemptId,
        sendIntentDurable: true,
        transportInvocations: 0,
        readyForKill: true,
      }),
    );
    await new Promise(() => {
      setInterval(() => {}, 1000);
    });
  } else if (phase === "recover") {
    await store.execution.sweep();
    const run = await store.execution.inspect(id);
    const counts = (
      await query(
        "SELECT count(*) held FROM xyz_ai_dispatch_attempts WHERE seat_held",
      )
    ).rows[0];
    out = {
      phase,
      id,
      state: run.state,
      successReserved: run.success_reserved,
      successCharged: run.success_charged,
      providerSeats: Number(counts.held),
    };
  } else if (phase === "reconcile") {
    await store.execution.reconcile(process.argv[4], {
      completion: "canceled",
      receiptId: "fixture-stop-confirmation",
      providerOperationId: "fixture-unknown-op",
      cost: 35,
    });
    const run = await store.execution.inspect(id),
      counts = (
        await query(
          "SELECT count(*) held FROM xyz_ai_dispatch_attempts WHERE seat_held",
        )
      ).rows[0];
    out = {
      phase,
      id,
      state: run.state,
      successCharged: run.success_charged,
      providerSeats: Number(counts.held),
      evidenceSource: "explicit fixture provider end receipt",
    };
  } else throw Error("UNKNOWN_PHASE");
  await driver.close();
  console.log(JSON.stringify(out));
} catch (e) {
  await driver.close();
  throw e;
}
