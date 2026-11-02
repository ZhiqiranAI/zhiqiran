// Local read-only acceptance observer and explicit revocation. No result producer seam.
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1" ||
  process.env.LEARN_ATTEMPTS_REHEARSAL !== "1"
)
  throw Error("ATTEMPTS_FIXTURE_ONLY");
await import("./study-media-fixture.mjs");
const { writeFile } = await import("node:fs/promises"),
  path = await import("node:path"),
  driver = await globalThis.__learnFixtureDriver();
if (process.env.LEARN_ATTEMPT_TRANSITIONS === "1") {
  const setup = `
    INSERT INTO learn_offerings VALUES('study.offline','study','offline_cohort') ON CONFLICT DO NOTHING;
    INSERT INTO learn_classes(id,subject_id,offering_id,access_until)
    VALUES('study-class','study','study.offline','2099-01-01') ON CONFLICT DO NOTHING;
    INSERT INTO learn_memberships(class_id,user_id,access_until)
    VALUES('study-class','fixture-learner','2099-01-01') ON CONFLICT DO NOTHING;
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until)
    VALUES('study-offline-u1','fixture-learner','study','study.offline','offline_cohort','study-class','2099-01-01')
    ON CONFLICT DO NOTHING;
    INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened)
    VALUES('study-session','study-class','study','study.offline','study.text',true) ON CONFLICT DO NOTHING;
    INSERT INTO learn_access_bindings(
      id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,
      audience,purpose,release_mode,condition_digest,release_nonce
    ) VALUES('study.offline.read','study','study.text.body','study.text.node','study.text','published',
      'learner_delivery','study.offline','offline_cohort','learner','read','inherit_lesson','condition','nonce')
    ON CONFLICT DO NOTHING;
  `;
  await driver.transaction(async (c) => {
    for (const statement of setup
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean))
      await c.query(statement);
  });
}
process.on("message", async (cmd) => {
  try {
    const result = await driver.transaction(async (c) => {
      if (cmd.action === "revoke") {
        await c.query(
          "UPDATE learn_access_bindings SET site_state='withdrawn'WHERE content_id='study.text.body'",
        );
        return { revoked: true };
      }
      if (cmd.action !== "ledger") throw Error("BAD_COMMAND");
      return {
        attempts: (
          await c.query(
            "SELECT id,user_id,task_id,revision,state,evidence_digest,submitted_at,enrollment_id,migrated_from,evidence_reference,snapshot#>>'{task,kind}'kind FROM learn_attempts ORDER BY id",
          )
        ).rows,
        files: (
          await c.query(
            "SELECT id,attempt_id,name,size,sha256,state FROM learn_attempt_files ORDER BY id",
          )
        ).rows,
        receipts: (
          await c.query(
            "SELECT enrollment_id,task_id,kind,result,evidence_id,evidence_digest FROM learn_prerequisite_receipts",
          )
        ).rows,
        historical: (
          await c.query(
            "SELECT attempt_id,result,receipt_id FROM learn_reviews WHERE historical_only ORDER BY attempt_id",
          )
        ).rows,
        outcomes: (
          await c.query(
            "SELECT * FROM learn_task_outcomes WHERE enrollment_id IN('study-u1','study-u2')",
          )
        ).rows,
        commands: (
          await c.query("SELECT count(*)::int n FROM learn_attempt_commands")
        ).rows[0].n,
        modelCalls: 0,
        realCloudCalls: 0,
      };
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
