import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import type { Principal } from "../src/server/auth.server";
export const person = (userId = "u1"): Principal => ({
  userId,
  sessionId: "session-" + userId,
  displayName: userId,
  expiresAt: "2099-01-01T00:00:00Z",
});
export const request = new Request(
  "http://127.0.0.1:3020/api/learner/resources",
);
export const self = { kind: "self_paced", enrollmentId: "e1" } as const;
export const cohort = {
  kind: "cohort",
  enrollmentId: "ec1",
  classId: "class1",
  teachingSessionId: "session1",
} as const;
export const personal = { kind: "personal", goalId: "g1" } as const;
export async function fixture(path?: string, initialize = true) {
  const pg = new PGlite(path);
  await pg.waitReady;
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/001-foundation.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/002-workspace.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/003-courses.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/004-publishing.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/005-arrangement.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/006-people.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/007-classroom.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/008-offline-facts.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/009-file-review.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/010-download-packages.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/011-file-lifecycle.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/012-classroom-reading.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/013-generated-documents.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/014-course-sources.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize) {
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/015-controlled-teaching.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    // Independent local fixture owner admission; never a Web/Worker capability.
    await pg.exec(
      "UPDATE learn_runtime_boundary SET allow_local_controlled=true WHERE id",
    );
  }
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/016-operations-lifecycle.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/017-self-entitlements.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL("../db/initialization/018-study-media.sql", import.meta.url),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/019-personal-prerequisites.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/020-personal-goal-plans.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/021-account-continuation.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/022-continuation-recovery.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/023-personal-attempts.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/024-evidence-reviews.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/025-attempt-transitions.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/026-tool-evidence.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/027-owner-evidence-export.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/028-evidence-lifecycle.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/029-first-retests.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/030-retest-schedules.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/031-retest-delivery.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/032-certification-mapping.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/033-question-bank.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/034-question-blueprints.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/035-practice-sessions.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/036-practice-report.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/037-practice-review.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/038-mock-snapshots.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/039-mock-delivery.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/040-mock-reports.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/041-assessment-remediation.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/042-question-corrections.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/043-certification-operations.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/044-first-batch.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/045-first-batch-revocation.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/046-first-batch-attempt-provenance.sql",import.meta.url),"utf8"));
  if (initialize)
    await pg.exec(await readFile(new URL("../db/initialization/047-study-attachments.sql", import.meta.url), "utf8"));
  const db = createDatabase({
    transaction: (work) => pg.transaction((tx) => work(tx as SqlConnection)),
  });
  return { pg, db };
}
export async function reset(pg: PGlite) {
  const tables = await pg.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'learn_%'",
  );
  await pg.exec(
    "TRUNCATE " +
      tables.rows.map((r) => "public." + r.tablename).join(",") +
      " RESTART IDENTITY CASCADE",
  );
  await pg.exec(`
 INSERT INTO learn_security_cursor VALUES(true,0);
 INSERT INTO learn_recovery_boundary VALUES(true,false,NULL);
 INSERT INTO learn_privacy_salt VALUES(true,'fixture-private-hash-salt');
 INSERT INTO learn_runtime_boundary VALUES(true,true);
 INSERT INTO learn_accounts(user_id,active) VALUES('u1',true),('u2',true),('teacher',true),('manager',true),('inactive',false);
 INSERT INTO learn_subjects VALUES('s1','Course 1','v1'),('s2','Course 2','v1');
 INSERT INTO learn_offerings VALUES('online','s1','self_paced_online'),('offline','s1','offline_cohort');
 INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES('class1','s1','offline','2099-01-01'),('class2','s1','offline','2099-01-01');
 INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('class1','u1','2099-01-01'),('class2','u1','2099-01-01');
 INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES
  ('e1','u1','s1','online','self_paced_online',NULL,'2099-01-01'),('e2','u2','s1','online','self_paced_online',NULL,'2099-01-01'),('ec1','u1','s1','offline','offline_cohort','class1','2099-01-01');
 INSERT INTO learn_subject_grants(user_id,subject_id,surface,capability,expires_at) VALUES('teacher','s1','teacher','read','2099-01-01'),('manager','s1','management','preview','2099-01-01');
 INSERT INTO learn_lessons VALUES('lesson','s1');
 INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('session1','class1','s1','offline','lesson',true),('session2','class2','s1','offline','lesson',true);
 INSERT INTO learn_nodes(id,subject_id,hidden) VALUES('node','s1',false);
 INSERT INTO learn_content_items(id,subject_id,classification,body,body_digest,site_state) VALUES
  ('student','s1','learner','student body','v1','published'),('handout','s1','teacher','teacher secret','t1','published'),
  ('stage','s1','learner','stage answer','v1','published'),('prerequisite','s1','learner','advanced','v1','published');
 INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce) VALUES
  ('self-read','s1','student','node','lesson','learner_delivery','online','self_paced_online','learner','read','self_paced_prerequisite','c1','r1'),
  ('cohort-read','s1','student','node','lesson','learner_delivery','offline','offline_cohort','learner','read','inherit_lesson','c1','r1'),
  ('stage-read','s1','stage','node','lesson','learner_delivery','offline','offline_cohort','learner','read','manual_stage','c1','r1'),
  ('advanced','s1','prerequisite','node','lesson','learner_delivery','online','self_paced_online','learner','read','self_paced_prerequisite','c1','r1');
 INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,access_scope,audience,purpose,release_mode,condition_digest,release_nonce) VALUES
  ('teacher-read','s1','handout','node','lesson','course_role','teacher','read','course_role','c1','r1'),
  ('management-preview','s1','handout','node','lesson','course_role','management','preview','course_role','c1','r1');
 INSERT INTO learn_task_templates VALUES('task','s1','online');
 UPDATE learn_access_bindings SET personal_condition='[{"taskId":"task","outcome":"passed"}]' WHERE id='advanced';
 INSERT INTO learn_task_outcomes VALUES('e2','task','passed');
 INSERT INTO learn_goals(id,user_id,objective) VALUES('g1','u1','private goal'),('g2','u2','other goal');
 INSERT INTO learn_storage_objects VALUES('learn/dev/objects/private.txt','personal','u1',repeat('a',64),5,'ready'),('learn/dev/objects/course.txt','course','s1',repeat('b',64),5,'ready');
 INSERT INTO learn_assets(id,user_id,object_key,current_sha256,mime,classification) VALUES('personal-file','u1','learn/dev/objects/private.txt',repeat('a',64),'text/plain','personal');
 INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('course-file','s1','learn/dev/objects/course.txt',repeat('b',64),'text/plain','learner');
 INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce) VALUES
 ('file-download','s1','course-file','node','lesson','learner_delivery','online','self_paced_online','learner','download','self_paced_prerequisite','cd','r1');
 UPDATE learn_access_bindings SET site_state='published';
 INSERT INTO learn_download_targets VALUES('target','file-download','course-file',repeat('b',64),'cd','a1',true);
 INSERT INTO learn_download_approvals VALUES('target','a1',true);
 `);
  if (
    (
      await pg.query<{ name: string | null }>(
        "SELECT to_regclass('public.learn_review_clock')name",
      )
    ).rows[0].name
  )
    await pg.exec(
      "INSERT INTO learn_review_clock VALUES(true,NULL)ON CONFLICT DO NOTHING",
    );
}
