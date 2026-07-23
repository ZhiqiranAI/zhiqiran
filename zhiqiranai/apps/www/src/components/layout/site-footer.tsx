import { footerLinks } from "@/data/home-content";

export function SiteFooter() {
  return (
    <footer className="border-t border-[color:var(--border-soft)] bg-[color:var(--fill-strong)] text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-10">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center overflow-hidden">
              <img
                src="/方形__1K_1K__1024x1024.png"
                alt="知其然 Logo"
                width={48}
                height={48}
                className="size-full object-cover"
              />
            </span>
            <p className="font-serif-display text-3xl">知其然</p>
          </div>
          <p className="max-w-sm text-sm leading-7 text-white/70">
            知其然是一款把答案讲明白的多模态 AI 教育助手，让每一次提问都更接近真正的理解。
          </p>
          <p className="text-xs uppercase tracking-[0.26em] text-[color:var(--accent)]">
            知其然 · 见其所以然
          </p>
        </div>

        {footerLinks.map((group) => (
          <div key={group.title} className="space-y-4">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-white/50">
              {group.title}
            </p>
            <ul className="space-y-3 text-sm text-white/75">
              {group.links.map((link) => (
                <li key={link.label}>
                  <a className="transition-colors hover:text-white" href={link.href}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 px-5 py-5 text-center text-xs text-white/45 sm:px-8 lg:px-10">
        © 2026 zhiqiranai.com. All rights reserved. 浙ICP备18043162号
      </div>
    </footer>
  );
}
