import { Menu } from "lucide-react";

import { navItems } from "@/data/home-content";
import { SiteAuthActions } from "@/components/auth/site-auth-actions";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SlideArrowButton } from "@/components/ui/slide-arrow-button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-[color:var(--border-soft)] bg-[color:var(--surface-glass)]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-4 sm:px-8 lg:px-10">
        <a href="/" className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center overflow-hidden">
            <img
              src="/方形__1K_1K__1024x1024.png"
              alt="知其然 Logo"
              width={44}
              height={44}
              className="size-full object-cover"
            />
          </span>
          <div>
            <p className="font-serif-display text-lg font-semibold text-[color:var(--ink)]">
              知其然
            </p>
            <p className="text-xs tracking-[0.25em] text-[color:var(--muted-ink)] uppercase">
              ZhiqiranAI
            </p>
          </div>
        </a>

        <nav className="hidden items-center gap-7 lg:flex">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[color:var(--muted-ink)] transition-colors duration-300 hover:text-[color:var(--ink)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <ThemeToggle />
          <SlideArrowButton
            href="/#demos"
            inverted
            className="min-h-11 bg-[color:var(--surface)]/78"
            primaryColor="var(--accent-strong)"
          >
            观看演示
          </SlideArrowButton>
          <SiteAuthActions />
        </div>

        <details className="group relative lg:hidden">
          <summary className="flex list-none items-center gap-2 rounded-full border border-[color:var(--border-strong)] bg-[color:var(--surface)]/80 px-4 py-2 text-sm font-semibold text-[color:var(--ink)]">
            <Menu className="size-4" />
            菜单
          </summary>
          <div className="absolute right-0 top-[calc(100%+0.75rem)] w-72 rounded-[28px] border border-[color:var(--border-soft)] bg-[color:var(--surface)]/95 p-5 shadow-[0_18px_60px_rgba(11,22,49,0.18)] backdrop-blur-xl">
            <div className="space-y-4">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="block rounded-2xl border border-transparent px-3 py-2 text-sm font-medium text-[color:var(--ink)] transition-colors duration-300 hover:border-[color:var(--border-soft)] hover:bg-[color:var(--surface-alt)]"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="mt-5 grid gap-3">
              <ThemeToggle compact className="w-full" />
              <a
                href="/api/auth/login?returnTo=%2F"
                className="inline-flex w-full items-center justify-center rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:opacity-90"
              >
                统一登录
              </a>
              <SlideArrowButton
                href="/#demos"
                inverted
                className="w-full bg-[color:var(--surface)]/78"
                primaryColor="var(--accent-strong)"
              >
                观看演示
              </SlideArrowButton>
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}
