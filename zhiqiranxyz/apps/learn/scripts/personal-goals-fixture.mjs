// Local observation only. The browser uses real manual/entitlement APIs for all writes.
import { writeFile, readdir } from "node:fs/promises";
import path from "node:path";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1" ||
  process.env.LEARN_GOAL_REHEARSAL !== "1"
)
  throw Error("GOAL_FIXTURE_ONLY");
await import("./self-entitlements-fixture.mjs");
const driver = await globalThis.__learnFixtureDriver();
let sequence =
  Math.max(
    -1,
    ...(await readdir(process.env.LEARN_GOAL_FOLDER))
      .filter((f) => /^ledger-[0-9]+\.json$/.test(f))
      .map((f) => Number(f.slice(7, -5))),
  ) + 1;
process.on("SIGUSR1", async () => {
  const data = await driver.transaction(async (c) => ({
    goals: (
      await c.query(
        "SELECT g.id,g.user_id,g.enrollment_id,g.objective,g.revision,p.minutes_per_week,p.scenario,p.audience,p.deliverable,p.criteria,p.time_notes FROM learn_goals g JOIN learn_goal_plans p ON p.goal_id=g.id ORDER BY g.id",
      )
    ).rows,
    baselines: (
      await c.query(
        "SELECT id,goal_id,goal_revision,goal_snapshot,prompt,state,work,elapsed_minutes,allowed_tools,used_tools,entry_method FROM learn_goal_baselines ORDER BY seq",
      )
    ).rows,
    enrollments: (
      await c.query(
        "SELECT id,user_id,active,class_id FROM learn_enrollments WHERE offering_id='self-controlled.online' ORDER BY user_id",
      )
    ).rows,
    classes: (
      await c.query(
        "SELECT count(*)::int n FROM learn_classes WHERE subject_id='self-controlled'",
      )
    ).rows[0].n,
    sessions: (
      await c.query(
        "SELECT count(*)::int n FROM learn_sessions WHERE subject_id='self-controlled'",
      )
    ).rows[0].n,
    taskOutcomes: (
      await c.query("SELECT count(*)::int n FROM learn_task_outcomes")
    ).rows[0].n,
    prerequisiteReceipts: (
      await c.query("SELECT count(*)::int n FROM learn_prerequisite_receipts")
    ).rows[0].n,
    commands: (await c.query("SELECT count(*)::int n FROM learn_goal_commands"))
      .rows[0].n,
    realCloudCalls: 0,
    modelCalls: 0,
  }));
  await writeFile(
    path.join(process.env.LEARN_GOAL_FOLDER, "ledger-" + sequence++ + ".json"),
    JSON.stringify(data, null, 2) + "\n",
  );
});
