export const defaultSiteMeta = {
  title: "知其然 ZhiqiranAI | 把答案讲明白的多模态 AI 教育助手",
  description:
    "知其然是一款面向初高中的多模态 AI 教育助手，通过文本讲解、手写公式、交互图形和动画视频，把答案转化为适合教学的内容。",
  shortTitle: "知其然 ZhiqiranAI",
  shortDescription:
    "不止回答问题，而是把知识讲明白的多模态 AI 教育助手。",
  twitterDescription:
    "让用户一进入页面，就理解知其然不是在回答问题，而是在把知识讲明白。",
  keywords: [
    "知其然",
    "ZhiqiranAI",
    "多模态 AI 教育助手",
    "AI 教学助手",
    "AI 解题讲解",
    "初高中 AI 学习工具",
  ],
  iconPath: "/方形__1K_1K__1024x1024.png",
  locale: "zh_CN",
  siteName: "知其然 ZhiqiranAI",
};

export function buildPageMeta(title: string, description: string) {
  const fullTitle = `${title} | 知其然 ZhiqiranAI`;

  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
      { property: "og:image", content: defaultSiteMeta.iconPath },
      { name: "twitter:image", content: defaultSiteMeta.iconPath },
    ],
  };
}
