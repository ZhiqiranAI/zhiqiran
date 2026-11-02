import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import type { fixture } from "./platform-fixture";
import type { StudyManifest } from "../../../packages/core/src/courses/study";
import type { DeliveryObjects } from "../src/server/delivery-objects.server";
export const studyContext = {
  kind: "self_paced",
  enrollmentId: "study-u1",
} as const;
export const manifestFor = (
  kind: "text" | "video" | "mixed",
): StudyManifest => ({
  schema: "lesson-study-v1",
  ...(kind !== "text"
    ? {
        video: {
          blockId: "study." + kind + ".video",
          segments: [
            { assetId: "study.segment-1", captionAssetId: "study.caption-1" },
            { assetId: "study.segment-2", captionAssetId: "study.caption-2" },
          ],
          posterAssetId: "study.poster",
        },
      }
    : {}),
  steps:
    kind === "text"
      ? [
          {
            id: "study.text.step-1",
            title: "阅读与核对",
            blockId: "study.text.body",
          },
        ]
      : [
          {
            id: "study." + kind + ".step-1",
            title: "确认输入",
            blockId:
              "study." + kind + (kind === "mixed" ? ".body-1" : ".video"),
            startMs: 0,
            endMs: 2000,
          },
          {
            id: "study." + kind + ".step-2",
            title: "核对结果",
            blockId:
              "study." + kind + (kind === "mixed" ? ".body-2" : ".video"),
            startMs: 2000,
            endMs: 4000,
          },
        ],
});
export async function seedStudy(f: Awaited<ReturnType<typeof fixture>>) {
  const original = JSON.parse(
      await readFile(
        new URL("../content/fixtures/sample-inquiry.json", import.meta.url),
        "utf8",
      ),
    ),
    course = {
      ...original,
      subject: {
        ...original.subject,
        id: "study",
        title: "三种自学课节受控样例",
        deliveryModes: ["self_paced"],
      },
      lessons: [],
      nodes: [],
    } as typeof original;
  const files = new Map<string, Buffer>(),
    metadata = JSON.parse(
      await readFile(
        new URL(
          "../content/fixtures/study-media/manifest.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  await f.pg.exec(
    "INSERT INTO learn_subjects VALUES('study','三种自学课节受控样例','study-v1');INSERT INTO learn_offerings VALUES('study.online','study','self_paced_online');INSERT INTO learn_course_editors VALUES('manager','study','2099-01-01',false);INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)VALUES('study-u1','u1','study','study.online','self_paced_online','2099-01-01'),('study-u2','u2','study','study.online','self_paced_online','2099-01-01');",
  );
  for (const kind of ["text", "video", "mixed"]) {
    const lesson = {
      ...structuredClone(original.lessons[0]),
      id: "study." + kind,
      code: kind,
      title: { text: "文字课节", video: "视频课节", mixed: "混合课节" }[kind],
      format: kind,
      blocks: [],
    } as (typeof original.lessons)[number];
    lesson.unit.task = "独立核对输入与输出，不用播放完成代替达标。";
    const specs =
      kind === "text"
        ? [["body", "text", "独立阅读当前文字并核对事实。"]]
        : kind === "video"
          ? [["video", "video", "视频演示与任务要求。"]]
          : [
              ["video", "video", "混合演示。"],
              ["body-1", "text", "第一步：确认输入。"],
              ["body-2", "text", "第二步：核对结果。"],
            ];
    await f.pg.query("INSERT INTO learn_lessons VALUES($1,$2)", [
      lesson.id,
      "study",
    ]);
    await f.pg.query(
      "INSERT INTO learn_nodes(id,subject_id,hidden)VALUES($1,$2,false)",
      [lesson.id + ".node", "study"],
    );
    for (const [suffix, type, markdown] of specs) {
      const block = {
        ...original.lessons[0].blocks[0],
        id: lesson.id + "." + suffix,
        title: suffix,
        kind: type,
        markdown,
        ...(type === "video" ? { assetId: "study.segment-1" } : {}),
      };
      lesson.blocks.push(block);
      await f.pg.query(
        "INSERT INTO learn_content_items VALUES($1,'study','learner',$2,$3,'published',false)",
        [block.id, markdown, "body-" + block.id],
      );
      await f.pg.query(
        "INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)VALUES($1,'study',$2,$3,$4,'published','learner_delivery','study.online','self_paced_online','learner','read','self_paced_prerequisite','study-condition','study-nonce')",
        [block.id + ".read", block.id, lesson.id + ".node", lesson.id],
      );
    }
    course.lessons.push(lesson);
    course.nodes.push({
      ...original.nodes[0],
      id: lesson.id + ".node",
      lessonId: lesson.id,
      title: lesson.title,
      code: kind,
      order: course.nodes.length,
    });
  }
  for (const item of metadata.files) {
    const name = item.file.replace(/\.(webm|png|vtt)$/, ""),
      id = "study." + name,
      key = "learn/study-fixtures/" + item.file,
      bytes = await readFile(
        new URL(
          "../content/fixtures/study-media/" + item.file,
          import.meta.url,
        ),
      );
    files.set(key, bytes);
    await f.pg.query(
      "INSERT INTO learn_storage_objects VALUES($1,'course','study',$2,$3,'ready')",
      [key, item.sha256, bytes.length],
    );
    await f.pg.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,play_ready,classification)VALUES($1,'study',$2,$3,$4,$5,'learner')",
      [id, key, item.sha256, item.mime, item.mime.startsWith("video/")],
    );
    await f.pg.query("SELECT public.learn_register_study_media($1,$2,$3)", [
      id,
      item.sha256,
      item.durationMs,
    ]);
  }
  for (const kind of ["video", "mixed"])
    await f.pg.query(
      "INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)VALUES($1,'study','study.segment-1',$2,$3,'published','learner_delivery','study.online','self_paced_online','learner','play','self_paced_prerequisite','study-condition','study-nonce')",
      ["study." + kind + ".play", "study." + kind + ".node", "study." + kind],
    );
  await f.pg.query(
    "INSERT INTO learn_current_courses VALUES('study',$1,repeat('d',64))",
    [JSON.stringify(course)],
  );
  if (
    (
      await f.pg.query<{ name: string | null }>(
        "SELECT to_regclass('public.learn_review_policies')name",
      )
    ).rows[0].name
  ) {
    const policies = JSON.parse(
      await readFile(
        new URL(
          "../content/fixtures/study-media/review-policies.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    for (const policy of policies) {
      if (policy.kind === "mentor") {
        policy.mentorId = "teacher";
        policy.supervisorId = "manager";
      }
      await f.pg.query(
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
  }
  const objects: DeliveryObjects = {
    headObject: async (key) => {
      const bytes = files.get(key);
      if (!bytes) throw Error("missing");
      return { size: bytes.length };
    },
    getObjectStream: async (key, options = {}) => {
      const bytes = files.get(key)!;
      let data = bytes;
      if (options.range) {
        const [, a, b] = options.range.match(/^bytes=(\d+)-(\d+)$/)!;
        data = bytes.subarray(Number(a), Number(b) + 1);
      }
      return {
        stream: Readable.from([data]),
        status: options.range ? 206 : 200,
      };
    },
    putObject: async () => {
      throw Error("READ_ONLY");
    },
  };
  return { course, files, objects };
}
