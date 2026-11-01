// Explicit controlled localhost rehearsal only; never imported by production or ordinary startup.
import { readFile, writeFile } from "node:fs/promises";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1" ||
  process.env.LEARN_SELF_REHEARSAL !== "1"
)
  throw Error("SELF_REHEARSAL_ONLY");
const driver = await globalThis.__learnFixtureDriver();
await driver.transaction(async (c) => {
  const exists = (
    await c.query(
      "SELECT id FROM learn_offerings WHERE id='self-controlled.online'",
    )
  ).rows.length;
  if (exists) return;
  const course = JSON.parse(
    (
      await readFile(
        new URL("../content/fixtures/sample-inquiry.json", import.meta.url),
        "utf8",
      )
    ).replaceAll("sample-inquiry", "self-controlled"),
  );
  course.subject.deliveryModes = ["self_paced"];
  course.subject.title = "独立自学受控样课";
  course.lessons = [course.lessons[0]];
  course.lessons[0].blocks = [course.lessons[0].blocks[0]];
  course.nodes = [course.nodes[0]];
  const subject = course.subject.id,
    lesson = course.lessons[0],
    node = course.nodes[0],
    block = lesson.blocks[0];
  block.markdown =
    "SELF_CONTROLLED_BODY：独立自学可立即读取，尚不代表完整课程或任务达标。";
  await c.query(
    "UPDATE learn_runtime_boundary SET allow_local_controlled=true WHERE id",
  );
  await c.query("INSERT INTO learn_subjects VALUES($1,$2,$3)", [
    subject,
    course.subject.title,
    "self-controlled-v1",
  ]);
  await c.query(
    "INSERT INTO learn_offerings VALUES('self-controlled.online',$1,'self_paced_online')",
    [subject],
  );
  await c.query("INSERT INTO learn_lessons VALUES($1,$2)", [
    lesson.id,
    subject,
  ]);
  await c.query(
    "INSERT INTO learn_nodes(id,subject_id,hidden)VALUES($1,$2,false)",
    [node.id, subject],
  );
  await c.query(
    "INSERT INTO learn_content_items VALUES($1,$2,'learner',$3,'self-body-v1','published',false)",
    [block.id, subject, block.markdown],
  );
  await c.query(
    "INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)VALUES('self-controlled.read',$1,$2,$3,$4,'published','learner_delivery','self-controlled.online','self_paced_online','learner','read','self_paced_prerequisite','self-condition-v1','self-release-v1')",
    [subject, block.id, node.id, lesson.id],
  );
  await c.query(
    "INSERT INTO learn_current_courses VALUES($1,$2,repeat('c',64))",
    [subject, JSON.stringify(course)],
  );
  await c.query(
    "INSERT INTO learn_self_policies VALUES('self-controlled.online','login_claim',30,1)",
  );
  await c.query(
    "INSERT INTO learn_accounts(user_id)VALUES('fixture-publisher') ON CONFLICT DO NOTHING",
  );
  await c.query(
    "INSERT INTO learn_people_admins VALUES('fixture-publisher',$1,'2099-01-01',false)",
    [subject],
  );
});
process.on("SIGUSR2", async () => {
  const report = await driver.transaction(async (c) => ({
    enrollments: (
      await c.query(
        "SELECT id,user_id,mode,class_id,valid_from,valid_until,active,self_revision FROM learn_enrollments WHERE offering_id='self-controlled.online' ORDER BY user_id",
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
    audit: (
      await c.query(
        "SELECT action,count(*)::int n FROM learn_audit_events WHERE action LIKE 'self.%' GROUP BY action ORDER BY action",
      )
    ).rows,
    goals: (
      await c.query("SELECT id,user_id,objective FROM learn_goals ORDER BY id")
    ).rows,
    modelCalls: 0,
    realCloudCalls: 0,
  }));
  await writeFile(
    process.env.LEARN_SELF_REPORT,
    JSON.stringify(report, null, 2) + "\n",
  );
});
