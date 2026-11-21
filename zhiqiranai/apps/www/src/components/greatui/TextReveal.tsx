"use client";

/**
 * GreatUI · TextReveal（复制并适配）
 * 来源：https://github.com/Saurabh-2607/GreatUI
 * 滚动驱动的逐字点亮；颜色改为本项目的亮/暗主题令牌。
 */
import React, { useRef, useState, useEffect } from "react";
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "../../lib/utils";
import { useMotionDisabled } from "../../lib/useMotionDisabled";

export interface TextRevealProps {
  paragraphs: string[];
  className?: string;
  paragraphClassName?: string;
  containerRef?: React.RefObject<HTMLElement | null>;
  highlightColor?: string;
  lightWatermarkColor?: string;
  darkWatermarkColor?: string;
  lightTextColor?: string;
  darkTextColor?: string;
}

function useIsDark() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const check = () => {
      setIsDark(document.documentElement.dataset.theme !== "light");
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

export const TextReveal = ({
  paragraphs = [],
  className = "",
  paragraphClassName = "",
  containerRef,
  highlightColor = "#22d3ff",
  lightWatermarkColor = "rgba(66, 85, 122, 0.3)",
  darkWatermarkColor = "rgba(108, 131, 166, 0.34)",
  lightTextColor = "#0c1a33",
  darkTextColor = "#eef4ff",
}: TextRevealProps) => {
  const targetRef = useRef<HTMLDivElement>(null);
  const isDark = useIsDark();
  const motionDisabled = useMotionDisabled();

  const { scrollYProgress } = useScroll({
    target: targetRef,
    container: containerRef,
    offset: ["start 0.75", "end 0.6"],
  });

  if (motionDisabled) {
    return (
      <div ref={targetRef} className={cn("gui-text-reveal", className)}>
        <div className="gui-text-reveal__inner">
          {paragraphs.map((paragraph, index) => (
            <p
              key={index}
              className={cn(
                "gui-text-reveal__p",
                "gui-text-reveal__p--static",
                paragraphClassName,
              )}
            >
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={targetRef} className={cn("gui-text-reveal", className)}>
      <div className="gui-text-reveal__inner">
        {paragraphs.map((paragraph, index) => (
          <Paragraph
            key={index}
            paragraph={paragraph}
            progress={scrollYProgress}
            index={index}
            total={paragraphs.length}
            isDark={isDark}
            paragraphClassName={paragraphClassName}
            highlightColor={highlightColor}
            lightWatermarkColor={lightWatermarkColor}
            darkWatermarkColor={darkWatermarkColor}
            lightTextColor={lightTextColor}
            darkTextColor={darkTextColor}
          />
        ))}
      </div>
    </div>
  );
};

interface ParagraphProps {
  paragraph: string;
  progress: MotionValue<number>;
  index: number;
  total: number;
  isDark: boolean;
  paragraphClassName?: string;
  highlightColor: string;
  lightWatermarkColor: string;
  darkWatermarkColor: string;
  lightTextColor: string;
  darkTextColor: string;
}

const Paragraph = ({
  paragraph,
  progress,
  index,
  total,
  isDark,
  paragraphClassName,
  highlightColor,
  lightWatermarkColor,
  darkWatermarkColor,
  lightTextColor,
  darkTextColor,
}: ParagraphProps) => {
  const words = paragraph.split(" ").filter(Boolean);
  const paragraphStart = index / total;
  const paragraphEnd = (index + 1) / total;

  return (
    <p className={cn("gui-text-reveal__p", paragraphClassName)}>
      {words.map((word, wIndex) => {
        const wordStartFraction = wIndex / words.length;
        const wordEndFraction = (wIndex + 1) / words.length;
        const wordGlobalStart =
          paragraphStart + wordStartFraction * (paragraphEnd - paragraphStart);
        const wordGlobalEnd =
          paragraphStart + wordEndFraction * (paragraphEnd - paragraphStart);

        return (
          <Word
            key={wIndex}
            progress={progress}
            range={[wordGlobalStart, wordGlobalEnd]}
            isDark={isDark}
            highlightColor={highlightColor}
            lightWatermarkColor={lightWatermarkColor}
            darkWatermarkColor={darkWatermarkColor}
            lightTextColor={lightTextColor}
            darkTextColor={darkTextColor}
          >
            {word}
          </Word>
        );
      })}
    </p>
  );
};

interface WordProps {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
  isDark: boolean;
  highlightColor: string;
  lightWatermarkColor: string;
  darkWatermarkColor: string;
  lightTextColor: string;
  darkTextColor: string;
}

const Word = ({
  children,
  progress,
  range,
  isDark,
  highlightColor,
  lightWatermarkColor,
  darkWatermarkColor,
  lightTextColor,
  darkTextColor,
}: WordProps) => {
  const characters = children.split("");

  return (
    <span className="gui-text-reveal__word">
      {characters.map((char, i) => {
        const charStart =
          range[0] + (i / characters.length) * (range[1] - range[0]);
        const charEnd =
          range[0] + ((i + 1) / characters.length) * (range[1] - range[0]);

        return (
          <Character
            key={i}
            progress={progress}
            range={[charStart, charEnd]}
            isDark={isDark}
            highlightColor={highlightColor}
            lightWatermarkColor={lightWatermarkColor}
            darkWatermarkColor={darkWatermarkColor}
            lightTextColor={lightTextColor}
            darkTextColor={darkTextColor}
          >
            {char}
          </Character>
        );
      })}
    </span>
  );
};

interface CharacterProps {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
  isDark: boolean;
  highlightColor: string;
  lightWatermarkColor: string;
  darkWatermarkColor: string;
  lightTextColor: string;
  darkTextColor: string;
}

const Character = ({
  children,
  progress,
  range,
  isDark,
  highlightColor,
  lightWatermarkColor,
  darkWatermarkColor,
  lightTextColor,
  darkTextColor,
}: CharacterProps) => {
  const rangeStart = range[0];
  const rangeEnd = range[1];
  const rangeMid = (rangeStart + rangeEnd) / 2;

  const startColor = isDark ? darkWatermarkColor : lightWatermarkColor;
  const endColor = isDark ? darkTextColor : lightTextColor;

  const color = useTransform(
    progress,
    [
      rangeStart,
      rangeStart + 0.05 * (rangeEnd - rangeStart),
      rangeStart + 0.75 * (rangeEnd - rangeStart),
      rangeEnd,
    ],
    [startColor, startColor, highlightColor, endColor],
  );

  const blur = useTransform(
    progress,
    [rangeStart, rangeMid, rangeEnd],
    ["blur(3px)", "blur(1.2px)", "blur(0px)"],
  );

  const opacity = useTransform(
    progress,
    [0, rangeStart, rangeEnd],
    [0.22, 0.22, 1],
  );

  return (
    <motion.span
      style={{ color, opacity, filter: blur }}
      className="gui-text-reveal__char"
    >
      {children}
    </motion.span>
  );
};

export default TextReveal;
