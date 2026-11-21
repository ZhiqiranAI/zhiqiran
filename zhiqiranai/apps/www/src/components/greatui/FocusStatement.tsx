"use client";

import { WordFocusScroll } from "./WordFocusScroll";

/** 首页滚动聚焦：GreatUI WordFocusScroll */
export default function FocusStatement() {
  return (
    <WordFocusScroll
      text="理解 不是 记住 结论， 而是 亲手 复现 一次 推导。"
      itemClassName="gui-focus-word--accent"
    />
  );
}
