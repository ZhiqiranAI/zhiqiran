"use client";

import { TextReveal } from "./TextReveal";

/** 首页滚动叙事：GreatUI TextReveal */
export default function ManifestoReveal() {
  return (
    <TextReveal
      paragraphs={[
        "我们从不缺答案，缺的是看见答案如何发生。",
        "当一束光穿过大气，当两个数字交换了位置，抽象第一次有了形状。",
        "知其然，是记住结论；知其所以然，是亲手把它再推导一遍。",
      ]}
      highlightColor="#22d3ff"
    />
  );
}
