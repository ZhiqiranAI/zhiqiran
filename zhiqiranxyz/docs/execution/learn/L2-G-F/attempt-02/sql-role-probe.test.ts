import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { fixture, person } from "./platform-fixture";
import { createAttempts } from "../src/server/attempts.server";

it("L2-GF-REREVIEW real SQL mode fences deferred goal provenance for the web role", async () => {
  const f = await fixture();
  try {
    await f.pg.exec(`
      INSERT INTO learn_accounts(user_id) VALUES('u1');
      INSERT INTO learn_subjects VALUES('adp-fde','Synthetic ADP',repeat('b',64));
      INSERT INTO learn_offerings VALUES('adp-online','adp-fde','self_paced_online');
      INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
        VALUES('old-adp','u1','adp-fde','adp-online','self_paced_online','2099-01-01');
      INSERT INTO learn_goals(id,user_id,enrollment_id,objective) VALUES
        ('old-adp-goal','u1','old-adp','PRIVATE_ADP_REREVIEW'),('independent','u1',NULL,'Synthetic independent goal');
      UPDATE learn_runtime_boundary SET allow_local_controlled=true;
      CREATE ROLE learn_web_runtime;
      CREATE ROLE learn_worker_runtime;
    `);
    const create = (goalId: string) => ({
      action: "create_personal", goalId, requestId: randomUUID(),
      instructions: "Synthetic instructions", requirements: "Synthetic output",
      rubric: "Synthetic rubric", allowedAssistance: "None",
    });
    const oldCommand = create("old-adp-goal");
    const attempts = createAttempts(async () => f.db, async () => { throw Error("unexpected object access"); });
    const old = (await attempts.command(person(), null, oldCommand)).attemptId;
    await f.pg.exec(await readFile(new URL("../db/initialization/permissions.sql", import.meta.url), "utf8"));

    const query = (surface: "learner" | "account", statement: string, args: unknown[] = []) =>
      f.pg.transaction(async (tx) => {
        await tx.exec("SET LOCAL ROLE learn_web_runtime");
        await tx.query("SELECT set_config('learn.runtime_mode','real',true),set_config('learn.actor_id','u1',true),set_config('learn.surface',$1,true)", [surface]);
        return (await tx.query(statement, args)).rows;
      });
    const command = (body: object) =>
      query("learner", "SELECT learn_attempt_command(NULL,$1::jsonb) data", [JSON.stringify(body)]);
    await expect(command(create("old-adp-goal"))).rejects.toMatchObject({ code: "42501" });
    await expect(command(oldCommand)).rejects.toMatchObject({ code: "42501" });
    await expect(query("learner", "SELECT learn_goal_command($1::jsonb)", [JSON.stringify({
      action: "update", goalId: "old-adp-goal", requestId: randomUUID(), expectedRevision: 1,
      enrollmentId: null,
      profile: { objective: "Synthetic change", minutesPerWeek: null, scenario: "", audience: "",
        deliverable: "", criteria: "", timeNotes: "" },
    })])).rejects.toMatchObject({ code: "42501" });
    await expect(query("learner", "SELECT learn_attempt_read($1)", [old])).rejects.toMatchObject({ code: "42501" });
    await expect(query("account", "SELECT learn_owner_evidence_export($1)", [old])).rejects.toMatchObject({ code: "42501" });
    await expect(query("learner", "SELECT * FROM learn_attempts")).rejects.toMatchObject({ code: "42501" });

    const [{data: created}] = await command(create("independent")) as {data:{attemptId:string}}[];
    expect(await query("learner", "SELECT learn_attempt_index() data"))
      .toMatchObject([{ data: { attempts: [{ id: created.attemptId, goalId: "independent" }] } }]);
    const exported = await query("account", "SELECT learn_attempt_export() data");
    expect(exported).toMatchObject([{ data: [{ id: created.attemptId }] }]);
    expect(JSON.stringify(exported)).not.toMatch(/PRIVATE_ADP_REREVIEW|old-adp-goal/);
    expect((await f.pg.query("SELECT count(*)::int n FROM learn_attempts WHERE goal_id='old-adp-goal'")).rows)
      .toEqual([{ n: 1 }]);
  } finally {
    await f.pg.close();
  }
});
