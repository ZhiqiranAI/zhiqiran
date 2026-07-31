import { promises as fs } from "node:fs";
import path from "node:path";

import { parse as parseYaml } from "yaml";
import { z } from "zod";

import type { SkillDefinition, SkillModelConfig } from "./types";

const genericSkillInputSchema = z
  .object({
    prompt: z.string().optional(),
  })
  .catchall(z.unknown());

type GenericSkillInput = z.infer<typeof genericSkillInputSchema>;

export type AgentSkillCompatibility = "claude-code" | "codex";

export interface AgentSkillOpenAiMetadata {
  readonly display_name?: string;
  readonly short_description?: string;
  readonly default_prompt?: string;
}

export interface AgentSkillReferenceFile {
  readonly name: string;
  readonly path: string;
  readonly content: string;
}

export interface AgentSkillBundleManifest {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly category: string;
  readonly accessLevel: string;
  readonly status: string;
  readonly highlights: readonly string[];
  readonly tags: readonly string[];
  readonly inputExample: Record<string, unknown>;
}

export interface AgentSkillBundle {
  readonly name: string;
  readonly description: string;
  readonly bundlePath: string;
  readonly entryFilePath: string;
  readonly instructions: string;
  readonly compatibility: readonly AgentSkillCompatibility[];
  readonly openaiMetadata: AgentSkillOpenAiMetadata | null;
  readonly references: readonly AgentSkillReferenceFile[];
  readonly scripts: readonly string[];
  readonly assets: readonly string[];
  readonly manifest: AgentSkillBundleManifest;
}

export interface CreateAgentSkillDefinitionInput<TResult = string> {
  readonly bundle: AgentSkillBundle;
  readonly resolveModelConfig?: (
    bundle: AgentSkillBundle,
  ) => SkillModelConfig | null | Promise<SkillModelConfig | null>;
  readonly renderResult?: (input: {
    bundle: AgentSkillBundle;
    text: string;
    promptPreview: string;
    mode: "model" | "prompt-preview";
  }) => TResult;
}

function slugifySkillName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function toRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function parseFrontmatter(content: string) {
  if (!content.startsWith("---\n")) {
    throw new Error("SKILL.md 缺少 YAML frontmatter。");
  }

  const closingIndex = content.indexOf("\n---\n", 4);
  if (closingIndex === -1) {
    throw new Error("SKILL.md 的 YAML frontmatter 未正确关闭。");
  }

  return {
    frontmatter: content.slice(4, closingIndex),
    body: content.slice(closingIndex + 5).trim(),
  };
}

async function readDirectoryFiles(directoryPath: string) {
  try {
    const entries = await fs.readdir(directoryPath, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

async function readReferenceFiles(bundlePath: string) {
  const referenceDir = path.join(bundlePath, "references");
  const fileNames = await readDirectoryFiles(referenceDir);

  const markdownFiles = fileNames.filter((fileName) => /\.md$/i.test(fileName)).sort();

  return Promise.all(
    markdownFiles.map(async (fileName) => ({
      name: fileName,
      path: path.join(referenceDir, fileName),
      content: await fs.readFile(path.join(referenceDir, fileName), "utf8"),
    })),
  );
}

function buildCompatibility(openaiMetadata: AgentSkillOpenAiMetadata | null) {
  return openaiMetadata
    ? (["claude-code", "codex"] as const)
    : (["claude-code", "codex"] as const);
}

function buildManifest(input: {
  bundlePath: string;
  name: string;
  description: string;
  frontmatter: Record<string, unknown>;
  openaiMetadata: AgentSkillOpenAiMetadata | null;
}) {
  const metadata = toRecord(input.frontmatter.metadata);

  const accessLevel =
    readString(input.frontmatter.accessLevel) ??
    readString(input.frontmatter["access-level"]) ??
    readString(metadata.accessLevel) ??
    "authenticated";

  const status =
    readString(input.frontmatter.status) ??
    readString(metadata.status) ??
    "preview";

  const category =
    readString(input.frontmatter.category) ??
    readString(metadata.category) ??
    "operations";

  const title =
    readString(input.frontmatter.title) ??
    input.openaiMetadata?.display_name?.trim() ??
    input.name;

  const summary =
    input.openaiMetadata?.short_description?.trim() ??
    input.description;

  const inputExampleRecord = toRecord(metadata.inputExample);

  return {
    id:
      readString(input.frontmatter.id) ??
      readString(metadata.id) ??
      `skill-${slugifySkillName(input.name)}`,
    title,
    summary,
    category,
    accessLevel,
    status,
    highlights: toStringArray(input.frontmatter.highlights).length
      ? toStringArray(input.frontmatter.highlights)
      : toStringArray(metadata.highlights).length
        ? toStringArray(metadata.highlights)
        : ["SKILL.md 兼容", "目录发现", "可直接运行"],
    tags: toStringArray(input.frontmatter.tags).length
      ? toStringArray(input.frontmatter.tags)
      : toStringArray(metadata.tags),
    inputExample:
      Object.keys(inputExampleRecord).length > 0
        ? inputExampleRecord
        : {
            prompt:
              input.openaiMetadata?.default_prompt?.trim() ??
              `请按 ${input.name} 的工作流执行一次标准示例。`,
          },
  } satisfies AgentSkillBundleManifest;
}

function buildPromptPreview(bundle: AgentSkillBundle, input: GenericSkillInput) {
  const referencesSection =
    bundle.references.length === 0
      ? ""
      : `\n\n# References\n${bundle.references
          .map((reference) => `## ${reference.name}\n${reference.content.trim()}`)
          .join("\n\n")}`;

  const prompt =
    typeof input.prompt === "string" && input.prompt.trim().length > 0
      ? input.prompt.trim()
      : bundle.openaiMetadata?.default_prompt?.trim() ??
        "请根据当前 Skill 的工作流执行一次标准任务。";

  const context = { ...input };
  delete context.prompt;

  const userPayload =
    Object.keys(context).length > 0
      ? `${prompt}\n\n# Context\n${JSON.stringify(context, null, 2)}`
      : prompt;

  return {
    system: [
      `# Skill: ${bundle.name}`,
      bundle.description,
      "",
      bundle.instructions,
      referencesSection,
    ]
      .filter(Boolean)
      .join("\n"),
    user: userPayload,
  };
}

function defaultRenderResult(input: {
  bundle: AgentSkillBundle;
  text: string;
  promptPreview: string;
  mode: "model" | "prompt-preview";
}) {
  return {
    text: input.text,
    promptPreview: input.promptPreview,
    mode: input.mode,
    bundle: {
      name: input.bundle.name,
      bundlePath: input.bundle.bundlePath,
      compatibility: input.bundle.compatibility,
    },
  };
}

export async function readAgentSkillBundle(
  bundlePath: string,
): Promise<AgentSkillBundle> {
  const entryFilePath = path.join(bundlePath, "SKILL.md");
  const content = await fs.readFile(entryFilePath, "utf8");
  const { frontmatter, body } = parseFrontmatter(content);
  const parsedFrontmatter = toRecord(parseYaml(frontmatter) ?? {});

  const name = readString(parsedFrontmatter.name);
  const description = readString(parsedFrontmatter.description);

  if (!name || !description) {
    throw new Error(
      `Skill bundle "${bundlePath}" 缺少必填 frontmatter 字段 name/description。`,
    );
  }

  let openaiMetadata: AgentSkillOpenAiMetadata | null = null;
  try {
    const openaiYamlPath = path.join(bundlePath, "agents", "openai.yaml");
    const openaiYamlContent = await fs.readFile(openaiYamlPath, "utf8");
    openaiMetadata = toRecord(
      parseYaml(openaiYamlContent) ?? {},
    ) as AgentSkillOpenAiMetadata;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  const references = await readReferenceFiles(bundlePath);
  const scripts = await readDirectoryFiles(path.join(bundlePath, "scripts"));
  const assets = await readDirectoryFiles(path.join(bundlePath, "assets"));

  return {
    name,
    description,
    bundlePath,
    entryFilePath,
    instructions: body,
    compatibility: buildCompatibility(openaiMetadata),
    openaiMetadata,
    references,
    scripts: scripts.map((item) => path.join(bundlePath, "scripts", item)),
    assets: assets.map((item) => path.join(bundlePath, "assets", item)),
    manifest: buildManifest({
      bundlePath,
      name,
      description,
      frontmatter: parsedFrontmatter,
      openaiMetadata,
    }),
  };
}

export function createAgentSkillDefinition<TResult = ReturnType<typeof defaultRenderResult>>(
  input: CreateAgentSkillDefinitionInput<TResult>,
): SkillDefinition<typeof genericSkillInputSchema, TResult> {
  return {
    name: input.bundle.name,
    description: input.bundle.description,
    inputSchema: genericSkillInputSchema,
    async execute({ input: rawInput, invokeModel }) {
      const promptPreview = buildPromptPreview(input.bundle, rawInput);
      const modelConfig = input.resolveModelConfig
        ? await input.resolveModelConfig(input.bundle)
        : null;

      if (!modelConfig) {
        const renderer =
          input.renderResult ??
          ((payload: Parameters<typeof defaultRenderResult>[0]) =>
            defaultRenderResult(payload) as TResult);

        return renderer({
          bundle: input.bundle,
          text: promptPreview.user,
          promptPreview: `${promptPreview.system}\n\n---\n\n${promptPreview.user}`,
          mode: "prompt-preview",
        });
      }

      const response = await invokeModel({
        model: modelConfig,
        messages: [
          {
            role: "system",
            content: promptPreview.system,
          },
          {
            role: "user",
            content: promptPreview.user,
          },
        ],
      });

      const renderer =
        input.renderResult ??
        ((payload: Parameters<typeof defaultRenderResult>[0]) =>
          defaultRenderResult(payload) as TResult);

      return renderer({
        bundle: input.bundle,
        text: response.text,
        promptPreview: `${promptPreview.system}\n\n---\n\n${promptPreview.user}`,
        mode: "model",
      });
    },
  };
}
