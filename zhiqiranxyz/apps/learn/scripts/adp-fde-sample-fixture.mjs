import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const subject = "adp-fde";
const digest = (value) => createHash("sha256").update(value).digest("hex");

async function readFixture(full) {
  const base = new URL(full ? "../content/fixtures/adp-fde-course/" : "../content/fixtures/adp-fde-sample/", import.meta.url);
  const read = async (name) => JSON.parse(await readFile(new URL(name, base), "utf8"));
  const [content, questions] = await Promise.all([read("course.json"), read("questions.internal.json")]);
  const outline = JSON.parse(await readFile(
    new URL("../content/certifications/adp-fde-outline-v1.3.json", import.meta.url), "utf8"));
  const points = outline.points.map((point) => ({
    ...point,
    resources: point.resources.map((code) => {
      const lessonId = subject + ".lesson." + code;
      return {
        lessonId, stepId: lessonId + ".practice-step", blockId: lessonId + ".practice",
        taskId: subject + ".practice." + code,
      };
    }),
  }));
  const shared = { ...content, questions, specDigest: digest(JSON.stringify({ ...outline, points })) };
  if (!full) return shared;
  const [blueprint, practice] = await Promise.all([read("blueprint.json"), read("practice.internal.json")]);
  return { ...shared, blueprint, practice };
}

export const readAdpFdeSample = () => readFixture(false);
export const readAdpFdeCourse = () => readFixture(true);

// This fixture writes only to the explicitly selected local PGlite database.
// Its assessment snapshots drive the existing scoring code in F. Question
// drafts stay unapproved and the actual publishing rules still apply.
async function seedFixture(pg, learner, editor, full) {
  if (process.env.LEARN_ADAPTER_MODE !== "fixture" ||
      process.env.LEARN_LOCAL_FIXTURE !== "1")
    throw Error("ADP_FDE_SAMPLE_FIXTURE_REFUSED");
  const fixture = await readFixture(full);
  const { course, maps, graph, questions, specDigest } = fixture;
  const offering = graph.offeringId;
  const variant = full ? "full" : "sample";
  const blueprint = fixture.blueprint ?? {
    revision: 1, rules: {},
    manifest: {
      practice: questions.map(({ row, revision }) => ({ id: row.id, revision })), diagnostic: [], m1: [], m2: [],
    },
  };
  const source = digest(JSON.stringify(course));
  const fixtureId = "adp-fde-" + variant + "-fixture:" + digest(JSON.stringify(full
    ? { schema: 1, ...fixture } : { course, maps, graph, questions, specDigest }));
  // Full lesson bodies are served from authorized content rows. Keep their
  // references in the current-course payload without duplicating the text.
  const current = full ? {
    ...course, lessons: course.lessons.map((lesson) => ({
      ...lesson, blocks: lesson.blocks.map((block) => ({ ...block, markdown: "" })),
    })),
  } : course;
  await pg.transaction(async (db) => {
    const { rows } = await db.query(
      "SELECT actor FROM learn_question_blueprints WHERE subject_id=$1 AND revision=$2", [subject, blueprint.revision]);
    if (rows[0]?.actor === fixtureId) return;
    if ((await db.query("SELECT 1 FROM learn_subjects WHERE id=$1", [subject])).rows.length)
      throw Error("ADP_FDE_USE_A_FRESH_FIXTURE_DATABASE");
    await db.query("INSERT INTO learn_subjects VALUES($1,$2,$3)", [subject, course.subject.title, source]);
    await db.query("INSERT INTO learn_offerings VALUES($1,$2,'self_paced_online')", [offering, subject]);
    await db.query("INSERT INTO learn_course_editors VALUES($1,$2,'2099-01-01',false)", [editor, subject]);
    await db.query(`INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
      VALUES($4,$1,$2,$3,'self_paced_online','2099-01-01')`, [learner, subject, offering, offering + ".enrollment"]);
    await db.query("INSERT INTO learn_current_courses VALUES($1,$2,$3)", [subject, JSON.stringify(current), source]);
    if (full) {
      const draft = structuredClone(course);
      for (const [index, material] of fixture.practice.materials.entries()) {
        const lesson = draft.lessons.find(({ code }) => material.file.split("/").some((part) => part.startsWith(code + "_")));
        if (!lesson) throw Error("ADP_FDE_RESTRICTED_MATERIAL_WITHOUT_LESSON");
        lesson.blocks.push({
          id: lesson.id + ".restricted-material-" + (index + 1),
          title: material.file.split("/").at(-1),
          kind: "text",
          audience: "internal_answer",
          release: "manual_stage",
          source: { ref: material.file, kind: "internal_answer" },
          markdown: material.text,
        });
      }
      const payload = JSON.stringify(draft);
      await db.query(`INSERT INTO learn_subject_drafts(subject_id,payload,draft_digest,edited_by)
        VALUES($1,$2,$3,$4)`, [subject, payload, digest(payload), editor]);
    }
    for (const lesson of course.lessons) {
      const node = lesson.id + ".node";
      await db.query("INSERT INTO learn_lessons VALUES($1,$2)", [lesson.id, subject]);
      await db.query("INSERT INTO learn_nodes(id,subject_id,hidden) VALUES($1,$2,false)", [node, subject]);
      for (const block of lesson.blocks) {
        await db.query("INSERT INTO learn_content_items VALUES($1,$2,'learner',$3,$4,'published',false)",
          [block.id, subject, block.markdown, digest(block.markdown)]);
        await db.query(`INSERT INTO learn_access_bindings
          (id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,
           audience,purpose,release_mode,condition_digest,release_nonce)
          VALUES($1,$2,$3,$4,$5,'published','learner_delivery',$6,'self_paced_online',
                 'learner','read','self_paced_prerequisite',$7,'adp-fde-sample-fixture')`,
          [block.id + ".read", subject, block.id, node, lesson.id, offering, source]);
      }
      await db.query(`INSERT INTO learn_study_maps
        SELECT $1,$2,1,manifest,source,
          encode(sha256(convert_to(manifest::text||source||'1','UTF8')),'hex'),'validated'
        FROM (SELECT $3::jsonb manifest,public.learn_study_source($1,$2,$3)->>'sourceDigest' source) prepared`,
        [subject, lesson.id, JSON.stringify(maps[lesson.code])]);
    }
    if (full)
      await db.query("SELECT public.learn_prerequisite_check($1,$2)", [subject, JSON.stringify(graph)]);
    await db.query(`INSERT INTO learn_prerequisite_graphs
      SELECT $1,$2,1,$3::jsonb,public.learn_prerequisite_source($1)->>'digest',$4,'validated'`,
      [subject, offering, JSON.stringify(graph), digest(JSON.stringify(graph))]);
    for (const { row, revision } of questions) {
      await db.query("INSERT INTO learn_questions(subject_id,id,revision,state) VALUES($1,$2,$3,'draft')",
        [subject, row.id, revision]);
      await db.query(`INSERT INTO learn_question_revisions(subject_id,id,revision,author,spec_digest,body)
        VALUES($1,$2,$3,$4,$5,$6)`, [subject, row.id, revision, "source-adp-fde-v0.2", specDigest, JSON.stringify(row)]);
    }
    await db.query(`INSERT INTO learn_question_blueprints(subject_id,revision,spec_digest,source_digest,manifest,rules,actor)
      SELECT $1,$2,$3,public.learn_prerequisite_source($1)->>'digest',$4,$5,$6`, [
      subject, blueprint.revision, specDigest, JSON.stringify(blueprint.manifest), JSON.stringify(blueprint.rules), fixtureId,
    ]);
  });
}

export const seedAdpFdeSample = (pg, learner, editor) => seedFixture(pg, learner, editor, false);
export const seedAdpFdeCourse = (pg, learner, editor) => seedFixture(pg, learner, editor, true);
