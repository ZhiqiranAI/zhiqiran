export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="app-footer mt-18 px-4 pb-14 pt-6 text-[var(--text-secondary)]">
      <div className="app-footer-shell mx-auto flex w-full max-w-[1380px] flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-end">
        <div>
          <p className="m-0 mt-2 text-sm font-medium text-[var(--text-primary)]">知其然 AI 智能体 MVP</p>
          <p className="m-0 mt-1 text-sm">结构化教学工作台，服务知其数与知其文两条学习链路。</p>
        </div>
        <div className="text-sm text-[var(--text-tertiary)]">
          &copy; {year} 杭州知其然人工智能科技有限公司
        </div>
      </div>
    </footer>
  )
}
