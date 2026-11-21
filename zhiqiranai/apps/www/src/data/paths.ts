export interface PathStep {
  title: string;
  /** 对应课程 slug；为空表示仍在编写 */
  slug?: string;
  note?: string;
}

export interface LearningPath {
  slug: string;
  title: string;
  en: string;
  tag: string;
  description: string;
  accent: string;
  level: string;
  steps: PathStep[];
}

export const paths: LearningPath[] = [
  {
    slug: "curiosity",
    title: "好奇心入门",
    en: "Start with Curiosity",
    tag: "推荐起点",
    description:
      "三门课，三次「原来如此」。不按学科分，只按好奇心排——从头顶的天空，到脚下的季节，再到手里的一行代码。",
    accent: "#1fae5b",
    level: "零基础",
    steps: [
      { title: "为什么天空是蓝色的？", slug: "why-sky-is-blue" },
      { title: "四季，真的是因为离太阳更近吗？", slug: "four-seasons" },
      { title: "排序，为什么这么难？", slug: "sorting-algorithms" },
    ],
  },
  {
    slug: "seeing-nature",
    title: "看见自然",
    en: "Seeing Nature",
    tag: "物理线",
    description:
      "从光与季节出发，练习「先观察、再建模」的思维方式。每一站都从一个你早已习惯、却从未追问的现象开始。",
    accent: "#2fa8c4",
    level: "入门 · 物理",
    steps: [
      { title: "光的散射：天空的颜色", slug: "why-sky-is-blue" },
      { title: "地轴倾角：四季的真相", slug: "four-seasons" },
      { title: "折射与彩虹", note: "正在编写" },
    ],
  },
  {
    slug: "algorithm",
    title: "算法启蒙",
    en: "Algorithm First Steps",
    tag: "计算机线",
    description:
      "先看见算法怎么一步步工作，再去理解「更快」为什么从来不是免费的。从一次交换、一次比较开始。",
    accent: "#e0a800",
    level: "入门 · 计算机",
    steps: [
      { title: "排序：从冒泡到分治", slug: "sorting-algorithms" },
      { title: "复杂度：增长的代价", note: "正在编写" },
      { title: "数据结构：把信息摆好", note: "正在编写" },
    ],
  },
];
