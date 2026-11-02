// Controlled owner clock and read-only observer. No result producer or Web clock endpoint.
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1" ||
  process.env.LEARN_REVIEWS_REHEARSAL !== "1"
)
  throw Error("REVIEWS_FIXTURE_ONLY");
await import("./study-media-fixture.mjs");
const { writeFile } = await import("node:fs/promises"),
  path = await import("node:path"),
  driver = await globalThis.__learnFixtureDriver();
await driver.transaction((c) =>
  c.query(
    "INSERT INTO learn_operations_grants VALUES('fixture-publisher','2099-01-01',false)ON CONFLICT DO NOTHING",
  ),
);
process.on("message", async (cmd) => {
  try {
    const result = await driver.transaction(async (c) => {
      if (cmd.action === "clock") {
        if (
          typeof cmd.kind !== "string" ||
          !/^2026-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(cmd.kind)
        )
          throw Error("BAD_CLOCK");
        await c.query("UPDATE learn_review_clock SET fixture_now=$1", [
          cmd.kind,
        ]);
        return { fixtureTime: cmd.kind, webClockEndpoint: false };
      }
      if (cmd.action !== "ledger") throw Error("BAD_COMMAND");
      return {
        attempts: (
          await c.query(
            "SELECT id,enrollment_id,subject_id,task_id,state,evidence_digest,submitted_at FROM learn_attempts ORDER BY created_at,id",
          )
        ).rows,
        assignments: (
          await c.query(
            "SELECT attempt_id,user_id,recipient_id,revision,expires_at,revoked,created_at,first_due_at,initial_feedback_at,escalated_at FROM learn_review_assignments ORDER BY attempt_id",
          )
        ).rows,
        reviews: (
          await c.query(
            "SELECT id,attempt_id,method,result,reviewer_id,encode(sha256(convert_to(public_feedback,'UTF8')),'hex')public_digest,encode(sha256(convert_to(internal_note,'UTF8')),'hex')internal_digest,supersedes_id,created_at,valid,receipt_id,review_seq FROM learn_reviews ORDER BY review_seq",
          )
        ).rows,
        receipts: (
          await c.query(
            "SELECT id,enrollment_id,task_id,kind,result,evidence_id,evidence_digest,revoked FROM learn_prerequisite_receipts",
          )
        ).rows,
        notifications: (
          await c.query("SELECT * FROM learn_review_notifications")
        ).rows,
        outcomes: (
          await c.query(
            "SELECT * FROM learn_task_outcomes WHERE enrollment_id IN('study-u1','study-u2')",
          )
        ).rows,
        enrollments: (
          await c.query(
            "SELECT count(*)::int n FROM learn_enrollments WHERE subject_id='study'",
          )
        ).rows[0].n,
        classes: (
          await c.query(
            "SELECT count(*)::int n FROM learn_classes WHERE subject_id='study'",
          )
        ).rows[0].n,
        realCloudCalls: 0,
        modelCalls: 0,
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
