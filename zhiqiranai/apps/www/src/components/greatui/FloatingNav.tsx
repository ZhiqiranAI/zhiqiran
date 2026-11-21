"use client";

/**
 * 顶部导航：基于 GreatUI FloatingMenu 的结构与动效进行适配。
 * 来源：https://github.com/Saurabh-2607/GreatUI
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "../../lib/utils";

const LINKS = [
  { href: "/", label: "首页", en: "Home" },
  { href: "/learn", label: "课程", en: "Courses" },
  { href: "/paths", label: "学习路径", en: "Paths" },
  { href: "/classroom", label: "课堂模式", en: "Classroom" },
];

const QUICK_LINKS = [
  { href: "/#modes", label: "学习方式" },
  { href: "/#catalog", label: "课程目录" },
  { href: "/#progress", label: "学习进度" },
];

export default function FloatingNav({ currentPath = "/" }: { currentPath?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewport, setViewport] = useState({ w: 1440, h: 900 });
  const containerRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) =>
    href === "/" ? currentPath === "/" : currentPath.startsWith(href);

  useEffect(() => {
    const update = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  /* 浏览器往返缓存恢复时收起菜单，避免沿用旧的滚动锁 */
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsOpen(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const closedWidth = Math.min(340, viewport.w - 32);
  const openWidth = Math.min(420, viewport.w - 32);
  const openHeight = Math.min(596, viewport.h - 40);

  return (
    <div ref={containerRef} className="gui-floatnav">
      <motion.div
        className={cn("gui-floatnav__shell", { "is-open": isOpen })}
        initial={false}
        animate={{
          width: isOpen ? openWidth : closedWidth,
          height: isOpen ? openHeight : 64,
          borderRadius: isOpen ? 26 : 999,
        }}
        transition={{ type: "spring", stiffness: 340, damping: 32 }}
      >
        <div
          className="gui-floatnav__bar"
          onClick={() => {
            if (!isOpen) setIsOpen(true);
          }}
        >
          <a className="gui-floatnav__brand" href="/" aria-label="知其然首页">
            <img src="/brand/logo.png" alt="" width="28" height="28" />
            <span className="gui-floatnav__name">
              知其然
              <span className="gui-floatnav__sub">Know&nbsp;Why</span>
            </span>
          </a>

          <div className="gui-floatnav__actions">
            <button
              className="gui-floatnav__icon"
              type="button"
              data-theme-toggle
              aria-label="切换亮暗主题"
              title="切换亮暗主题"
              onClick={(event) => event.stopPropagation()}
            >
              <svg
                className="theme-icon theme-icon--sun"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                className="theme-icon theme-icon--moon"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <button
              className="gui-floatnav__icon"
              type="button"
              data-settings-open
              aria-label="打开设置"
              title="设置"
              onClick={(event) => event.stopPropagation()}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="3.1" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M19.4 14.6a1.6 1.6 0 0 0 .32 1.77l.06.06a1.94 1.94 0 1 1-2.74 2.74l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-.97 1.46V21a1.94 1.94 0 1 1-3.88 0v-.1a1.6 1.6 0 0 0-1.05-1.46 1.6 1.6 0 0 0-1.77.32l-.06.06a1.94 1.94 0 1 1-2.74-2.74l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.46-.97H3a1.94 1.94 0 1 1 0-3.88h.1a1.6 1.6 0 0 0 1.46-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a1.94 1.94 0 1 1 2.74-2.74l.06.06a1.6 1.6 0 0 0 1.77.32H9a1.6 1.6 0 0 0 .97-1.46V3a1.94 1.94 0 1 1 3.88 0v.1a1.6 1.6 0 0 0 .97 1.46 1.6 1.6 0 0 0 1.77-.32l.06-.06a1.94 1.94 0 1 1 2.74 2.74l-.06.06a1.6 1.6 0 0 0-.32 1.77V9a1.6 1.6 0 0 0 1.46.97H21a1.94 1.94 0 1 1 0 3.88h-.1a1.6 1.6 0 0 0-1.5.75Z"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <button
              className={cn("gui-floatnav__chip", { "is-open": isOpen })}
              type="button"
              aria-expanded={isOpen}
              aria-label={isOpen ? "收起菜单" : "打开菜单"}
              onClick={(event) => {
                event.stopPropagation();
                setIsOpen((prev) => !prev);
              }}
            >
              <span className="gui-floatnav__chip-label">
                {isOpen ? "收起" : "菜单"}
              </span>
              <span className="gui-floatnav__chip-icon" aria-hidden="true">
                <i />
                <i />
              </span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              className="gui-floatnav__panel"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="gui-floatnav__label">
                导航 <span>Navi</span>
              </div>

              <nav className="gui-floatnav__links" aria-label="主导航">
                {LINKS.map((link, index) => (
                  <motion.a
                    key={link.href}
                    href={link.href}
                    className={cn("gui-floatnav__link", {
                      "is-active": isActive(link.href),
                    })}
                    onClick={() => setIsOpen(false)}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.06 + index * 0.05, duration: 0.32 }}
                  >
                    <span className="gui-floatnav__index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="gui-floatnav__link-label">{link.label}</span>
                    <span className="gui-floatnav__link-en">{link.en}</span>
                  </motion.a>
                ))}
              </nav>

              <div className="gui-floatnav__sep" />

              <div className="gui-floatnav__label">
                快速前往 <span>Jump</span>
              </div>
              <div className="gui-floatnav__quick">
                {QUICK_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                  >
                    {link.label}
                  </a>
                ))}
              </div>

              <a
                className="gui-floatnav__cta"
                href="/learn"
                onClick={() => setIsOpen(false)}
              >
                开始学习
                <span aria-hidden="true">→</span>
              </a>

              <div className="gui-floatnav__foot">
                知其然 · 知其所以然
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
