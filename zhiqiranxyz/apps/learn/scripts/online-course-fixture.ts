import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import type { PGlite } from "@electric-sql/pglite";
import type { Course } from "@zhiqiranxyz/core/courses";
import { compileMarkdownCourse } from "./markdown-course";

export const paidBody = "PRIVATE_PAID_LESSON_FIXTURE";
export const teacherBody = "PRIVATE_TEACHER_FIXTURE";
const lessonSlug = "model-demo";

export async function seedOnlineReader(pg: PGlite, gatePaidLesson = true) {
  const original = await compileMarkdownCourse(
    fileURLToPath(
      new URL("../content/fixtures/prompt-basics", import.meta.url),
    ),
    fileURLToPath(
      new URL(
        "../content/fixtures/study-media/prerequisites.json",
        import.meta.url,
      ),
    ),
  );
  await pg.transaction(async (db) => {
    // Fixture-owner setup models the result of an approved formal release.
    await db.exec(
      `INSERT INTO learn_accounts(user_id) VALUES ('fixture-learner'),('fixture-other') ON CONFLICT DO NOTHING`,
    );
    for (const access of ["mixed", "public", "paid"] as const) {
      const id =
        access === "mixed" ? "prompt-basics" : "prompt-basics-" + access;
      if (
        (await db.query("SELECT id FROM learn_subjects WHERE id=$1", [id])).rows
          .length
      )
        continue;
      const course: Course = JSON.parse(
        JSON.stringify(original).replaceAll("prompt-basics", id),
      );
      course.editorialState = "review_ready";
      course.teachingCheck = {
        state: "verified",
        evidence: ["local fixture only"],
      };
      const metadata = course.markdownSource!;
      metadata.access = access;
      if (access === "public")
        metadata.publicLessons = course.lessons.map((l) => l.id);
      if (access === "paid") metadata.publicLessons = [];
      const offering = metadata.offeringId;
      const paid = course.lessons.find((l) => l.id === id + "." + lessonSlug)!;
      if (access === "mixed") {
        paid.blocks[0].markdown = paidBody;
        paid.blocks.push({
          ...paid.blocks[0],
          id: paid.id + ".teacher",
          audience: "teacher",
          kind: "text",
          source: { kind: "teacher_manuscript", ref: "fixture" },
          markdown: teacherBody,
          assetId: undefined,
        });
      }

      const payload = JSON.stringify(course);
      const digest = createHash("sha256").update(payload).digest("hex");
      const candidate = id + ".release";
      const nonce = id + ".nonce";
      await db.query("INSERT INTO learn_subjects VALUES($1,$2,$3)", [
        id,
        course.subject.title,
        digest,
      ]);
      await db.query(
        "INSERT INTO learn_offerings VALUES($1,$2,'self_paced_online')",
        [offering, id],
      );
      await db.query(
        "INSERT INTO learn_subject_drafts(subject_id,payload,draft_digest,edited_by) VALUES($1,$2,$3,'fixture-learner')",
        [id, payload, digest],
      );
      await db.query("INSERT INTO learn_current_courses VALUES($1,$2,$3)", [
        id,
        payload,
        digest,
      ]);
      await db.query(
        `INSERT INTO learn_publish_candidates(
        id,subject_id,draft_digest,base_digest,draft_revision,policy_revision,plan,manifest,candidate_digest,publish_nonce,state,prepared_by
      ) VALUES($1,$2,$3,'unpublished',0,0,$4,'{}',$3,$5,'published','fixture-learner')`,
        [
          candidate,
          id,
          digest,
          JSON.stringify({
            target: "formal",
            releaseScope: "L2-self-paced-online",
            offeringIds: [offering],
          }),
          nonce,
        ],
      );
      await db.query(
        "INSERT INTO learn_course_publications VALUES($1,$2,$3,'formal','L2-self-paced-online')",
        [id, candidate, nonce],
      );
      await db.query(
        `INSERT INTO learn_publish_formal_admissions VALUES(
        $1,$2,$3,'L2-self-paced-online','fixture','fixture','fixture','fixture','fixture-learner','2099-01-01',false)`,
        [candidate, digest, nonce],
      );
      await db.query(
        `INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
        VALUES($1,'fixture-learner',$2,$3,'self_paced_online','2099-01-01')`,
        [id + ".learner", id, offering],
      );
      for (const asset of metadata.media) {
        const key = "learn/" + id + "/" + asset.file;
        await db.query(
          "INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready')",
          [key, id, asset.sha256, asset.size],
        );
        await db.query(
          `INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,play_ready,classification)
          VALUES($1,$2,$3,$4,$5,$6,'learner')`,
          [
            asset.id,
            id,
            key,
            asset.sha256,
            asset.mime,
            asset.durationMs !== null,
          ],
        );
        await db.query(
          "INSERT INTO learn_study_media_catalog(asset_id,sha256,duration_ms) VALUES($1,$2,$3)",
          [asset.id, asset.sha256, asset.durationMs],
        );
      }
      for (const lesson of course.lessons) {
        await db.query("INSERT INTO learn_lessons VALUES($1,$2)", [
          lesson.id,
          id,
        ]);
        const node = course.nodes.find((n) => n.lessonId === lesson.id)!;
        await db.query("INSERT INTO learn_nodes VALUES($1,$2,NULL,false)", [
          node.id,
          id,
        ]);
        for (const block of lesson.blocks) {
          await db.query(
            `INSERT INTO learn_content_items(id,subject_id,classification,body,body_digest,site_state)
            VALUES($1,$2,$3,$4,encode(sha256(convert_to($4,'UTF8')),'hex'),'published')`,
            [block.id, id, block.audience, block.markdown],
          );
          if (block.audience !== "learner") continue;
          await db.query(
            `INSERT INTO learn_access_bindings(
            id,subject_id,site_state,content_id,asset_id,node_id,lesson_id,access_scope,
            offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce
          ) VALUES($1,$2,'published',$3,$4,$5,$6,'learner_delivery',$7,
            'self_paced_online','learner',$8,'self_paced_prerequisite','fixture','fixture')`,
            [
              block.id + ".read",
              id,
              block.id,
              null,
              node.id,
              lesson.id,
              offering,
              "read",
            ],
          );
          if (block.assetId)
            await db.query(
              `INSERT INTO learn_access_bindings(
            id,subject_id,site_state,asset_id,node_id,lesson_id,access_scope,
            offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce
          ) VALUES($1,$2,'published',$3,$4,$5,'learner_delivery',$6,
            'self_paced_online','learner','play','self_paced_prerequisite','fixture','fixture')`,
              [
                block.id + ".play",
                id,
                block.assetId,
                node.id,
                lesson.id,
                offering,
              ],
            );
        }
      }
      for (const { lessonId, manifest } of metadata.study) {
        await db.query(
          `INSERT INTO learn_study_maps
          SELECT $1,$2,1,$3::jsonb,digest,encode(sha256(convert_to(($3::jsonb)::text||digest||'1','UTF8')),'hex'),'validated'
          FROM (SELECT public.learn_study_source($1,$2,$3::jsonb)->>'sourceDigest' digest) s`,
          [id, lessonId, JSON.stringify(manifest)],
        );
      }
      const graph = metadata.prerequisites!;
      if (access === "mixed" && gatePaidLesson)
        graph.lessonGates = [{ lessonId: paid.id, taskIds: ["study.submit"] }];
      await db.query(
        `INSERT INTO learn_prerequisite_graphs
        SELECT $1,$2,1,$3,public.learn_prerequisite_source($1)->>'digest',$4,'validated'`,
        [id, offering, JSON.stringify(graph), digest],
      );
    }
    if (
      !(
        await db.query(
          "SELECT 1 FROM learn_subjects WHERE id='prompt-basics-draft'",
        )
      ).rows.length
    ) {
      const payload = JSON.stringify(original).replaceAll(
        "prompt-basics",
        "prompt-basics-draft",
      );
      await db.exec(
        "INSERT INTO learn_subjects VALUES('prompt-basics-draft','PRIVATE_DRAFT_TITLE','unpublished')",
      );
      await db.query(
        `INSERT INTO learn_subject_drafts(subject_id,payload,draft_digest,edited_by)
        VALUES('prompt-basics-draft',$1,$2,'fixture-learner')`,
        [payload, "d".repeat(64)],
      );
      await db.exec(
        "INSERT INTO learn_lessons VALUES('prompt-basics-paid.retired','prompt-basics-paid')",
      );
    }
  });
}

export async function seedCourseSales(pg: PGlite) {
  await pg.exec(`
    INSERT INTO learn_accounts(user_id) VALUES('fixture-reviewer') ON CONFLICT DO NOTHING;
    INSERT INTO learn_course_editors VALUES('fixture-reviewer','prompt-basics','2099-01-01',false)
      ON CONFLICT DO NOTHING;
    INSERT INTO learn_course_sales VALUES
      ('prompt-basics',1990,'CNY',true,1),
      ('prompt-basics-paid',2490,'CNY',false,1)
      ON CONFLICT DO NOTHING;
  `);
}
