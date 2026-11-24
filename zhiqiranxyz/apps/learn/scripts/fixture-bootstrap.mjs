import { createFileSecurityArchive } from "./security-archive.mjs";
import { createHash } from "node:crypto";
import { assertClassroomFixtureSchema } from "./fixture-schema.mjs";
// Loaded only by the F launcher. Never copied into a production runtime image.
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw new Error("FIXTURE_BOOTSTRAP_REFUSED");
const app = fileURLToPath(new URL("../", import.meta.url));
let store;
globalThis.__learnFixtureDriver = async () => {
  store ??= (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const folder =
      process.env.LEARN_FIXTURE_DIRECTORY ??
      path.join(app, ".artifacts/development-db");
    await mkdir(folder, { recursive: true });
    const pg = new PGlite(folder);
    await pg.waitReady;
    if (
      !(await pg.query("SELECT to_regclass('public.learn_accounts') AS name"))
        .rows[0].name
    ) {
      await pg.exec(
        await readFile(
          new URL("../db/initialization/001-foundation.sql", import.meta.url),
          "utf8",
        ),
      );
      await pg.exec(
        await readFile(new URL("./fixture-seed.sql", import.meta.url), "utf8"),
      );
    }
    await pg.exec(
      await readFile(
        new URL("../db/initialization/002-workspace.sql", import.meta.url),
        "utf8",
      ),
    );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_subject_drafts') AS name",
        )
      ).rows[0].name
    ) {
      await pg.exec(
        await readFile(
          new URL("../db/initialization/003-courses.sql", import.meta.url),
          "utf8",
        ),
      );
    }
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_publish_candidates') AS name",
        )
      ).rows[0].name
    ) {
      await pg.exec(
        await readFile(
          new URL("../db/initialization/004-publishing.sql", import.meta.url),
          "utf8",
        ),
      );
    }
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_artifact_versions') AS name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL("../db/initialization/005-arrangement.sql", import.meta.url),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query("SELECT to_regclass('public.learn_invitations') AS name")
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL("../db/initialization/006-people.sql", import.meta.url),
          "utf8",
        ),
      );
    await assertClassroomFixtureSchema(pg);
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_delivery_epochs') AS name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL("../db/initialization/007-classroom.sql", import.meta.url),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_offline_delivery_notes') AS name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/008-offline-facts.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_file_review_requests') AS name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL("../db/initialization/009-file-review.sql", import.meta.url),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_package_jobs') AS name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/010-download-packages.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_object_collections') name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/011-file-lifecycle.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT coalesce(to_regprocedure('public.learn_projection_scope(text,text)'), to_regprocedure('public.learn_online_download_binding(text)')) name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/012-classroom-reading.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_document_exports') name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/013-generated-documents.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_course_source_imports') name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/014-course-sources.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_runtime_boundary') name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/015-controlled-teaching.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    if (
      !(
        await pg.query(
          "SELECT to_regclass('public.learn_recovery_boundary') name",
        )
      ).rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/016-operations-lifecycle.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    // Explicit fixture-only instance admission. This launcher refuses real mode.
    await pg.exec(
      "UPDATE learn_runtime_boundary SET allow_local_controlled=true WHERE id",
    );
    const close = async () => {
      await pg.close();
      process.exit(0);
    };
    process.once("SIGTERM", close);
    process.once("SIGINT", close);
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/017-self-entitlements.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await pg.exec(
      await readFile(
        new URL("../db/initialization/018-study-media.sql", import.meta.url),
        "utf8",
      ),
    );
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/019-personal-prerequisites.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/020-personal-goal-plans.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/021-account-continuation.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/022-continuation-recovery.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    if (
      !(await pg.query("SELECT to_regclass('public.learn_attempts') name"))
        .rows[0].name
    )
      await pg.exec(
        await readFile(
          new URL(
            "../db/initialization/023-personal-attempts.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/024-evidence-reviews.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await pg.exec(
      await readFile(
        new URL(
          "../db/initialization/025-attempt-transitions.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await pg.exec(await readFile(new URL("../db/initialization/026-tool-evidence.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/027-owner-evidence-export.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/028-evidence-lifecycle.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/029-first-retests.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/030-retest-schedules.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/031-retest-delivery.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/032-certification-mapping.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/033-question-bank.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/034-question-blueprints.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/035-practice-sessions.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/036-practice-report.sql",import.meta.url),"utf8"));
    await pg.exec(await readFile(new URL("../db/initialization/037-practice-review.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_mock_attempts') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/038-mock-snapshots.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_mock_blocks') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/039-mock-delivery.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regprocedure('public.learn_mock_report(uuid,boolean,jsonb,jsonb,text)') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/040-mock-reports.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_assessment_plans') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/041-assessment-remediation.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_question_safety') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/042-question-corrections.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_question_feedback') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/043-certification-operations.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_first_batch_offerings') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/044-first-batch.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regprocedure('public.learn_first_batch_retire_enrollments()') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/045-first-batch-revocation.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regprocedure('public.learn_first_batch_guard_attempt_insert()') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/046-first-batch-attempt-provenance.sql",import.meta.url),"utf8"));
    if (!(await pg.query("SELECT to_regprocedure('public.learn_study_delivery_read(text,text,jsonb)') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/047-study-attachments.sql", import.meta.url), "utf8"));
    if (!(await pg.query("SELECT to_regprocedure('public.learn_online_download_binding(text)') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/048-retire-offline-teaching.sql", import.meta.url), "utf8"));
    if ((await pg.query("SELECT to_regprocedure('public.learn_projection_scope(text,text)') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/049-online-retirement-fence.sql", import.meta.url), "utf8"));
    if (!(await pg.query("SELECT to_regprocedure('public.learn_read_online_course(text,text,boolean)') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/050-online-course-reader.sql", import.meta.url), "utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_course_orders') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/051-course-test-orders.sql", import.meta.url), "utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_course_payments') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/052-course-test-payments.sql", import.meta.url), "utf8"));
    if (!(await pg.query("SELECT to_regclass('public.learn_payment_check_queue') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/053-course-payment-reconciliation.sql", import.meta.url), "utf8"));
    if (!(await pg.query("SELECT to_regprocedure('public.learn_online_legacy_target(text,text)') name")).rows[0].name)
      await pg.exec(await readFile(new URL("../db/initialization/054-markdown-course-release.sql", import.meta.url), "utf8"));
    if (process.env.LEARN_MARKDOWN_READER === "1") {
      const { seedOnlineReader, seedCourseSales } = await import("./online-course-fixture.ts");
      await seedOnlineReader(pg, process.env.LEARN_TEST_CHECKOUT !== "1");
      if (process.env.LEARN_TEST_CHECKOUT === "1") {
        await seedCourseSales(pg);
        await pg.exec("INSERT INTO learn_operations_grants VALUES('fixture-reviewer','2099-01-01',false) ON CONFLICT DO NOTHING");
      }
    }
    if (process.env.LEARN_ADP_FDE_SAMPLE === "1" || process.env.LEARN_ADP_FDE_COURSE === "1") {
      const { seedAdpFdeSample, seedAdpFdeCourse } = await import("./adp-fde-sample-fixture.mjs");
      const seed = process.env.LEARN_ADP_FDE_COURSE === "1" ? seedAdpFdeCourse : seedAdpFdeSample;
      await seed(pg, "fixture-learner", "fixture-other");
      if (process.env.LEARN_ADP_FDE_COURSE === "1") {
        await pg.transaction(async (tx) => {
          await tx.query("INSERT INTO learn_accounts(user_id) VALUES('fixture-reviewer') ON CONFLICT DO NOTHING");
          await tx.query(`INSERT INTO learn_publish_grants VALUES('fixture-reviewer','adp-fde','artifact_review','2099-01-01',false)
            ON CONFLICT DO NOTHING`);
        });
      }
    }
    const archive = createFileSecurityArchive(
      path.join(app, ".artifacts/security-archives",
        createHash("sha256").update(path.resolve(folder)).digest("hex")),
    );
    // The fixture worker and bundled Web each wrap the same driver. Keep
    // archive stage/commit exclusive across both without sharing error classes.
    let archiveQueue = Promise.resolve();
    return {
      transaction: (work) => pg.transaction((tx) => work(tx)),
      securityArchive: {
        ...archive,
        exclusive(work) {
          const result = archiveQueue.then(work);
          archiveQueue = result.then(() => undefined, () => undefined);
          return result;
        },
      },
    };
  })();
  return store;
};

if (process.env.LEARN_TEST_CHECKOUT === "1") {
  const { createDatabase } = await import("../src/server/platform/database.server.ts");
  const { startPaymentChecks } = await import("../src/server/course-payment-operations.server.ts");
  startPaymentChecks(createDatabase(await globalThis.__learnFixtureDriver()));
}
