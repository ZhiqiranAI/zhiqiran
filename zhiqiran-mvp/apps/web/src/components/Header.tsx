import { Link } from '@tanstack/react-router'
import { Blocks, BrainCircuit, Languages } from 'lucide-react'
import ThemeToggle from './ThemeToggle'

export default function Header() {
  return (
    <header className="sticky top-0 z-50 px-4 pt-3">
      <nav className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-3 gap-y-2 py-3 sm:py-4">
        <div className="app-shell-glass absolute inset-x-4 top-3 -z-10 h-[72px] rounded-[28px]" />
        <h2 className="m-0 flex-shrink-0 text-base font-semibold tracking-tight text-[var(--text-primary)]">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--line-soft)] bg-[color:var(--surface-primary)] px-3 py-1.5 text-sm text-[var(--text-primary)] no-underline shadow-[var(--shadow-soft)] sm:px-4 sm:py-2"
          >
            <Blocks size={16} />
            知其然
          </Link>
        </h2>

        <div className="order-3 flex w-full flex-wrap items-center gap-x-4 gap-y-1 pb-1 text-sm font-semibold sm:order-none sm:w-auto sm:flex-nowrap sm:pb-0">
          <Link
            to="/"
            className="rounded-full px-3 py-2 text-[var(--text-secondary)] no-underline transition hover:bg-white/10 hover:text-[var(--text-primary)]"
            activeProps={{ className: 'app-segment-active rounded-full px-3 py-2 no-underline' }}
          >
            首页
          </Link>
          <Link
            to="/workspace/shu"
            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[var(--text-secondary)] no-underline transition hover:bg-white/10 hover:text-[var(--text-primary)]"
            activeProps={{ className: 'app-segment-active inline-flex items-center gap-2 rounded-full px-3 py-2 no-underline' }}
          >
            <BrainCircuit size={16} />
            知其数
          </Link>
          <Link
            to="/workspace/wen"
            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[var(--text-secondary)] no-underline transition hover:bg-white/10 hover:text-[var(--text-primary)]"
            activeProps={{ className: 'app-segment-active inline-flex items-center gap-2 rounded-full px-3 py-2 no-underline' }}
          >
            <Languages size={16} />
            知其文
          </Link>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
        </div>
      </nav>
    </header>
  )
}
