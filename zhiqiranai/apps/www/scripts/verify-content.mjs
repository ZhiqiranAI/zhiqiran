#!/usr/bin/env node
/**
 * 内容分类校验：核对 src/content/courses 下每一篇文章的目录归属与 taxonomy.json 是否一致。
 * 用法：pnpm check:content
 * 退出码 1 表示存在未登记目录、层级错误、slug 重复或 frontmatter 冲突。
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const coursesDir = path.join(root, "src/content/courses");
const taxonomyPath = path.join(root, "src/content/taxonomy.json");

const taxonomy = JSON.parse(fs.readFileSync(taxonomyPath, "utf8"));
const sections = taxonomy.sections ?? {};

const errors = [];
const warnings = [];
const rows = [];
const seenSlugs = new Map();
const moduleUsage = new Map();

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(md|mdx)$/.test(entry.name) ? [full] : [];
  });
}

function frontmatterOf(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? match[1] : "";
}

function field(frontmatter, key) {
  const match = frontmatter.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
  return match ? match[1].trim().replace(/^["']|["']$/g, "") : null;
}

for (const file of walk(coursesDir).sort()) {
  const relative = path.relative(coursesDir, file).split(path.sep).join("/");
  const segments = relative.split("/");

  if (segments.length !== 3) {
    errors.push(`层级错误：${relative}（应为 <板块>/<模块>/<slug>.mdx）`);
    continue;
  }

  const [sectionKey, moduleKey, filename] = segments;
  const section = sections[sectionKey];
  if (!section) {
    errors.push(`未登记的板块目录：${relative}（可用：${Object.keys(sections).join(" / ")}）`);
    continue;
  }

  const module = section.modules?.[moduleKey];
  if (!module) {
    const available = Object.keys(section.modules ?? {});
    errors.push(
      `未登记的模块目录：${relative}（板块 ${sectionKey} 可用：${available.join(" / ") || "暂无"}）`,
    );
    continue;
  }

  moduleUsage.set(`${sectionKey}/${moduleKey}`, (moduleUsage.get(`${sectionKey}/${moduleKey}`) ?? 0) + 1);

  const slug = filename.replace(/\.(md|mdx)$/, "");
  if (seenSlugs.has(slug)) {
    errors.push(`slug 重复：「${slug}」同时出现在 ${seenSlugs.get(slug)} 与 ${relative}`);
  } else {
    seenSlugs.set(slug, relative);
  }

  const frontmatter = frontmatterOf(fs.readFileSync(file, "utf8"));
  const declaredCategory = field(frontmatter, "category");
  if (declaredCategory && declaredCategory !== section.category) {
    errors.push(
      `分类冲突：${relative} 的 category「${declaredCategory}」≠ 目录推导「${section.category}」`,
    );
  }

  const declaredAccent = field(frontmatter, "accent");
  if (declaredAccent && !/^#[0-9a-fA-F]{3,8}$/.test(declaredAccent)) {
    warnings.push(`accent 格式可疑：${relative}（${declaredAccent}）`);
  }

  rows.push({
    slug,
    section: section.category,
    module: module.name,
    knowledge: module.topics.join("、"),
    path: relative,
  });
}

// 登记了模块但还没有文章的目录，只做提示，不影响通过
for (const [sectionKey, section] of Object.entries(sections)) {
  for (const moduleKey of Object.keys(section.modules ?? {})) {
    if (!moduleUsage.has(`${sectionKey}/${moduleKey}`)) {
      warnings.push(`模块暂无文章：${sectionKey}/${moduleKey}（${section.modules[moduleKey].name}）`);
    }
  }
}

const widths = {
  slug: Math.max(4, ...rows.map((row) => row.slug.length)),
  section: Math.max(4, ...rows.map((row) => row.section.length)),
  module: Math.max(4, ...rows.map((row) => row.module.length)),
};

console.log("\n内容分类清单\n");
console.log(
  ["slug".padEnd(widths.slug), "板块".padEnd(widths.section), "模块".padEnd(widths.module), "知识点", "文件"].join("  "),
);
console.log(["-".repeat(widths.slug), "-".repeat(widths.section), "-".repeat(widths.module), "------", "----"].join("  "));
for (const row of rows) {
  console.log(
    [row.slug.padEnd(widths.slug), row.section.padEnd(widths.section), row.module.padEnd(widths.module), row.knowledge, row.path].join("  "),
  );
}

console.log(`\n共 ${rows.length} 篇，覆盖 ${new Set(rows.map((row) => row.section)).size} 个板块、${moduleUsage.size} 个模块。`);

if (warnings.length) {
  console.log("\n提示：");
  warnings.forEach((item) => console.log(`  · ${item}`));
}

if (errors.length) {
  console.error("\n校验失败：");
  errors.forEach((item) => console.error(`  ✗ ${item}`));
  process.exit(1);
}

console.log("\n✓ 所有文章均已正确归类，无遗漏、无错配。\n");
