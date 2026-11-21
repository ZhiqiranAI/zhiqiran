import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/**
 * 课程内容位于 src/content/courses/<板块>/<模块>/<slug>.mdx
 * - 板块 / 模块 / 知识点由目录结构与 taxonomy.json 自动推导（见 src/lib/taxonomy.ts）
 * - frontmatter 只保留文章自身的信息，不再重复声明分类
 * - id 仅取文件名，保证 /learn/<slug> 链接稳定，不受目录调整影响
 */
const courses = defineCollection({
  loader: glob({
    pattern: "**/*.{md,mdx}",
    base: "./src/content/courses",
    generateId: ({ entry }) => entry.split("/").pop()!.replace(/\.(md|mdx)$/, ""),
  }),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    description: z.string(),
    level: z.enum(["入门", "进阶"]),
    duration: z.string(),
    chapters: z.number(),
    order: z.number().default(99),
    featured: z.boolean().default(false),
    /** 以下为可选覆盖项：默认从 taxonomy.json 推导，填写时用于校验与微调 */
    category: z.enum(["物理", "数学", "计算机", "生物"]).optional(),
    topics: z.array(z.string()).default([]),
    accent: z.string().optional(),
  }),
});

export const collections = { courses };
