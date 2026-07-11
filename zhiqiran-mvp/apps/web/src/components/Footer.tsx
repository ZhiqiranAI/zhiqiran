export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="mt-20 px-4 pb-14 pt-8 text-[var(--text-secondary)]">
      <div className="app-shell-glass mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-4 rounded-[30px] px-6 py-6 text-center sm:flex-row sm:text-left">
        <div>
          <p className="m-0 text-sm font-medium text-[var(--text-primary)]">&copy; {year} 知其然 MVP。知其然·见其所以然。</p>
          <p className="m-0 mt-1 text-sm">教学型 AI 工作台原型，聚焦知其数与知其文核心能力验证。</p>
        </div>
        <p className="m-0 text-sm">TanStack Start · DeepSeek · Qwen · GeoGebra · Mermaid</p>
      </div>
    </footer>
  )
}
