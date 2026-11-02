// Controlled producer seam only: no HTTP result endpoint, no real evaluator/submission.
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1" ||
  process.env.LEARN_CONTINUATION_REHEARSAL !== "1"
)
  throw Error("CONTINUATION_FIXTURE_ONLY");
await import("./study-media-fixture.mjs");
const { writeFile } = await import("node:fs/promises"),
  path = await import("node:path"),
  { randomUUID } = await import("node:crypto"),
  driver = await globalThis.__learnFixtureDriver();
let receipts = {};
await driver.transaction(async (c) => {
  // This scenario publishes an additional rule task. Seed its actual rule
  // configuration, never a result, before the manager publishes that graph.
  await c.query(
    `INSERT INTO learn_review_policies(id,subject_id,offering_id,task_id,revision,config)
     SELECT 'study.retest.policy',subject_id,offering_id,'study.retest',1,
       jsonb_set(jsonb_set(config,'{id}','"study.retest.policy"'),'{taskId}','"study.retest"')
     FROM learn_review_policies WHERE offering_id='study.online' AND task_id='study.rule'
     ON CONFLICT DO NOTHING`,
  );
  await c.query(
    "INSERT INTO learn_accounts(user_id)VALUES('fixture-mentor')ON CONFLICT DO NOTHING",
  );
  await c.query(
    "INSERT INTO learn_prerequisite_mentors VALUES('study-u1','study.mentor','fixture-mentor','2099-01-01',false)ON CONFLICT DO NOTHING",
  );
});
process.on("message", async (cmd) => {
  try {
    let result = await driver.transaction(async (c) => {
      await c.query("SELECT set_config('learn.runtime_mode','fixture',true)");
      if (cmd.action === "legacy") {
        await c.query(
          "INSERT INTO learn_task_templates VALUES('study.mentor','study','study.online')ON CONFLICT DO NOTHING",
        );
        await c.query(
          "INSERT INTO learn_task_outcomes VALUES('study-u1','study.mentor','mentor_confirmed')ON CONFLICT DO NOTHING",
        );
        return { legacy: true };
      }
      if (cmd.action === "result") {
        const kind = cmd.kind;
        if (!["submission", "rule", "mentor"].includes(kind))
          throw Error("BAD_KIND");
        const actor =
          kind === "submission"
            ? "fixture-learner"
            : kind === "rule"
              ? "fixture-publisher"
              : "fixture-mentor";
        await c.query(
          "SELECT set_config('learn.actor_id',$1,true),set_config('learn.surface',$2,true)",
          [actor, kind === "submission" ? "learner" : "reviewer"],
        );
        const fp = (
          await c.query(
            "SELECT fingerprint FROM learn_prerequisite_graphs WHERE offering_id='study.online'",
          )
        ).rows[0].fingerprint;
        const row = (
          await c.query(
            "SELECT public.learn_record_" + kind + "_result($1::jsonb)data",
            [
              JSON.stringify({
                enrollmentId: "study-u1",
                taskId:
                  cmd.taskId ??
                  "study." +
                    { submission: "submit", rule: "rule", mentor: "mentor" }[
                      kind
                    ],
                graphFingerprint: fp,
                evidenceId: "fixture-producer-" + randomUUID(),
                evidenceDigest: "a".repeat(64),
                requestId: randomUUID(),
                result:
                  kind === "submission"
                    ? "submitted"
                    : kind === "rule"
                      ? "passed"
                      : "mentor_confirmed",
              }),
            ],
          )
        ).rows[0].data;
        receipts[kind] = row.receiptId;
        return row;
      }
      if (cmd.action === "withdraw") {
        await c.query(
          "SELECT set_config('learn.actor_id','fixture-learner',true),set_config('learn.surface','learner',true)",
        );
        await c.query("SELECT public.learn_prerequisite_withdraw($1)", [
          receipts.submission,
        ]);
        return { withdrawn: true };
      }
      if (cmd.action === "correct-text") {
        const course = (
          await c.query(
            "SELECT payload FROM learn_current_courses WHERE subject_id='study'",
          )
        ).rows[0].payload;
        course.lessons.find((l) => l.id === "study.text").blocks[0].markdown =
          "更正错字后的原课节，稳定身份不变。";
        await c.query(
          "UPDATE learn_content_items SET body='更正错字后的原课节，稳定身份不变。',body_digest='corrected' WHERE id='study.text.body'",
        );
        await c.query(
          "UPDATE learn_current_courses SET payload=$1::jsonb,content_digest=repeat('e',64)WHERE subject_id='study'",
          [JSON.stringify(course)],
        );
        return { corrected: true };
      }
      if (cmd.action === "ledger")
        return {
          continuations: (
            await c.query(
              "SELECT * FROM learn_lesson_continuations ORDER BY enrollment_id,lesson_id",
            )
          ).rows,
          continuationCommands: (
            await c.query(
              "SELECT actor_id,enrollment_id,count(*)::int n FROM learn_continuation_commands GROUP BY actor_id,enrollment_id",
            )
          ).rows,
          policies: (await c.query("SELECT * FROM learn_completion_policies"))
            .rows,
          specs: (
            await c.query(
              "SELECT * FROM learn_completion_specs ORDER BY receipt_id",
            )
          ).rows,
          graphs: (
            await c.query(
              "SELECT offering_id,revision,state,fingerprint FROM learn_prerequisite_graphs",
            )
          ).rows,
          receipts: (
            await c.query(
              "SELECT enrollment_id,task_id,kind,result,revoked FROM learn_prerequisite_receipts ORDER BY created_at",
            )
          ).rows,
          legacyRows: (
            await c.query(
              "SELECT count(*)::int n FROM learn_task_outcomes WHERE enrollment_id='study-u1'",
            )
          ).rows[0].n,
          downloads: (
            await c.query(
              "SELECT count(*)::int n FROM learn_download_targets WHERE asset_id LIKE 'study.%'",
            )
          ).rows[0].n,
          realCloudCalls: 0,
          modelCalls: 0,
          producerScope:
            "Owner-only local typed receipt seam; actual F03 submission/rule engine/mentor queue NOT_RUN",
        };
      throw Error("BAD_COMMAND");
    });
    await writeFile(
      path.join(process.env.LEARN_STUDY_FOLDER, "control-" + cmd.id + ".json"),
      JSON.stringify({ result }, null, 2) + "\n",
    );
  } catch (e) {
    await writeFile(
      path.join(process.env.LEARN_STUDY_FOLDER, "control-" + cmd.id + ".json"),
      JSON.stringify({ error: e.message }) + "\n",
    );
  }
});
