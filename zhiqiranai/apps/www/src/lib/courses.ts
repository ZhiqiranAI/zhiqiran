import { getCollection, type CollectionEntry } from "astro:content";
import { resolveCourseTaxonomy, type CourseTaxonomy } from "./taxonomy";

export type CourseEntry = CollectionEntry<"courses">;

/** 自动补全分类字段后的课程条目 */
export type Course = CourseEntry & {
  data: CourseEntry["data"] & {
    category: string;
    accent: string;
    topics: string[];
  };
  taxonomy: CourseTaxonomy;
};

/**
 * 读取全部课程，并把目录结构推导出的板块、模块、知识点合并进 data。
 * 页面只需调用 getCourses()，无需再关心分类字段写在哪里。
 */
export async function getCourses(): Promise<Course[]> {
  const entries = await getCollection("courses");
  const seen = new Map<string, string>();

  return entries.map((entry) => {
    const previous = seen.get(entry.id);
    if (previous) {
      throw new Error(
        `[content] 课程 slug 重复：「${entry.id}」同时出现在\n  ${previous}\n  ${entry.filePath}\n` +
          `  文件名必须全局唯一，因为它决定 /learn/<slug> 路由。`,
      );
    }
    seen.set(entry.id, entry.filePath ?? entry.id);

    const taxonomy = resolveCourseTaxonomy(entry.filePath, entry.id);

    if (entry.data.category && entry.data.category !== taxonomy.section.category) {
      throw new Error(
        `[content] ${entry.filePath}\n` +
          `  frontmatter category「${entry.data.category}」与目录推导「${taxonomy.section.category}」不一致。\n` +
          `  分类以目录为准，请删除 frontmatter 中的 category 或修正目录。`,
      );
    }

    const topics = Array.from(new Set([...taxonomy.knowledge, ...entry.data.topics]));

    return {
      ...entry,
      taxonomy,
      data: {
        ...entry.data,
        category: taxonomy.section.category,
        accent: entry.data.accent ?? taxonomy.accent,
        topics,
      },
    };
  });
}
