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
            "SELECT id,user_id,task_id,revision,state,evidence_digest,submitted_at,snapshot#>>'{task,kind}'kind FROM learn_attempts ORDER BY id",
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
