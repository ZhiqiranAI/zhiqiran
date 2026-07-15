export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="app-footer mt-18 px-4 pb-14 pt-6 text-[var(--text-secondary)]">
      <div className="app-footer-shell mx-auto flex w-full max-w-[1380px] flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-end">
        <div>
          <p className="m-0 text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">知其然系统入口</p>
          <p className="m-0 mt-2 text-sm font-medium text-[var(--text-primary)]">&copy; {year} 知其然 MVP</p>
          <p className="m-0 mt-1 text-sm">结构化教学工作台，服务知其数与知其文两条学习链路。</p>
        </div>
        <div className="text-sm text-[var(--text-tertiary)]">
          首页负责理解系统，工作台负责真正使用系统。
        </div>
      </div>
    </footer>
  )
}
