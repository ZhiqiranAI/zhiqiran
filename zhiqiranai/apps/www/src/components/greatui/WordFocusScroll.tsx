"use client";

/**
 * GreatUI · WordFocusScroll（复制并适配）
 * 来源：https://github.com/Saurabh-2607/GreatUI
 * 滚动时逐个词聚焦浮现。
 */
import React, { useRef } from "react";
import { motion, useScroll, useTransform, MotionValue } from "motion/react";
import { cn } from "../../lib/utils";
import { useMotionDisabled } from "../../lib/useMotionDisabled";

interface FocusWordProps {
  word: string;
  wordIndex: number;
  totalWords: number;
  scrollYProgress: MotionValue<number>;
  minScale: number;
  maxBlur: number;
  minOpacity: number;
  staggerFactor: number;
  wordDuration: number;
  itemClassName?: string;
}

function FocusWord({
  word,
  wordIndex,
  totalWords,
  scrollYProgress,
  minScale,
  maxBlur,
  minOpacity,
  staggerFactor,
  wordDuration,
  itemClassName,
}: FocusWordProps) {
  const safeTotal = Math.max(1, totalWords);
  const start = (wordIndex / safeTotal) * staggerFactor;
  const end = Math.min(1, start + wordDuration);

  const opacity = useTransform(scrollYProgress, [start, end], [minOpacity, 1]);
  const scale = useTransform(scrollYProgress, [start, end], [minScale, 1]);
  const blurVal = useTransform(scrollYProgress, [start, end], [maxBlur, 0]);
  const filter = useTransform(blurVal, (v) =>
    v === 0 ? "none" : `blur(${v}px)`,
  );

  return (
    <motion.span
      style={{ opacity, scale, filter }}
      className={cn("gui-focus-word", itemClassName)}
    >
      {word}
    </motion.span>
  );
}

export interface WordFocusScrollProps
  extends React.HTMLAttributes<HTMLDivElement> {
  text?: string;
  minScale?: number;
  maxBlur?: number;
  minOpacity?: number;
  staggerFactor?: number;
  wordDuration?: number;
  itemClassName?: string;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  offset?: NonNullable<Parameters<typeof useScroll>[0]>["offset"];
}

export function WordFocusScroll({
  text = "",
  minScale = 0.9,
  maxBlur = 8,
  minOpacity = 0,
  staggerFactor = 0.82,
  wordDuration = 0.1,
  itemClassName,
  scrollContainerRef,
  offset = ["start 92%", "end 62%"],
  className,
  ...props
}: WordFocusScrollProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const motionDisabled = useMotionDisabled();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    container: scrollContainerRef,
    offset: offset,
  });

  const effMinScale = motionDisabled ? 1 : minScale;
  const effMaxBlur = motionDisabled ? 0 : maxBlur;
  const effMinOpacity = motionDisabled ? 1 : minOpacity;

  const content = text || "";
  const words = content.split(" ").filter((w) => w.length > 0);

  return (
    <div
      ref={containerRef}
      className={cn("gui-focus-scroll", className)}
      {...props}
    >
      <div className="gui-focus-scroll__inner">
        {words.map((word, i) => (
          <FocusWord
            key={i}
            word={word}
            wordIndex={i}
            totalWords={words.length}
            scrollYProgress={scrollYProgress}
            minScale={effMinScale}
            maxBlur={effMaxBlur}
            minOpacity={effMinOpacity}
            staggerFactor={staggerFactor}
            wordDuration={wordDuration}
            itemClassName={itemClassName}
          />
        ))}
      </div>
    </div>
  );
}

export default WordFocusScroll;
