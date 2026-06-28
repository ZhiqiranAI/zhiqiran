"use client";

import { useEffect, useState } from "react";

import { MoonStar, SunMedium } from "lucide-react";

type ThemeToggleProps = {
  className?: string;
  compact?: boolean;
};

export function ThemeToggle({
  className = "",
  compact = false,
}: ThemeToggleProps) {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const root = document.documentElement;
    const storedTheme = window.localStorage.getItem("zhiqiran-theme");
    const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const nextTheme =
      storedTheme === "dark" || storedTheme === "light"
        ? storedTheme
        : systemPrefersDark
          ? "dark"
          : "light";

    root.classList.toggle("dark", nextTheme === "dark");
    setTheme(nextTheme);
    setMounted(true);
  }, []);

  const isDark = mounted && theme === "dark";

  function handleToggle() {
    const nextTheme = isDark ? "light" : "dark";
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    window.localStorage.setItem("zhiqiran-theme", nextTheme);
    setTheme(nextTheme);
  }

  return (
    <button
      type="button"
      aria-label={isDark ? "切换到浅色模式" : "切换到深色模式"}
      title={isDark ? "切换到浅色模式" : "切换到深色模式"}
      onClick={handleToggle}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-full border border-[color:var(--border-strong)] bg-[color:var(--surface)]/78 text-[color:var(--ink)] shadow-sm backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-[color:var(--surface)]",
        compact ? "size-11" : "px-4 py-3 text-sm font-semibold",
        className,
      ].join(" ")}
    >
      {isDark ? <SunMedium className="size-4.5" /> : <MoonStar className="size-4.5" />}
      {compact ? null : <span>{isDark ? "浅色" : "深色"}</span>}
    </button>
  );
}
