"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * 同时尊重系统「减少动态效果」与站内设置（data-motion="off"）。
 */
export function useMotionDisabled() {
  const prefersReduced = useReducedMotion();
  const [settingOff, setSettingOff] = useState(false);

  useEffect(() => {
    const check = () => {
      setSettingOff(document.documentElement.dataset.motion === "off");
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });
    return () => observer.disconnect();
  }, []);

  return Boolean(prefersReduced) || settingOff;
}
