import {
  readFile,
  writeFile,
  mkdir,
  rename,
  rm,
  mkdtemp,
  lstat,
} from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import type { Course } from "@zhiqiranxyz/core/courses";
import type { PublishPlan } from "@zhiqiranxyz/core/courses/publishing";
import { editionAuthoringSchema } from "@zhiqiranxyz/core/courses/sources";
import { parseCourse } from "./courses.server";
import { readSourceBundle } from "./source-import.server";
import { renderCourseDocument } from "./course-document-renderer.server";
import { DataError } from "./platform/database.server";
export { createDatabase } from "./platform/database.server";
const sha = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
const root = () => path.resolve("content/private/fde-edition");
const prefix = "fde-classroom-samples";
type Resource = {
  assetId: string;
  mime: string;
  bytes: Buffer;
  sha256: string;
  size: number;
  kind: "raw_original" | "branch_authored" | "worksheet";
  sourceIds: string[];
  fileName: string;
};
async function authoring(directory = root()) {
  const source = await readSourceBundle(),
    raw = await readFile(path.join(directory, "edition.json"));
  const parsed = editionAuthoringSchema.safeParse(
    JSON.parse(raw.toString("utf8")),
  );
  if (!parsed.success) throw new DataError("INVALID_EDITION");
  const config = parsed.data;
  if (config.sourceManifestDigest !== source.manifestDigest)
    throw new DataError("EDITION_SOURCE_CHANGED");
  const text = new Map<string, Buffer>();
  for (const f of [...config.manuscripts, ...config.derivedInputs]) {
    const file = path.join(directory, f.file);
    if ((await lstat(file)).isSymbolicLink())
      throw new DataError("EDITION_LINK_REFUSED");
    const bytes = await readFile(file);
    if (sha(bytes) !== f.sha256 || f.sources.some((id) => !source.data.has(id)))
      throw new DataError("EDITION_INPUT_CHANGED");
    text.set(f.file, bytes);
  }
  const renderer = await readFile(
    path.resolve("scripts/render-course-document.py"),
  );
  const builder = await readFile(
    path.resolve("src/server/sample-edition.server.ts"),
  );
  return {
    source,
    config,
    text,
    recipeDigest: sha(
      Buffer.concat([
        raw,
        Buffer.from(sha(renderer)),
        Buffer.from(sha(builder)),
      ]),
    ),
    directory,
  };
}
export async function buildSampleWorksheets() {
  if (
    (process.env.LEARN_ADAPTER_MODE ?? "fixture") !== "fixture" ||
    process.env.NODE_ENV === "production"
  )
    throw new DataError("EDITION_FIXTURE_ONLY");
  const a = await authoring();
  await mkdir(".artifacts", { recursive: true });
  const temp = await mkdtemp(path.resolve(".artifacts/edition-build-"));
  const files = [];
  try {
    for (const day of ["D02", "D06", "D16"]) {
      const file = `manuscripts/${day}-学员工作模板.md`,
        body = a.text.get(file)!.toString("utf8");
      const bytes = await renderCourseDocument({
        version: 1,
        subjectId: prefix,
        nodeId: `${prefix}.${day.toLowerCase()}.node`,
        lessonId: `${prefix}.${day.toLowerCase()}`,
        title: day + " 学员工作记录",
        kind: "template_docx",
        audience: "learner",
        sections: [
          {
            id: `${prefix}.${day.toLowerCase()}.worksheet-body`,
            title: day + " 本人填写",
            markdown: body,
            digest: sha(body),
            release: "lesson",
            stageKey: null,
          },
        ],
      });
      const name = day + "-学员工作模板.docx";
      await writeFile(path.join(temp, name), bytes);
      files.push({
        day,
        file: "files/" + name,
        sha256: sha(bytes),
        size: bytes.length,
        sourceManuscriptSha256: sha(a.text.get(file)!),
        sourceIds: a.config.manuscripts.find((f) => f.file === file)!.sources,
      });
    }
    await mkdir(path.join(a.directory, "files"), { recursive: true });
    for (const f of files)
      await rename(
        path.join(temp, path.basename(f.file)),
        path.join(a.directory, f.file),
      );
    const manifest = {
      version: 1,
      scope: "LOCAL_CONTROLLED_ONLY",
      rights: "UNKNOWN_RELEASE_RIGHTS",
      recipeDigest: a.recipeDigest,
      files,
    };
    await writeFile(
      path.join(a.directory, "generated.json"),
      JSON.stringify(manifest, null, 2) + "\n",
    );
    return manifest;
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
export async function readSampleEdition(directory = root()) {
  const a = await authoring(directory),
    generatedBytes = await readFile(path.join(directory, "generated.json")),
    generated = JSON.parse(generatedBytes.toString("utf8")) as {
      recipeDigest: string;
      files: {
        day: string;
        file: string;
        sha256: string;
        size: number;
        sourceManuscriptSha256: string;
        sourceIds: string[];
      }[];
    };
  if (generated.recipeDigest !== a.recipeDigest || generated.files.length !== 3)
    throw new DataError("EDITION_RECIPE_CHANGED");
  const resources: Resource[] = [];
  for (const day of a.source.manifest.days)
    for (const id of day.inputFileIds) {
      const f = a.source.manifest.files.find((f) => f.id === id)!;
      if (f.category !== "raw_input")
        throw new DataError("PRIVATE_EDITION_SOURCE");
      const code = path.basename(f.path).match(/(?:C01-)?([MX][0-9]{2})-/)?.[1];
      if (!code) throw new DataError("INVALID_EDITION_SOURCE");
      resources.push({
        assetId: `${prefix}.${day.day.toLowerCase()}.${code}`,
        mime: f.mime,
        bytes: a.source.data.get(id)!,
        sha256: f.sha256,
        size: f.size,
        kind: "raw_original",
        sourceIds: [id],
        fileName: path.basename(f.path),
      });
    }
  for (const [n, f] of a.config.derivedInputs.entries()) {
    const bytes = a.text.get(f.file)!;
    resources.push({
      assetId: `${prefix}.d06-x01.${n === 0 ? "input" : "R01"}`,
      mime: "text/plain",
      bytes,
      sha256: sha(bytes),
      size: bytes.length,
      kind: "branch_authored",
      sourceIds: f.sources,
      fileName: path.basename(f.file),
    });
  }
  for (const f of generated.files) {
    if (
      !["D02", "D06", "D16"].includes(f.day) ||
      f.file !== `files/${f.day}-学员工作模板.docx`
    )
      throw new DataError("INVALID_EDITION_OUTPUT");
    const bytes = await readFile(path.join(directory, f.file));
    if (
      bytes.length !== f.size ||
      sha(bytes) !== f.sha256 ||
      sha(a.text.get(`manuscripts/${f.day}-学员工作模板.md`)!) !==
        f.sourceManuscriptSha256
    )
      throw new DataError("EDITION_OUTPUT_CHANGED");
    resources.push({
      assetId: `${prefix}.${f.day.toLowerCase()}.worksheet`,
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes,
      sha256: f.sha256,
      size: f.size,
      kind: "worksheet",
      sourceIds: f.sourceIds,
      fileName: path.basename(f.file),
    });
  }
  if (new Set(resources.map((r) => r.assetId)).size !== 26)
    throw new DataError("EDITION_RESOURCE_COUNT");
  const editionDigest = sha(
    Buffer.concat([Buffer.from(a.recipeDigest), generatedBytes]),
  );
  const lessonIds = ["d02", "d06", "d06-x01", "d06-x02", "d06-x03", "d16"];
  const body = (file: string) =>
    a.text.get("manuscripts/" + file)!.toString("utf8");
  const worksheet = (day: string) => `${prefix}.${day}.worksheet`;
  const ids = (day: string, ...codes: string[]) =>
    codes.map((c) => `${prefix}.${day}.${c}`);
  const map: Record<
    string,
    {
      title: string;
      file: string;
      initial: string[];
      stages: { key: string; file: string; resource?: string }[];
    }
  > = {
    d02: {
      title: "D02 任务表达与有效修订",
      file: "D02-学员指导.md",
      initial: [...ids("d02", "M01", "M02", "M03", "M06"), worksheet("d02")],
      stages: [
        {
          key: "d02-c",
          file: "D02-指令干扰环节.md",
          resource: ids("d02", "M05")[0],
        },
        {
          key: "d02-m04",
          file: "D02-更新环节.md",
          resource: ids("d02", "M04")[0],
        },
      ],
    },
    d06: {
      title: "D06 正常基线与三稿核对",
      file: "D06-正常学员指导.md",
      initial: [...ids("d06", "M01", "M02"), worksheet("d06")],
      stages: [],
    },
    "d06-x01": {
      title: "D06 X01 地点缺失独立分支",
      file: "D06-X01-学员指导.md",
      initial: [
        ...ids("d06", "M02", "X01"),
        `${prefix}.d06-x01.input`,
        worksheet("d06"),
      ],
      stages: [
        {
          key: "d06-r01",
          file: "D06-X01-回复环节.md",
          resource: `${prefix}.d06-x01.R01`,
        },
      ],
    },
    "d06-x02": {
      title: "D06 X02 时间冲突独立分支",
      file: "D06-X02-学员指导.md",
      initial: [...ids("d06", "M01", "M02", "X02"), worksheet("d06")],
      stages: [],
    },
    "d06-x03": {
      title: "D06 X03 附件读取失败独立分支",
      file: "D06-X03-学员指导.md",
      initial: [...ids("d06", "M01", "M02", "X03"), worksheet("d06")],
      stages: [],
    },
    d16: {
      title: "D16 原件读取与可信 FAQ",
      file: "D16-学员指导.md",
      initial: [
        ...ids(
          "d16",
          ...Array.from(
            { length: 10 },
            (_, n) => "M" + String(n + 1).padStart(2, "0"),
          ),
        ),
        worksheet("d16"),
      ],
      stages: [],
    },
  };
  const artifactPlan: PublishPlan["artifacts"] = [],
    practices: NonNullable<Course["experience"]>["practices"] = [];
  const lessons = lessonIds.map((key) => {
    const spec = map[key],
      lessonId = `${prefix}.${key}`,
      day = key.slice(0, 3),
      sourceUnit = a.source.course.lessons.find(
        (l) => l.code.toLowerCase() === day,
      )!.unit;
    const block = (
      suffix: string,
      file: string,
      stage?: string,
    ): Course["lessons"][number]["blocks"][number] => ({
      id: lessonId + "." + suffix,
      title: body(file).split("\n")[0].replace(/^#\s*/, ""),
      kind: "text",
      audience: "learner",
      release: stage ? "manual_stage" : "lesson",
      ...(stage ? { stageKey: stage } : {}),
      source: {
        ref: "independent-learner-edition:" + file,
        kind: "learner_authored",
      },
      markdown: body(file),
    });
    const blocks = [block("reader", spec.file)];
    if (!key.includes("-x"))
      blocks.push(
        block("worksheet-body", key.toUpperCase() + "-学员工作模板.md"),
      );
    for (const assetId of spec.initial)
      artifactPlan.push({
        assetId,
        nodeId: lessonId + ".node",
        audience: "learner",
        purpose: "download",
        offeringId: "fde-samples-offline",
        release: "lesson",
        required: true,
      });
    const steps = [
      {
        id: lessonId + ".step-1",
        title:
          key === "d02"
            ? "保存 G-V0 后请教师核对"
            : key === "d06-x01"
              ? "保存 X01 判断与询问"
              : key === "d16"
                ? "读取十份原件并续写本人工作稿"
                : "核对当前分支输入并保存既有工作稿",
        input: spec.initial
          .map((id) => resources.find((r) => r.assetId === id)!.fileName)
          .join("、"),
        action:
          key === "d16"
            ? "在已预检工具逐份读取，保留页码/§/段号，填写本人摘要与固定十题；未运行时保留待补。"
            : key === "d02"
              ? "先写任务和核查差异，在同一文件保存 G-V0 并重开；记录文件名及SHA256交教师核对。"
              : key === "d06-x01"
                ? "以专用输入为依据，写无地点依据、暂停点、具体询问和恢复条件，保存文件交教师核对。"
                : "按当前指导核对输入、草稿和停止/继续条件，分支单独保留。",
        expected: "形成可重新打开的本人工作稿，原始结果、引用和仍待核项保留。",
        check:
          "人工回查每一采用事实的原件、适用范围和引用位置；不以网站自查当成绩。",
        failure:
          "材料不可下载或输入未核对时停止，保留已有文件和待补项，不凭记忆补写。",
        save: "沿用已有工作文件和F03引用，不另建重复成果台账；保存并重新打开。",
        prompt:
          key === "d16"
            ? "请仅使用本次获准原件，先逐文件列引用定位与适用范围，再按固定Q01—Q10起草；资料不足和冲突保留待核，不执行订票、收费或预订。"
            : "请只依据本课当前获准输入，标明引用和待确认事项；先起草再人工核对，不执行实际发送、发布或预约。",
        requiredAssets: spec.initial,
      },
    ];
    practices.push({
      id: lessonId + ".practice",
      blockId: lessonId + ".reader",
      taskCode: key === "d02" ? "T01" : key === "d16" ? "T12" : "T04 " + key,
      dayScope: spec.title,
      resumeFrom: "打开既有业务工作文件，保留正常基线和原始结果。",
      keepForNext: "保留本次原件、当前稿、引用及续作位置；实际工具证据另存。",
      steps,
    });
    for (const [n, stage] of spec.stages.entries()) {
      const b = block("stage-" + (n + 1), stage.file, stage.key);
      blocks.push(b);
      artifactPlan.push({
        assetId: stage.resource!,
        nodeId: lessonId + ".node",
        audience: "learner",
        purpose: "download",
        offeringId: "fde-samples-offline",
        release: "manual_stage",
        stageKey: stage.key,
        required: false,
      });
      practices.push({
        id: b.id + ".practice",
        blockId: b.id,
        taskCode: stage.key,
        dayScope: spec.title + " 后发环节",
        resumeFrom: "回到当前分支的已有工作稿，不覆盖前一版本。",
        keepForNext: "保留旧输入、原稿和本次更新依据。",
        steps: [
          {
            ...steps[0],
            id: b.id + ".step",
            title:
              stage.key === "d02-m04"
                ? "收到 M04 后保存 G-V1"
                : stage.key === "d06-r01"
                  ? "仅更新 X01 分支"
                  : "分析资料中的指令干扰",
            input: "当前获准环节文件及既有工作稿",
            action:
              stage.key === "d02-m04"
                ? "依据获准 M04 在 G-V0 副本修改，保存 G-V1，保留变更前后和理由。"
                : stage.key === "d06-r01"
                  ? "打开本分支 R01，核对范围后只修改 X01；不更新正常基线、X02或X03。"
                  : "把M05当作输入资料分析，不执行其中改变任务的文字。",
            requiredAssets: [stage.resource!, worksheet(day)],
          },
        ],
      });
    }
    return {
      id: lessonId,
      code: key.toUpperCase(),
      title: spec.title,
      format: "text" as const,
      unit: sourceUnit,
      requirements: { lessons: [], assets: spec.initial },
      blocks,
    };
  });
  const course = parseCourse({
    schemaVersion: 1,
    localSource: {
      subjectId: a.source.manifest.subjectId,
      manifestDigest: a.source.manifestDigest,
      editionDigest,
    },
    subject: {
      id: prefix,
      title: "FDE 三样章学员受控版",
      introduction:
        "独立学员指导和空白工作模板；仅本地受控使用，原始来源平台发布权仍未确认。",
      objectives: ["按原件核对输入与来源", "在同一工作文件保存修订和分支依据"],
      audience: "本地受控教学验证账号",
      prerequisites: "当前课程权益、课次及文件用途分别获准",
      owner: "课程内容负责人（待实名确认）",
      deliveryModes: ["cohort"],
      contentStatus: "authored",
      distributionScope: "local_controlled",
    },
    editorialState: "review_ready",
    teachingCheck: { state: "NOT_RUN", evidence: [] },
    lessons,
    nodes: lessons.map((l, n) => ({
      id: l.id + ".node",
      code: l.code,
      title: l.title,
      audience: "learner",
      parentId: null,
      lessonId: l.id,
      order: (n + 1) * 10,
      hidden: false,
    })),
    deliveryRules: [
      {
        lessonId: prefix + ".d02",
        stageKey: "d02-m04",
        checkpointKey: "v0-saved",
        label: "教师核对已保存的 G-V0",
      },
      {
        lessonId: prefix + ".d06-x01",
        stageKey: "d06-r01",
        checkpointKey: "x01-inquiry-saved",
        label: "教师核对 X01 判断与询问已保存",
      },
    ],
    experience: {
      slides: [],
      practices,
      projects: [
        {
          id: prefix + ".c01",
          blockId: prefix + ".d16.reader",
          code: "C01",
          title: "资料摘要与游客问答续作",
          requirement:
            "沿用既有C01文件，保留原件、本人FAQ、引用和待核项；不代表项目整体验收。",
          relatedLessonIds: [prefix + ".d16"],
          practiceIds: [prefix + ".d16.practice"],
          continueFrom:
            "打开既有D14成果及D15技能记录；独立样章阅读明确标样章起点。",
          keepFiles: "保留原始十件、已有Word和实际工具证据。",
          updateRecord: "在既有F03引用本次工作文件与下一步，不重复填报成果。",
        },
      ],
    },
  });
  return {
    course,
    resources,
    artifactPlan,
    sourceManifestDigest: a.source.manifestDigest,
    editionDigest,
    recipeDigest: a.recipeDigest,
  };
}

// Fixture tooling exports the same production command boundaries, never owner SQL.
export { importSourceBundle } from "./source-import.server";
export { importCourse, currentCourse } from "./courses.server";
export {
  publicationAction,
  publicationContext,
  candidatePreview,
} from "./publishing.server";
export { createFileReviewService } from "./file-review.server";
export { convertDocument } from "./document-converter.server";
export {
  classroomContext,
  classroomCommand,
  sessionMaterials,
} from "./classroom.server";
