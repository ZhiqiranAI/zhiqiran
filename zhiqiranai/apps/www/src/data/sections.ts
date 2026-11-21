import { taxonomySections, type SectionCategory } from "../lib/taxonomy";

export interface Section {
  slug: string;
  category: SectionCategory;
  name: string;
  en: string;
  title: string;
  description: string;
  accent: string;
  glyph: "orbit" | "triangle" | "grid" | "leaf";
  /** 该板块计划覆盖的细分类别 */
  topics: string[];
}

/** 板块的基础信息（分类、名称、主色）全部来自 taxonomy.json */
const base = (slug: string) => {
  const node = taxonomySections[slug];
  if (!node) throw new Error(`[content] taxonomy.json 中缺少板块「${slug}」`);

  return {
    slug,
    category: node.category,
    name: node.name,
    en: node.en,
    accent: node.accent,
  };
};

export const sections: Section[] = [
  {
    ...base("physics"),
    title: "物理 · 看见自然的规则",
    description:
      "光为什么是蓝的，四季为什么轮回。从看得见的现象出发，一步步走到看不见的机制。",
    glyph: "orbit",
    topics: ["光学", "天体", "力学", "热学"],
  },
  {
    ...base("math"),
    title: "数学 · 让抽象长出形状",
    description:
      "函数、概率与几何不只是符号。拖动一条曲线，改变一个参数，抽象关系会在眼前显形。",
    glyph: "triangle",
    topics: ["几何", "代数", "概率", "函数"],
  },
  {
    ...base("computer"),
    title: "计算机 · 拆开算法的黑箱",
    description:
      "排序、搜索与数据结构，都可以被看见。把每一步执行摊开，理解「更快」背后的代价。",
    glyph: "grid",
    topics: ["算法", "数据结构", "复杂度", "系统"],
  },
  {
    ...base("biology"),
    title: "生物 · 观察生命的尺度",
    description:
      "从一个细胞到一整个生态，生命在不同尺度上遵循相似的逻辑。蹲下来，慢慢看。",
    glyph: "leaf",
    topics: ["细胞", "遗传", "进化", "生态"],
  },
];

export const sectionBySlug = (slug: string) =>
  sections.find((section) => section.slug === slug);

export const sectionByCategory = (category: string) =>
  sections.find((section) => section.category === category);
