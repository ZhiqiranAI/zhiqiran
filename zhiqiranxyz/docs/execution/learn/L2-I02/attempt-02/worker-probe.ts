
it("L2I0203-RESTART a revoked in-flight QA run stays uncertain and accounts the late receipt once", async () => {
  const usage = { inputTokens: 3, outputTokens: 2, totalTokens: 5 };
  let courseReadsAfterRevocation = 0;
  const live = async () => {
    if (!allowed) {
      courseReadsAfterRevocation++;
      throw new ToolError("COURSE_SOURCE_UNAVAILABLE", 403);
    }
    return { text: quote, size: Buffer.byteLength(quote),
      sha256: createHash("sha256").update(quote).digest("hex") };
  };
  const startRuntime = () => createRuntime(config, {
    authority, ports: store.ports, runs: store.runs, documentQa: store.documentQa,
    resolveQaCourse: live, qaCitations: (owner, id, course) => readQaCitations(store, owner, id, course),
  });
  runtime = startRuntime();

  let confirmSent!: () => void, releaseResponse!: () => void;
  const sent = new Promise<void>((resolve) => { confirmSent = resolve; });
  const release = new Promise<void>((resolve) => { releaseResponse = resolve; });
  const oldSends: string[] = [], newSends: string[] = [];
  const { worker, configuration } = await execution(async function* (input) {
    oldSends.push(input.attemptId);
    yield { type: "sent", physicalAttempt: 1 };
    confirmSent();
    await release;
    yield { type: "delta", text: JSON.stringify(cited) };
    yield { type: "finish", reason: "stop" };
    yield { type: "usage", usage };
    yield { type: "end", requestId: "late-request", operationId: "late-operation" };
  }, live);
  const oldId = await runId([{ kind: "course", ref: reference }]);
  const previous = worker().tick();
  let workerAfter: ReturnType<typeof createDocumentQaWorker>;
  const rows = async (query: string, id: string) => (await pg.query(query, [id])).rows;
  const attemptRows = (id: string) => rows(
    "SELECT id,outcome,seat_held,sent_confirmed FROM xyz_ai_dispatch_attempts WHERE request_id=$1", id);
  const ledger = (id: string) => rows(
    "SELECT kind,amount::int amount,receipt_key FROM xyz_ai_usage_ledger WHERE request_id=$1 ORDER BY kind,receipt_key", id);
  const state = () => store.execution.inspect(oldId);
  try {
    await Promise.race([sent, previous.then((value) => { throw Error("early worker exit: " + value); })]);
    expect(oldSends).toHaveLength(1);
    expect((await state()).state).toBe("running");
    expect(await attemptRows(oldId)).toEqual([
      { id: oldSends[0], outcome: "pending", seat_held: true, sent_confirmed: false },
    ]);
    allowed = false;
    clock += 15_001;
    store = createToolPersistence(driver, now, { requireDocumentQa: true, documentQaWorker: true });
    runtime = startRuntime();
    workerAfter = createDocumentQaWorker(store, configuration, {
      provider: configuration.model.provider, sdkRetries: 0, safeIdempotency: false,
      async *send(input) {
        newSends.push(input.attemptId);
        yield { type: "sent", physicalAttempt: 1 };
        yield { type: "delta", text: JSON.stringify(cited) };
        yield { type: "finish", reason: "stop" };
        yield { type: "usage", usage };
        yield { type: "end", requestId: "next-request", operationId: "next-operation" };
      },
    }, live, "worker-restarted");
    expect(await workerAfter.tick()).toBe("IDLE");
    expect(await state()).toMatchObject({ state: "uncertain", error_code: "LEASE_EXPIRED_WITH_PROVIDER" });
    expect(newSends).toHaveLength(0);
    expect(await attemptRows(oldId)).toHaveLength(1);
    expect((await request(tool + "/runs/" + oldId + "/citations")).status).toBe(404);
  } finally {
    releaseResponse();
    await previous;
  }
  expect(await previous).toBe("uncertain");
  expect(courseReadsAfterRevocation).toBe(1);
  expect(await state()).toMatchObject({ state: "uncertain", success_charged: false, result: null });
  expect((await detail(oldId)).steps[0].output).toBeNull();
  expect((await request(tool + "/runs/" + oldId + "/citations")).status).toBe(404);
  expect(await rows("SELECT response,result_digest,cost_actual::int cost,cost_reserved::int reserved FROM xyz_ai_dispatches WHERE request_id=$1", oldId))
    .toEqual([{ response: null, result_digest: null, cost: 7, reserved: 0 }]);
  const posted = await ledger(oldId);
  const report = {
    completion: "completed", quality: "invalid_structure", receiptId: "qa-" + oldSends[0],
    providerOperationId: "late-operation", cost: 7,
    evidence: { inputTokens: 3, outputTokens: 2, code: "QA_SOURCE_CHANGED" },
  } as const;
  await store.execution.reconcile(oldSends[0], report);
  await store.execution.reconcile(oldSends[0], report);
  expect(await ledger(oldId)).toEqual(posted);
  expect(posted).toEqual([
    expect.objectContaining({ kind: "provider_receipt", amount: 7 }),
    expect.objectContaining({ kind: "send_intent", amount: 1 }),
    expect.objectContaining({ kind: "success_release", amount: 0 }),
    expect.objectContaining({ kind: "success_reserve", amount: 1 }),
    expect.objectContaining({ kind: "transport_send_confirmed", amount: 1 }),
  ]);
  expect(await attemptRows(oldId)).toEqual([
    { id: oldSends[0], outcome: "invalid_structure", seat_held: false, sent_confirmed: true },
  ]);

  const newId = await runId();
  expect(await workerAfter!.tick()).toBe("succeeded");
  expect((await detail(newId)).steps[0].output).toMatchObject({ status: "answered" });
  const citations = await request(tool + "/runs/" + newId + "/citations");
  expect(citations.status).toBe(200);
  expect((await citations.json()).data).toEqual([{ source: 1, text: quote }]);
  expect(await workerAfter!.tick()).toBe("IDLE");
  expect(newSends).toHaveLength(1);
  expect(await attemptRows(newId)).toEqual([
    { id: newSends[0], outcome: "valid", seat_held: false, sent_confirmed: true },
  ]);
  const newLedger = await ledger(newId);
  expect(newLedger).toEqual([
    expect.objectContaining({ kind: "provider_receipt", amount: 7 }),
    expect.objectContaining({ kind: "send_intent", amount: 1 }),
    expect.objectContaining({ kind: "success_commit", amount: 1 }),
    expect.objectContaining({ kind: "success_reserve", amount: 1 }),
    expect.objectContaining({ kind: "transport_send_confirmed", amount: 1 }),
  ]);
  expect(await ledger(oldId)).toEqual(posted);
  expect(await sql("SELECT count(*)::int AS total,count(DISTINCT receipt_key)::int AS unique FROM xyz_ai_usage_ledger"))
    .toEqual([{ total: 10, unique: 10 }]);
  console.log("I02_WORKER_OBSERVED " + JSON.stringify({
    oldState: "uncertain", oldDispatches: oldSends.length, oldSuccessCharges: 0,
    lateSourceRechecks: courseReadsAfterRevocation, oldCitationStatus: 404,
    lateReceiptCost: 7, duplicateReceiptReplays: 2, oldLedgerRows: posted.length,
    newState: "succeeded", newDispatches: newSends.length, newSuccessCharges: 1,
    newCitationStatus: citations.status, newLedgerRows: newLedger.length, sharedLedgerRows: 10,
  }));
}, 15_000);
