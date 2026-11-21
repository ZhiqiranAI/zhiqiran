"use client";

/**
 * 全站路由转场：纯色淡入淡出。
 * 点击站内链接时先让整屏纯色盖住，再跳转；新页面挂载后从纯色淡出。
 * 不再使用百叶窗分片，也不显示任何文字。
 */
import { useEffect, useRef, useState } from "react";

const NAV_KEY = "zqr:nav";
const FADE_MS = 240;

function isPlainLeftClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export default function PageTransition() {
  const [leaving, setLeaving] = useState(false);
  const [covered] = useState(() => {
    if (typeof window === "undefined") return false;
    return sessionStorage.getItem(NAV_KEY) === "1";
  });
  const [visible, setVisible] = useState(covered);

  useEffect(() => {
    sessionStorage.removeItem(NAV_KEY);
    document.documentElement.removeAttribute("data-nav");

    if (!covered) return;

    /* 等首帧绘制完成后再淡出，避免元素刚挂载就被跳过动画 */
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setVisible(false));
    });

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      sessionStorage.removeItem(NAV_KEY);
      document.documentElement.removeAttribute("data-nav");
      setVisible(false);
    };
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [covered]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !isPlainLeftClick(event)) return;

      const reducedNow =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.documentElement.dataset.motion === "off";
      if (reducedNow) return;

      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.dataset.noTransition !== undefined) return;

      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("javascript:")
      ) {
        return;
      }
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      sessionStorage.setItem(NAV_KEY, "1");
      setLeaving(true);
      setVisible(true);

      window.setTimeout(() => {
        window.location.assign(url.href);
      }, FADE_MS);
    };

    document.addEventListener("click", handleClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
    };
  }, []);

  return (
    <div
      className="gui-fade"
      data-visible={visible || leaving ? "true" : "false"}
      aria-hidden="true"
    />
  );
}
