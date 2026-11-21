import taxonomyConfig from "../content/taxonomy.json";

/**
 * 内容分类的唯一事实来源。
 * 目录结构：src/content/courses/<板块>/<模块>/<slug>.mdx
 * 三层维度：板块（section）→ 内容模块（module）→ 知识点（topics）
 */

export type SectionCategory = "物理" | "数学" | "计算机" | "生物";

export interface TaxonomyModule {
  name: string;
  en: string;
  summary: string;
  order: number;
  accent?: string;
  /** 该模块覆盖的知识点，会合并进模块内每篇文章的 topics */
  topics: string[];
}

export interface TaxonomySection {
  category: SectionCategory;
  name: string;
  en: string;
  accent: string;
  modules: Record<string, TaxonomyModule>;
}

interface TaxonomyFile {
  version: number;
  description: string;
  sections: Record<string, TaxonomySection>;
}

const taxonomy = taxonomyConfig as unknown as TaxonomyFile;

export const taxonomySections = taxonomy.sections;

/** 解析后的单篇文章分类结果 */
export interface CourseTaxonomy {
  sectionKey: string;
  section: TaxonomySection;
  moduleKey: string;
  module: TaxonomyModule;
  /** 文章 slug（文件名去掉扩展名） */
  slug: string;
  /** 三级知识点：模块 topics + 文章可选补充 */
  knowledge: string[];
  /** 文章卡片与详情页使用的主色 */
  accent: string;
  /** 面包屑：板块 → 模块 */
  breadcrumb: string[];
}

const COURSE_ROOT_MARKER = "/content/courses/";

/**
 * 从文件路径解析分类。
 * 只接受 <板块>/<模块>/<文件> 三层结构，任何越级或未登记的目录都会直接抛错，
 * 让 `pnpm build` 在内容出错时失败，而不是静默归错类。
 */
export function resolveCourseTaxonomy(filePath: string | undefined, id: string): CourseTaxonomy {
  if (!filePath) {
    throw new Error(`[content] 无法读取 ${id} 的文件路径，无法自动分类。`);
  }

  const normalized = filePath.replace(/\\/g, "/");
  const markerIndex = normalized.indexOf(COURSE_ROOT_MARKER);
  const relative =
    markerIndex >= 0
      ? normalized.slice(markerIndex + COURSE_ROOT_MARKER.length)
      : normalized.replace(/^.*courses\//, "");
  const segments = relative.split("/").filter(Boolean);

  if (segments.length !== 3) {
    throw new Error(
      `[content] 路径不符合规范：${relative}\n` +
        `  期望：<板块>/<模块>/<slug>.mdx（例如 math/geometry/triangle-angle-sum.mdx）。\n` +
        `  板块与模块必须在 src/content/taxonomy.json 中登记。`,
    );
  }

  const [sectionKey, moduleKey, filename] = segments;
  const section = taxonomySections[sectionKey];
  if (!section) {
    throw new Error(
      `[content] 未登记的板块目录「${sectionKey}」：${relative}\n` +
        `  可用板块：${Object.keys(taxonomySections).join(" / ")}`,
    );
  }

  const module = section.modules[moduleKey];
  if (!module) {
    throw new Error(
      `[content] 板块「${sectionKey}」下未登记的模块目录「${moduleKey}」：${relative}\n` +
        `  可用模块：${Object.keys(section.modules).join(" / ") || "（暂无，请先在 taxonomy.json 中登记）"}`,
    );
  }

  const slug = filename.replace(/\.(md|mdx)$/, "");
  if (slug === filename) {
    throw new Error(`[content] 只允许 .md / .mdx 文件：${relative}`);
  }

  if (slug !== id) {
    throw new Error(
      `[content] 文件名与内容 id 不一致：${relative}（id=${id}）。` +
        `  请保持 generateId 只取文件名，避免分类与路由脱节。`,
    );
  }

  return {
    sectionKey,
    section,
    moduleKey,
    module,
    slug,
    knowledge: module.topics,
    accent: module.accent ?? section.accent,
    breadcrumb: [section.name, module.name],
  };
}
