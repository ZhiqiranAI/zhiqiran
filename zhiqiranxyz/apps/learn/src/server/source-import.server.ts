import { createHash } from "node:crypto";
import { readFile, realpath, lstat, readdir } from "node:fs/promises";
import path from "node:path";
import {
  sourceBundleSchema,
  type SourceBundle,
} from "@zhiqiranxyz/core/courses/sources";
import type { Course } from "@zhiqiranxyz/core/courses";
import type { Principal } from "./auth.server";
import { parseCourse, digestCourse } from "./courses.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
const sha = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
export { createDatabase } from "./platform/database.server";
const defaults = () => path.resolve("content/private/fde-samples");
async function inventory(root: string, prefix = ""): Promise<string[]> {
  const rows = await readdir(path.join(root, prefix), { withFileTypes: true });
  const result: string[] = [];
  for (const row of rows) {
    const name = path.posix.join(prefix, row.name);
    if (row.isSymbolicLink()) throw new DataError("SOURCE_LINK_REFUSED");
    if (row.isDirectory()) result.push(...(await inventory(root, name)));
    else if (row.isFile()) result.push(name);
    else throw new DataError("SOURCE_FILE_REFUSED");
  }
  return result;
}
export async function readSourceBundle(directory = defaults()) {
  const root = await realpath(directory);
  const manifestPath = path.join(root, "manifest.json");
  if (
    !(await lstat(manifestPath)).isFile() ||
    (await lstat(manifestPath)).isSymbolicLink()
  )
    throw new DataError("SOURCE_LINK_REFUSED");
  const bytes = await readFile(manifestPath);
  if (bytes.length > 1024 * 1024) throw new DataError("SOURCE_MANIFEST_LIMIT");
  const parsed = sourceBundleSchema.safeParse(
    JSON.parse(bytes.toString("utf8")),
  );
  if (!parsed.success) throw new DataError("INVALID_SOURCE_BUNDLE");
  const manifest = parsed.data;
  const original = path.join(root, manifest.originalRoot);
  if (
    (await lstat(original)).isSymbolicLink() ||
    (await realpath(original)) !== original
  )
    throw new DataError("SOURCE_LINK_REFUSED");
  const actual = (await inventory(original)).sort();
  if (
    JSON.stringify(actual) !==
    JSON.stringify(manifest.files.map((f) => f.path).sort())
  )
    throw new DataError("SOURCE_INVENTORY_MISMATCH");
  const data = new Map<string, Buffer>();
  for (const file of manifest.files) {
    const location = path.join(original, file.path);
    if (
      !(await lstat(location)).isFile() ||
      (await lstat(location)).size !== file.size
    )
      throw new DataError("SOURCE_BYTES_CHANGED");
    const body = await readFile(location);
    if (sha(body) !== file.sha256) throw new DataError("SOURCE_BYTES_CHANGED");
    if (
      file.mime === "application/pdf" &&
      !body.subarray(0, 5).equals(Buffer.from("%PDF-"))
    )
      throw new DataError("SOURCE_FORMAT_MISMATCH");
    if (
      file.mime.includes("wordprocessingml") &&
      body.readUInt32LE(0) !== 0x04034b50
    )
      throw new DataError("SOURCE_FORMAT_MISMATCH");
    data.set(file.id, body);
  }
  for (const file of manifest.files)
    for (const evidence of file.rights.evidence)
      if (!data.get(evidence.fileId)?.toString("utf8").includes(evidence.quote))
        throw new DataError("SOURCE_RIGHTS_EVIDENCE_CHANGED");
  const course = buildSourceDraft(manifest, data);
  return { manifest, manifestDigest: sha(bytes), course, data };
}
function buildSourceDraft(
  manifest: SourceBundle,
  data: Map<string, Buffer>,
): Course {
  // These are editorial metadata for the imported original manuscripts. No
  // learner content or claims of actual tool execution are synthesized here.
  const units: Record<string, Course["lessons"][number]["unit"]> = {
    D02: {
      problem: "把一项普通工作交给AI，并把它的回答改到可用。",
      baseline: "会打开文档、复制文字和使用教师准备好的AI对话入口。",
      knowledge: "明确任务，提供依据，约定结果，核查差异，修订并保存。",
      task: "六要素任务表达、两份活动说明核查、收到M04后的有效修订。",
      aiAssistance: "依据M01—M06输入生成与修订；保留原始输出，不补写缺失事实。",
      deliverable: "E-A、E-B、F、G-V0、G-V1及必要G-V2原始输出与修改依据。",
      rubric: "核对事实、完整性、约束和可用性；练习反馈，不考试、不计结业分。",
      retest: "先保存V0，再依据M04更新；旧M02/M03继续保留。",
      transfer: "区分独立情境，M01与M02/M03的事实不串用。",
    },
    D06: {
      problem: "从一条要求到一条能继续的流程。",
      baseline: "D02任务表达和核查经验；M01/M02正常基线。",
      knowledge: "任务图每步明确输入、输出、检查人和继续条件。",
      task: "4—6步任务图，手动分三次形成议程、通知和筹备清单草稿。",
      aiAssistance: "已有资料组织语言；由人核对共同事实及每步继续条件。",
      deliverable: "同一学习记录内保留任务图、三稿、三种异常、互评与复盘。",
      rubric: "草稿不等于发送；待确认事项不写成已执行记录。",
      retest: "X01/X02/X03各复制独立分支；收到R01只修改X01。",
      transfer: "明确停止、补充、修订和恢复动作，已有成果继续使用。",
    },
    D16: {
      problem: "先把材料读出来，再决定哪些能作为回答依据。",
      baseline: "F03当前C01成果及D14/D15前课记录；独立阅读使用起始任务卡。",
      knowledge: "同时核对来源、日期、版本、范围与材料—查找—回答定位。",
      task: "读取带页码或段号的PDF/Word，登记十份资料去向并形成十条带引用FAQ。",
      aiAssistance:
        "PDF/DOCX实际Skill调用须保留真实记录；本地解析或教师参考不代替本人操作。",
      deliverable:
        "可编辑Word成果及摘要、引用、冲突和抽检记录，沿用F02/F03/F04。",
      rubric: "M06历史宣传不回答十一月问题；M09/M10冲突保留待确认。",
      retest: "沿材料—查找—回答定位错误，修订后按原问题核验。",
      transfer: "保留D14初稿和D15技能记录；D16不代表全部B09完成。",
    },
  };
  return parseCourse({
    schemaVersion: 1,
    subject: {
      id: manifest.subjectId,
      title: "FDE三样章来源工作稿",
      introduction:
        "D02/D06/D16原始教学文件的受限来源导入；尚无学员发布物、文件下载批准或平台发布授权。",
      objectives: [
        "保留十项母稿/索引及三样章原件来源与版本",
        "为独立学员版编排提供可追溯教师工作稿",
      ],
      audience: "内容编辑和来源复核人员",
      prerequisites: "核对当前来源清单与素材使用范围",
      owner: "课程内容负责人（待实名确认）",
      deliveryModes: ["cohort"],
      contentStatus: "preparing",
    },
    editorialState: "draft",
    teachingCheck: { state: "NOT_RUN", evidence: [] },
    lessons: manifest.days.map((d) => ({
      id: d.lessonId,
      code: d.day,
      title: data
        .get(d.slots.handout)!
        .toString("utf8")
        .split("\n")[0]
        .replace(/^#\s*/, ""),
      format: "text",
      unit: units[d.day],
      blocks: manifest.files
        .filter(
          (f) =>
            f.day === d.day && ["text/markdown", "text/plain"].includes(f.mime),
        )
        .map((f) => ({
          id: `${d.lessonId}.source.${f.id.slice(-12)}`,
          title: path.basename(f.path),
          kind: "text",
          audience: f.classification,
          release: "lesson",
          source: {
            ref: f.id,
            kind:
              f.classification === "internal_answer"
                ? "internal_answer"
                : "teacher_manuscript",
          },
          markdown: data.get(f.id)!.toString("utf8"),
        })),
    })),
    nodes: manifest.days.map((d, n) => ({
      id: d.lessonId + ".source-node",
      code: d.day,
      title: d.day + " 教师来源工作稿",
      audience: "teacher",
      parentId: null,
      lessonId: d.lessonId,
      order: (n + 1) * 10,
      hidden: true,
    })),
  });
}
export async function importSourceBundle(
  db: LearnDatabase,
  principal: Principal,
  expectedDraft: string | null,
  expectedSources: string | null,
  directory = defaults(),
) {
  const loaded = await readSourceBundle(directory);
  const draftDigest = digestCourse(loaded.course);
  await db.withIdentity(principal, "management", (c) =>
    c.query(
      "SELECT public.learn_import_course_sources($1::jsonb,$2,$3,$4::jsonb,$5,$6)",
      [
        JSON.stringify(loaded.course),
        draftDigest,
        expectedDraft,
        JSON.stringify(loaded.manifest),
        loaded.manifestDigest,
        expectedSources,
      ],
    ),
  );
  return {
    subjectId: loaded.manifest.subjectId,
    siteState: "draft",
    scope: loaded.manifest.scope,
    draftDigest,
    manifestDigest: loaded.manifestDigest,
    files: loaded.manifest.files.length,
    inputs: loaded.manifest.days.map((d) => ({
      day: d.day,
      count: d.inputFileIds.length,
    })),
    rights: "UNKNOWN_RELEASE_RIGHTS",
    publicationsCreated: 0,
    downloadApprovalsCreated: 0,
  };
}
