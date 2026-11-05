import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { fixture, person } from "./platform-fixture";
import { seedReviews } from "./reviews-fixture";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import { accountData } from "../src/server/operations.server";

it("L2-GF-001 a hidden ADP goal must not be recoverable through a personal attempt", async () => {
  const directory = await mkdtemp(join(tmpdir(), "l2-g-f-adp-goal-"));
  const f = await fixture();
  try {
    const app = await seedReviews(f, directory);
    await f.pg.exec(`
      INSERT INTO learn_subjects VALUES('adp-fde','Synthetic ADP',repeat('b',64));
      INSERT INTO learn_offerings VALUES('adp-online','adp-fde','self_paced_online');
      INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
        VALUES('old-adp','u1','adp-fde','adp-online','self_paced_online','2099-01-01');
      INSERT INTO learn_goals(id,user_id,enrollment_id,objective)
        VALUES('old-adp-goal','u1','old-adp','PRIVATE_ADP_GOAL_PROBE');
      UPDATE learn_runtime_boundary SET allow_local_controlled=false;
    `);
    const origin = "http://127.0.0.1:3020";
    const authority = createFixtureAuthority();
    const runtime = createRuntime(
      readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
      authority, fetch, async () => f.db, undefined, async () => app.objects,
    );
    const cookie = "zr_xyz_session=" + authority.login("u1");
    const get = (path: string) => runtime.api(new Request(origin + path, { headers: { cookie } }));
    const session = (await (await get("/api/auth/session")).json()).data;
    const before = await accountData(f.db, person(), true);
    expect(JSON.stringify(before)).not.toContain("PRIVATE_ADP_GOAL_PROBE");
    const response = await runtime.api(new Request(origin + "/api/personal/attempts", {
      method: "POST",
      headers: { cookie, origin, "content-type": "application/json", "x-csrf-token": session.csrfToken },
      body: JSON.stringify({
        action: "create_personal", goalId: "old-adp-goal", requestId: randomUUID(),
        instructions: "Synthetic instructions", requirements: "Synthetic output",
        rubric: "Synthetic rubric", allowedAssistance: "None",
      }),
    }));
    const body = await response.json();
    const id = body.data?.attemptId;
    const detail = id ? await get("/api/personal/attempts/" + id) : null;
    const detailContainsHiddenGoal = detail ? JSON.stringify(await detail.json()).includes("PRIVATE_ADP_GOAL_PROBE") : false;
    const exported = await accountData(f.db, person(), true);
    const stored = (await f.pg.query(
      "SELECT subject_id, enrollment_id FROM learn_attempts WHERE goal_id='old-adp-goal'",
    )).rows;
    const observed = {
      postStatus: response.status, detailStatus: detail?.status ?? null, detailContainsHiddenGoal,
      exportContainsHiddenGoal: JSON.stringify(exported).includes("PRIVATE_ADP_GOAL_PROBE"),
      stored,
    };
    console.log("L2-GF-001 " + JSON.stringify(observed));
    expect(observed).toEqual({
      postStatus: 403, detailStatus: null, detailContainsHiddenGoal: false,
      exportContainsHiddenGoal: false, stored: [],
    });
  } finally {
    await f.pg.close();
    await rm(directory, { recursive: true, force: true });
  }
});
