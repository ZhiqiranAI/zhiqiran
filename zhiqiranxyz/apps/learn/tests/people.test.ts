import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import {
  fixture,
  reset,
  person,
  cohort,
  request,
  self,
} from "./platform-fixture";
import {
  peopleIndex,
  peopleCommand,
  invitation,
  myClasses,
  invitationHash,
} from "../src/server/people.server";
import { createRuntime } from "../src/server/runtime.server";
import {
  createFixtureAuthority,
  readConfig,
  safeReturnTo,
} from "../src/server/auth.server";
import {
  resolveAccess,
  createLearnerAccess,
  createTeacherAccess,
} from "../src/server/access.server";
import { readFile } from "node:fs/promises";
let f: Awaited<ReturnType<typeof fixture>>;
const until = "2098-01-01T00:00:00Z",
  inviteUntil = "2090-01-01T00:00:00Z";
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(
    "INSERT INTO learn_people_admins VALUES('manager','s1','2099-01-01',false)",
  );
});
const index = () => peopleIndex(f.db, person("manager"));
async function command(input: Record<string, unknown>, user = "manager") {
  const revision = (await index()).subjects[0].revision;
  return peopleCommand(f.db, person(user), {
    subjectId: "s1",
    expectedRevision: revision,
    ...input,
  });
}
async function invite(extra: Record<string, unknown> = {}) {
  const r = await command({
    action: "invite",
    recipientId: "u2",
    classId: "class1",
    accessUntil: until,
    inviteUntil,
    ...extra,
  });
  return { id: r.invitationId!, token: r.invitationPath!.split("/").at(-1)! };
}
it("F0401-INVITE binds recipient, stores hash only and atomically creates cohort entitlement exactly once", async () => {
  const i = await invite();
  expect((await index()).subjects[0].invitations[0]).not.toHaveProperty(
    "token_hash",
  );
  expect(JSON.stringify(await index())).not.toContain(i.token);
  expect(
    (
      await f.pg.query<{ token_hash: string }>(
        "SELECT token_hash FROM learn_invitations",
      )
    ).rows[0].token_hash,
  ).toBe(invitationHash(i.token));
  await expect(
    invitation(f.db, person("u1"), i.token, true),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect((await invitation(f.db, person("u2"), i.token)).state).toBe("pending");
  expect((await myClasses(f.db, person("u2"), "learner")).learner).toHaveLength(
    0,
  );
  await invitation(f.db, person("u2"), i.token, true);
  await invitation(f.db, person("u2"), i.token, true);
  const mine = await myClasses(f.db, person("u2"), "learner");
  expect(mine.learner).toHaveLength(1);
  expect(mine.teacher).toEqual([]);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_enrollments WHERE user_id='u2' AND class_id='class1'",
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_audit_events WHERE action='people.invitation.accept'",
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_enrollments WHERE id='e2' AND active AND class_id IS NULL",
      )
    ).rows,
  ).toHaveLength(1);
});
it("F0401-AUTH denies global admin/preview/editor/teacher and cross-course mutation, stale CAS and forged fields", async () => {
  for (const user of ["u1", "teacher", "inactive"])
    await expect(peopleIndex(f.db, person(user))).rejects.toMatchObject({
      code: "ACCESS_DENIED",
    });
  await f.pg.exec(
    "INSERT INTO learn_course_editors VALUES('u1','s1','2099-01-01',false)",
  );
  await expect(peopleIndex(f.db, person())).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    peopleCommand(f.db, person("manager"), {
      action: "create_class",
      subjectId: "s2",
      expectedRevision: 0,
      classId: "x",
      offeringId: "online",
      title: "X",
      accessUntil: until,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    command({
      action: "class_teacher",
      classId: "class1",
      userId: "teacher",
      active: true,
      accessUntil: until,
      role: "admin",
    }),
  ).rejects.toMatchObject({ code: "INVALID_PEOPLE" });
  await expect(
    command({
      action: "duty",
      userId: "inactive",
      duty: "teacher",
      active: true,
      accessUntil: until,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await invite();
  await expect(
    peopleCommand(f.db, person("manager"), {
      action: "invite",
      subjectId: "s1",
      expectedRevision: 0,
      classId: "class1",
      recipientId: "u2",
      accessUntil: until,
      inviteUntil,
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(
    command({
      action: "duty",
      userId: "manager",
      duty: "publish",
      active: true,
      accessUntil: until,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0401-PROJECTION allows verified new SSO identity while stopped account stays stopped, never email registration", async () => {
  const fresh = await invite({ recipientId: "new-sso" });
  await invitation(f.db, person("new-sso"), fresh.token, true);
  expect(
    (await myClasses(f.db, person("new-sso"), "learner")).learner,
  ).toHaveLength(1);
  const stopped = await invite({ recipientId: "inactive" });
  await expect(
    invitation(f.db, person("inactive"), stopped.token, true),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    (
      await f.pg.query<{ active: boolean }>(
        "SELECT active FROM learn_accounts WHERE user_id='inactive'",
      )
    ).rows[0].active,
  ).toBe(false);
});
it("F0401-REVOKE expiry, revoked invites and retired invitation acceptance cannot resurrect removed membership", async () => {
  const i = await invite();
  await command({ action: "revoke_invite", invitationId: i.id });
  await expect(
    invitation(f.db, person("u2"), i.token, true),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const expired = await invite();
  await f.pg.query(
    "UPDATE learn_invitations SET invite_until='2000-01-01' WHERE id=$1",
    [expired.id],
  );
  await expect(
    invitation(f.db, person("u2"), expired.token, true),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const accepted = await invite();
  await invitation(f.db, person("u2"), accepted.token, true);
  const pending = await invite();
  await command({
    action: "member",
    classId: "class1",
    userId: "u2",
    active: false,
    accessUntil: until,
  });
  await invitation(f.db, person("u2"), accepted.token, true);
  expect((await myClasses(f.db, person("u2"), "learner")).learner).toEqual([]);
  await expect(
    invitation(f.db, person("u2"), pending.token, true),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const newGrant = await invite();
  await invitation(f.db, person("u2"), newGrant.token, true);
  await command({
    action: "member",
    classId: "class1",
    userId: "u2",
    active: true,
    accessUntil: until,
  });
  expect((await myClasses(f.db, person("u2"), "learner")).learner).toHaveLength(
    1,
  );
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_enrollments WHERE user_id='u2' AND class_id='class1' AND active",
      )
    ).rows,
  ).toHaveLength(1);
});
it("F0401-CLASS creates only offline class, denies reused online offering and rolls back all failed writes", async () => {
  await command({
    action: "create_class",
    classId: "newclass",
    offeringId: "new-offline",
    title: "New class",
    accessUntil: until,
  });
  expect(
    (await index()).subjects[0].classes.find((c) => c.id === "newclass")
      ?.members,
  ).toEqual([]);
  const rev = (await index()).subjects[0].revision;
  await expect(
    command({
      action: "create_class",
      classId: "bad",
      offeringId: "online",
      title: "Bad",
      accessUntil: until,
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect((await index()).subjects[0].revision).toBe(rev);
  expect(
    (await f.pg.query("SELECT * FROM learn_classes WHERE id='bad'")).rows,
  ).toEqual([]);
  await expect(
    invite({ accessUntil: "2100-01-01T00:00:00Z" }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0401-ALUMNI uses explicit deadline and current entitlement, self-paced/personal/second class unaffected", async () => {
  const before = (await f.pg.query("SELECT * FROM learn_goals ORDER BY id"))
    .rows;
  const learner = createLearnerAccess(f.db, async () => person());
  expect(
    (
      await learner.authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: cohort,
      })
    ).body,
  ).toBe("student body");
  await command({
    action: "class_policy",
    classId: "class1",
    state: "archived",
    alumniAccess: false,
    accessUntil: until,
  });
  expect((await myClasses(f.db, person(), "learner")).learner).toEqual([]);
  await expect(
    f.db.withIdentity(person(), "learner", (c) =>
      resolveAccess(c, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: cohort,
      }),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await command({
    action: "class_policy",
    classId: "class1",
    state: "archived",
    alumniAccess: true,
    accessUntil: until,
  });
  expect((await myClasses(f.db, person(), "learner")).learner).toHaveLength(1);
  expect(
    (
      await learner.authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: cohort,
      })
    ).body,
  ).toBe("student body");
  await expect(
    learner.authorizeAndRead(request, {
      kind: "content",
      resourceId: "stage",
      action: "read",
      context: cohort,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await command({
    action: "member",
    classId: "class1",
    userId: "u1",
    active: false,
    accessUntil: until,
  });
  expect(
    (
      await f.pg.query(
        "SELECT active FROM learn_memberships WHERE class_id='class2' AND user_id='u1'",
      )
    ).rows[0],
  ).toEqual({ active: true });
  expect(
    (await f.pg.query("SELECT * FROM learn_goals ORDER BY id")).rows,
  ).toEqual(before);
  expect(
    (await f.pg.query("SELECT active FROM learn_enrollments WHERE id='e1'"))
      .rows[0],
  ).toEqual({ active: true });
  await expect(
    learner.authorizeAndRead(request, {
      kind: "content",
      resourceId: "student",
      action: "read",
      context: cohort,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    (
      await learner.authorizeAndRead(request, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: self,
      })
    ).body,
  ).toBe("student body");
});
it("F0401-TEACHER requires course AND class grants, revocation/expiry takes effect next read without student entitlement", async () => {
  expect((await myClasses(f.db, person("teacher"), "teacher")).teacher).toEqual(
    [],
  );
  await command({
    action: "class_teacher",
    classId: "class1",
    userId: "teacher",
    active: true,
    accessUntil: until,
  });
  expect(
    (await myClasses(f.db, person("teacher"), "teacher")).teacher.map(
      (c) => c.id,
    ),
  ).toEqual(["class1"]);
  expect((await myClasses(f.db, person("teacher"), "learner")).learner).toEqual(
    [],
  );
  await expect(
    command({
      action: "class_teacher",
      classId: "class2",
      userId: "u1",
      active: true,
      accessUntil: until,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const teacher = createTeacherAccess(f.db, async () => person("teacher"));
  expect(
    (
      await teacher.authorizeAndRead(request, {
        kind: "content",
        resourceId: "handout",
        action: "read",
      })
    ).body,
  ).toBe("teacher secret");
  await command({
    action: "duty",
    userId: "teacher",
    duty: "teacher",
    active: false,
    accessUntil: until,
  });
  await expect(
    teacher.authorizeAndRead(request, {
      kind: "content",
      resourceId: "handout",
      action: "read",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await command({
    action: "duty",
    userId: "teacher",
    duty: "teacher",
    active: true,
    accessUntil: until,
  });
  expect((await myClasses(f.db, person("teacher"), "teacher")).teacher).toEqual(
    [],
  );
  await command({
    action: "class_teacher",
    classId: "class1",
    userId: "teacher",
    active: true,
    accessUntil: until,
  });
  await f.pg.exec("UPDATE learn_class_teachers SET expires_at='2000-01-01'");
  expect((await myClasses(f.db, person("teacher"), "teacher")).teacher).toEqual(
    [],
  );
});
it("F0401-DUTIES maps independent existing editor/preview/publish duties and invalidates revoked issuer invitations", async () => {
  for (const duty of [
    "editor",
    "preview",
    "content_review",
    "safety_review",
    "teaching_review",
    "artifact_review",
    "publish",
    "people_admin",
  ]) {
    await command({
      action: "duty",
      userId: "u2",
      duty,
      active: true,
      accessUntil: until,
    });
  }
  expect(
    (await peopleIndex(f.db, person("u2"))).subjects.map((s) => s.id),
  ).toEqual(["s1"]);
  const granted = (await index()).subjects[0].duties.filter(
    (d) => d.userId === "u2",
  );
  expect(granted).toHaveLength(8);
  for (const duty of [
    "editor",
    "preview",
    "content_review",
    "safety_review",
    "teaching_review",
    "artifact_review",
    "publish",
  ]) {
    await command({
      action: "duty",
      userId: "u2",
      duty,
      active: false,
      accessUntil: until,
    });
  }
  expect(
    (await index()).subjects[0].duties
      .filter((d) => d.userId === "u2" && d.duty !== "people_admin")
      .every((d) => !d.active),
  ).toBe(true);
  const i = await invite();
  await command({
    action: "duty",
    userId: "manager",
    duty: "people_admin",
    active: false,
    accessUntil: until,
  });
  await expect(index()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    invitation(f.db, person("u2"), i.token, true),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0401-ROLE-INVITE accepts one explicit duty without class or other rights, used role invite cannot revive revoked role", async () => {
  const r = await command({
    action: "invite",
    recipientId: "new-editor",
    duty: "editor",
    accessUntil: until,
    inviteUntil,
  });
  const token = r.invitationPath!.split("/").at(-1)!;
  await invitation(f.db, person("new-editor"), token, true);
  expect(
    (await myClasses(f.db, person("new-editor"), "learner")).learner,
  ).toEqual([]);
  await expect(peopleIndex(f.db, person("new-editor"))).rejects.toThrow();
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_publish_grants WHERE user_id='new-editor'",
      )
    ).rows,
  ).toEqual([]);
  await command({
    action: "duty",
    userId: "new-editor",
    duty: "editor",
    active: false,
    accessUntil: until,
  });
  await invitation(f.db, person("new-editor"), token, true);
  expect(
    (
      await f.pg.query(
        "SELECT revoked FROM learn_course_editors WHERE user_id='new-editor'",
      )
    ).rows[0],
  ).toEqual({ revoked: true });
});
it("F0401-POLICY retirement survives A-B-A, account/issuer/class/member deadlines all deny next request", async () => {
  const i = await invite();
  await command({
    action: "class_policy",
    classId: "class1",
    state: "archived",
    alumniAccess: false,
    accessUntil: until,
  });
  await command({
    action: "class_policy",
    classId: "class1",
    state: "active",
    alumniAccess: false,
    accessUntil: until,
  });
  await expect(invitation(f.db, person("u2"), i.token, true)).rejects.toThrow();
  const fresh = await invite();
  await invitation(f.db, person("u2"), fresh.token, true);
  await f.pg.exec(
    "UPDATE learn_memberships SET access_until='2000-01-01' WHERE user_id='u2'",
  );
  expect((await myClasses(f.db, person("u2"), "learner")).learner).toEqual([]);
  await f.pg.exec("UPDATE learn_people_admins SET expires_at='2000-01-01'");
  await expect(index()).rejects.toThrow();
});
it("F0401-SQL Web has only named commands, no helper/table grants, SQL bypass cannot elevate", async () => {
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime NOLOGIN; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime NOLOGIN; END IF; END $$",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  const privileges = await f.pg.query<{
    tablewrite: boolean;
    helper: boolean;
    command: boolean;
  }>(
    "SELECT has_table_privilege('learn_web_runtime','learn_people_admins','INSERT') tablewrite,has_function_privilege('learn_web_runtime','learn_set_course_duty(text,text,text,boolean,timestamptz)','EXECUTE') helper,has_function_privilege('learn_web_runtime','learn_people_command(jsonb,text,text)','EXECUTE') command",
  );
  expect(privileges.rows[0]).toEqual({
    tablewrite: false,
    helper: false,
    command: true,
  });
  expect(
    await f.db.withIdentity(person("manager"), "management", async (c) => {
      await c.query("SET LOCAL ROLE learn_web_runtime");
      return (
        await c.query<{ data: { subjects: unknown[] } }>(
          "SELECT learn_people_index() AS data",
        )
      ).rows[0].data.subjects.length;
    }),
  ).toBe(1);
  await expect(
    f.db.withIdentity(person("manager"), "management", async (c) => {
      await c.query("SET LOCAL ROLE learn_web_runtime");
      return c.query("UPDATE learn_people_admins SET revoked=false");
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    f.db.withIdentity(person("manager"), "management", async (c) => {
      await c.query("SET LOCAL ROLE learn_web_runtime");
      return c.query(
        "SELECT learn_set_course_duty('s1','u1','publish',true,'2099-01-01')",
      );
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    f.db.withIdentity(person("u1"), "management", (c) =>
      c.query("SELECT learn_people_command($1::jsonb,NULL,NULL)", [
        JSON.stringify({
          action: "duty",
          subjectId: "s1",
          expectedRevision: 0,
          userId: "u1",
          duty: "people_admin",
          active: true,
          accessUntil: until,
        }),
      ]),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0401-API SSR loader and APIs require SSO, ignore global admin, guard writes with CSRF and origin and redact tokens", async () => {
  const authority = createFixtureAuthority(),
    runtime = createRuntime(readConfig({}), authority, fetch, async () => f.db);
  const cookie = "zr_xyz_session=" + authority.login("manager");
  const req = (path: string, init: RequestInit = {}) =>
    new Request("http://127.0.0.1:3020" + path, {
      ...init,
      headers: { cookie, ...init.headers },
    });
  const page = await runtime.people(req("/manage/classes"));
  expect(page.subjects).toHaveLength(1);
  const body = JSON.stringify({
    action: "invite",
    subjectId: "s1",
    expectedRevision: 0,
    classId: "class1",
    recipientId: "u2",
    accessUntil: until,
    inviteUntil,
  });
  expect(
    (await runtime.api(req("/api/manage/classes", { method: "POST", body })))
      .status,
  ).toBe(403);
  expect(
    (
      await runtime.api(
        req("/api/manage/classes", {
          method: "POST",
          body,
          headers: {
            origin: "https://evil.invalid",
            "X-CSRF-Token": page.csrfToken,
          },
        }),
      )
    ).status,
  ).toBe(403);
  const issued = await runtime.api(
    req("/api/manage/classes", {
      method: "POST",
      body,
      headers: {
        origin: "http://127.0.0.1:3020",
        "X-CSRF-Token": page.csrfToken,
      },
    }),
  );
  expect(issued.status).toBe(200);
  expect(issued.headers.get("referrer-policy")).toBe("no-referrer");
  const path = (await issued.json()).data.invitationPath;
  const u2cookie = "zr_xyz_session=" + authority.login("u2");
  const preview = await runtime.invitationPage(
    req(path, { headers: { cookie: u2cookie } }),
    path.split("/").at(-1),
  );
  const accepted = await runtime.api(
    req("/api" + path, {
      method: "POST",
      headers: {
        cookie: u2cookie,
        origin: "http://127.0.0.1:3020",
        "X-CSRF-Token": preview.csrfToken,
      },
    }),
  );
  expect(accepted.status).toBe(200);
  expect(
    (await runtime.api(new Request("http://127.0.0.1:3020/api/manage/classes")))
      .status,
  ).toBe(401);
  expect(
    (
      await runtime.api(
        req("/api/manage/classes", { headers: { cookie: u2cookie } }),
      )
    ).status,
  ).toBe(403);
  const workspace = await runtime.workspace(req("/workspace"));
  expect(workspace.entries.some((e) => e.href === "/manage/classes")).toBe(
    true,
  );
  expect(safeReturnTo(path, readConfig({}))).toBe(
    "http://127.0.0.1:3020" + path,
  );
  expect(() => safeReturnTo("//evil.invalid" + path, readConfig({}))).toThrow();
});
