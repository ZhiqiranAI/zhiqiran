import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  fixture,
  reset,
  person,
  request,
  self,
  cohort,
  personal,
} from "./platform-fixture";
import {
  createLearnerAccess,
  createTeacherAccess,
  createManagementAccess,
} from "../src/server/access.server";
import {
  createDatabase,
  createRealDatabase,
} from "../src/server/platform/database.server";
let f: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
});
const learner = () => createLearnerAccess(f.db, async () => person());
describe("actual PostgreSQL foundation and shared access policy", () => {
  it("executes SQL transactions and rolls all writes back on a constraint error", async () => {
    await expect(
      f.db.transaction(async (c) => {
        await c.query(
          "INSERT INTO public.learn_goals(id,user_id,objective) VALUES($1,$2,$3)",
          ["rollback", "u1", "x"],
        );
        await c.query(
          "INSERT INTO public.learn_goals(id,user_id,objective) VALUES($1,$2,$3)",
          ["g1", "u1", "duplicate"],
        );
      }),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
    expect(
      (await f.pg.query("SELECT id FROM learn_goals WHERE id='rollback'")).rows,
    ).toEqual([]);
  });
  it("requires actor context and does not leak transaction-local identity to the next transaction", async () => {
    await expect(
      f.db.transaction((c) =>
        c.query(
          "SELECT public.learn_resolve_access('goal','g1','read','{\"kind\":\"personal\",\"goalId\":\"g1\"}')",
        ),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await learner().authorizeAndRead(request, {
      kind: "goal",
      resourceId: "g1",
      action: "read",
      context: personal,
    });
    expect(
      (
        await f.pg.query(
          "SELECT current_setting('learn.actor_id',true) AS actor",
        )
      ).rows[0],
    ).toEqual({ actor: "" });
    expect(
      await f.db.transaction(
        async (c) => (await c.query("SHOW transaction_isolation")).rows[0],
      ),
    ).toEqual({ transaction_isolation: "repeatable read" });
  });
  it("enforces no-class enrollment shape and NULL-safe unique active self enrollment", async () => {
    await expect(
      f.db.transaction((c) =>
        c.query(
          "INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES('bad','u1','s1','online','self_paced_online','class1','2099-01-01')",
        ),
      ),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
    await expect(
      f.db.transaction((c) =>
        c.query(
          "INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until) VALUES('duplicate','u1','s1','online','self_paced_online','2099-01-01')",
        ),
      ),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  });
  it("allows a real SQL no-class/personal read while denying cross-owner references", async () => {
    expect(
      await learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      }),
    ).toMatchObject({ body: "student body" });
    expect(
      await learner().authorizeAndRead(request, {
        kind: "goal",
        resourceId: "g1",
        action: "read",
        context: personal,
      }),
    ).toMatchObject({ body: "private goal" });
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: { kind: "self_paced", enrollmentId: "e2" },
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await expect(
      learner().authorizeAndRead(request, {
        kind: "goal",
        resourceId: "g2",
        action: "read",
        context: personal,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  });
  it("revalidates revocation/deletion/account state on every request", async () => {
    await f.pg.exec(
      "UPDATE learn_enrollments SET valid_from=statement_timestamp()-interval '1 day',valid_until=statement_timestamp()-interval '1 second' WHERE id='e1'",
    );
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_enrollments SET valid_until='2099-01-01' WHERE id='e1'",
    );
    await learner().authorizeAndRead(request, {
      kind: "content",
      resourceId: "student",
      action: "read",
      context: self,
    });
    await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='e1'");
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_accounts SET active=false WHERE user_id='u1'",
    );
    await expect(
      learner().authorizeAndRead(request, {
        kind: "goal",
        resourceId: "g1",
        action: "read",
        context: personal,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  });
  it("separates learner/teacher/management surfaces without requiring teacher enrollment", async () => {
    const teacher = createTeacherAccess(f.db, async () => person("teacher"));
    expect(
      await teacher.authorizeAndRead(request, {
        kind: "content",
        resourceId: "handout",
        action: "read",
      }),
    ).toMatchObject({ body: "teacher secret" });
    await expect(
      createLearnerAccess(f.db, async () => person("teacher")).authorizeAndRead(
        request,
        {
          kind: "content",
          resourceId: "handout",
          action: "read",
          context: self,
        },
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    const manager = createManagementAccess(f.db, async () => person("manager"));
    expect(
      await manager.authorizeAndRead(request, {
        kind: "content",
        resourceId: "handout",
        action: "preview",
      }),
    ).toMatchObject({ body: "teacher secret" });
    await expect(
      manager.authorizeAndRead(request, {
        kind: "content",
        resourceId: "handout",
        action: "read",
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  });
  it("does not use another enrollment outcome or a class release to unlock self-paced prerequisites", async () => {
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "prerequisite",
        action: "read",
        context: self,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "INSERT INTO learn_task_outcomes VALUES('e1','task','passed')",
    );
    expect(
      await learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "prerequisite",
        action: "read",
        context: self,
      }),
    ).toMatchObject({ body: "advanced" });
  });
  it("checks exact cohort instance, new nonce, member and archive access instead of taking the most permissive path", async () => {
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "stage",
        action: "read",
        context: cohort,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "INSERT INTO learn_releases VALUES('session1','stage-read','r1',true)",
    );
    expect(
      await learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "stage",
        action: "read",
        context: cohort,
      }),
    ).toMatchObject({ body: "stage answer" });
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "stage",
        action: "read",
        context: { ...cohort, teachingSessionId: "session2" },
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_access_bindings SET release_nonce='r2' WHERE id='stage-read'",
    );
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "stage",
        action: "read",
        context: cohort,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_classes SET state='archived' WHERE id='class1'",
    );
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: cohort,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    expect(
      await learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      }),
    ).toMatchObject({ body: "student body" });
  });
  it("fails closed for hidden/cyclic directories and draft/trial content without explicit rights", async () => {
    await f.pg.exec("UPDATE learn_nodes SET hidden=true WHERE id='node'");
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_nodes SET hidden=false WHERE id='node';INSERT INTO learn_nodes VALUES('parent','s1','node',false);UPDATE learn_nodes SET parent_id='parent' WHERE id='node'",
    );
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_nodes SET parent_id=NULL WHERE id='node';UPDATE learn_content_items SET site_state='trial' WHERE id='student'",
    );
    await expect(
      learner().authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  });
  it("checks current object hash/approval nonce/condition and never returns an object key in learner DTO", async () => {
    const input = {
      kind: "object",
      resourceId: "course-file",
      action: "download",
      context: self,
    } as const;
    expect(await learner().authorizeAndRead(request, input)).not.toHaveProperty(
      "objectKey",
    );
    await f.pg.exec(
      "UPDATE learn_access_bindings SET site_state='draft' WHERE id='file-download'",
    );
    await expect(
      learner().authorizeAndRead(request, input),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_access_bindings SET site_state='published' WHERE id='file-download'",
    );
    await expect(
      learner().authorizeAndRead(request, input),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await f.pg.exec(
      "UPDATE learn_download_targets SET approval_nonce='fresh',active=true WHERE id='target'; INSERT INTO learn_download_approvals VALUES('target','fresh',true)",
    );
    expect(await learner().authorizeAndRead(request, input)).not.toHaveProperty(
      "objectKey",
    );
    await f.pg.exec(
      "UPDATE learn_download_targets SET approval_nonce='a2' WHERE id='target'",
    );
    await expect(
      learner().authorizeAndRead(request, input),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  });
  it("rejects anonymous principal, and fixture construction never enables real RDS", async () => {
    await expect(
      createLearnerAccess(f.db, async () => null).authorizeAndRead(request, {
        kind: "goal",
        resourceId: "g1",
        action: "read",
        context: personal,
      }),
    ).rejects.toMatchObject({ code: "AUTH_REQUIRED" });
    await expect(
      createRealDatabase("fixture").transaction(async () => true),
    ).rejects.toMatchObject({ code: "REAL_DATABASE_DISABLED" });
    await expect(
      f.db.withIdentity(person(), "learner", (c) =>
        c.query(
          "SELECT public.learn_resolve_access('goal','g1',NULL,'{\"kind\":\"personal\"}')",
        ),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  });
  it("sanitizes connection/transaction errors with no hidden retry", async () => {
    let count = 0;
    const db = createDatabase({
      transaction: async () => {
        count++;
        throw Object.assign(new Error("secret host password"), {
          code: "08006",
        });
      },
    });
    await expect(db.transaction(async () => true)).rejects.toMatchObject({
      message: "DATABASE_UNAVAILABLE",
    });
    expect(count).toBe(1);
  });
});
