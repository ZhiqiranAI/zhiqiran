// Explicit local controlled fixture only, not copied into production entrypoints.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1" ||
  process.env.LEARN_STUDY_REHEARSAL !== "1"
)
  throw Error("STUDY_REHEARSAL_ONLY");
const driver = await globalThis.__learnFixtureDriver();
await driver.transaction(async (c) => {
  const exec = async (sql) => {
    for (const statement of sql.split(";").filter(Boolean))
      await c.query(statement);
  };
  if (
    (await c.query("SELECT id FROM learn_subjects WHERE id='study'")).rows
      .length
  )
    return;
  const course = JSON.parse(
      await readFile(
        new URL("../content/fixtures/study-media/course.json", import.meta.url),
        "utf8",
      ),
    ),
    metadata = JSON.parse(
      await readFile(
        new URL(
          "../content/fixtures/study-media/manifest.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  await c.query(
    "INSERT INTO learn_accounts(user_id)VALUES('fixture-publisher')ON CONFLICT DO NOTHING",
  );
  await c.query(
    "UPDATE learn_runtime_boundary SET allow_local_controlled=true WHERE id",
  );
  await exec(
    "INSERT INTO learn_subjects VALUES('study','三种自学课节受控样例','study-v1');INSERT INTO learn_offerings VALUES('study.online','study','self_paced_online');INSERT INTO learn_course_editors VALUES('fixture-publisher','study','2099-01-01',false);INSERT INTO learn_people_admins VALUES('fixture-publisher','study','2099-01-01',false)",
  );
  await c.query(
    "INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)VALUES('study-u1','fixture-learner','study','study.online','self_paced_online','2099-01-01'),('study-u2','fixture-other','study','study.online','self_paced_online','2099-01-01')",
  );
  for (const lesson of course.lessons) {
    await c.query("INSERT INTO learn_lessons VALUES($1,'study')", [lesson.id]);
    await c.query(
      "INSERT INTO learn_nodes(id,subject_id,hidden)VALUES($1,'study',false)",
      [lesson.id + ".node"],
    );
    for (const block of lesson.blocks) {
      await c.query(
        "INSERT INTO learn_content_items VALUES($1,'study','learner',$2,$3,'published',false)",
        [block.id, block.markdown, "body-" + block.id],
      );
      await c.query(
        "INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)VALUES($1,'study',$2,$3,$4,'published','learner_delivery','study.online','self_paced_online','learner','read','self_paced_prerequisite','study-condition','study-nonce')",
        [block.id + ".read", block.id, lesson.id + ".node", lesson.id],
      );
    }
  }
  for (const item of metadata.files) {
    const id = "study." + item.file.replace(/\.(webm|png|vtt)$/, ""),
      key = "learn/study-fixtures/" + item.file;
    await c.query(
      "INSERT INTO learn_storage_objects VALUES($1,'course','study',$2,$3,'ready')",
      [key, item.sha256, item.size],
    );
    await c.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,play_ready,classification)VALUES($1,'study',$2,$3,$4,$5,'learner')",
      [id, key, item.sha256, item.mime, item.mime.startsWith("video/")],
    );
    await c.query("SELECT public.learn_register_study_media($1,$2,$3)", [
      id,
      item.sha256,
      item.durationMs,
    ]);
  }
  for (const kind of ["video", "mixed"])
    await c.query(
      "INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)VALUES($1,'study','study.segment-1',$2,$3,'published','learner_delivery','study.online','self_paced_online','learner','play','self_paced_prerequisite','study-condition','study-nonce')",
      ["study." + kind + ".play", "study." + kind + ".node", "study." + kind],
    );
  await c.query(
    "INSERT INTO learn_current_courses VALUES('study',$1,repeat('d',64))",
    [JSON.stringify(course)],
  );
  const policies = JSON.parse(
    await readFile(
      new URL(
        "../content/fixtures/study-media/review-policies.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await c.query(
    "INSERT INTO learn_accounts(user_id)VALUES('fixture-mentor'),('fixture-reviewer')ON CONFLICT DO NOTHING",
  );
  for (const policy of policies) {
    if (policy.kind === "mentor") {
      policy.mentorId = "fixture-reviewer";
      policy.supervisorId = "fixture-publisher";
    }
    await c.query(
      "INSERT INTO learn_review_policies VALUES($1,$2,$3,$4,1,$5::jsonb)",
      [
        policy.id,
        policy.subjectId,
        policy.offeringId,
        policy.taskId,
        JSON.stringify(policy),
      ],
    );
  }
});
process.on("SIGUSR1", async () => {
  const cmd = JSON.parse(
    await readFile(
      path.join(process.env.LEARN_STUDY_FOLDER, "command.json"),
      "utf8",
    ),
  );
  await driver.transaction(async (c) => {
    const exec = async (sql) => {
      for (const statement of sql.split(";").filter(Boolean))
        await c.query(statement);
    };
    if (cmd.action === "revoke-qa-course") {
      await c.query(
        "UPDATE learn_enrollments SET active=false WHERE id='study-u1'",
      );
      return;
    }
    if (cmd.action !== "edit-mixed") throw Error("INVALID_LOCAL_COMMAND");
    const course = (
      await c.query(
        "SELECT payload FROM learn_current_courses WHERE subject_id='study'",
      )
    ).rows[0].payload;
    course.lessons
      .find((l) => l.id === "study.mixed")
      .blocks.find((b) => b.id === "study.mixed.body-1").markdown =
      "修订后的第一步：先确认来源，再确认输入。";
    await c.query(
      "UPDATE learn_content_items SET body=$1,body_digest='edited-v2' WHERE id='study.mixed.body-1'",
      [
        course.lessons
          .find((l) => l.id === "study.mixed")
          .blocks.find((b) => b.id === "study.mixed.body-1").markdown,
      ],
    );
    await c.query(
      "UPDATE learn_current_courses SET payload=$1,content_digest=repeat('e',64)WHERE subject_id='study'",
      [JSON.stringify(course)],
    );
  });
  await writeFile(
    path.join(process.env.LEARN_STUDY_FOLDER, "command-done.json"),
    JSON.stringify({ action: cmd.action, done: true }),
  );
});
process.on("SIGUSR2", async () => {
  const ledger = await driver.transaction(async (c) => ({
    maps: (
      await c.query(
        "SELECT subject_id,lesson_id,revision,state,source_digest,manifest_digest FROM learn_study_maps ORDER BY lesson_id",
      )
    ).rows,
    audit: (
      await c.query(
        "SELECT action,count(*)::int n FROM learn_audit_events WHERE action='study.validate' GROUP BY action",
      )
    ).rows,
    taskOutcomes: (
      await c.query(
        "SELECT count(*)::int n FROM learn_task_outcomes WHERE enrollment_id IN('study-u1','study-u2')",
      )
    ).rows[0].n,
    downloads: (
      await c.query(
        "SELECT count(*)::int n FROM learn_download_targets WHERE asset_id LIKE 'study.%'",
      )
    ).rows[0].n,
    realCloudCalls: 0,
    modelCalls: 0,
  }));
  await writeFile(
    path.join(process.env.LEARN_STUDY_FOLDER, "ledger.json"),
    JSON.stringify(ledger, null, 2) + "\n",
  );
});
