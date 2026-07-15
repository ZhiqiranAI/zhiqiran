import { Link } from '@tanstack/react-router'
import { Blocks, BrainCircuit, Languages } from 'lucide-react'
import ThemeToggle from './ThemeToggle'

export default function Header() {
  return (
    <header className="app-topbar sticky top-0 z-50 px-4 pt-4">
      <nav className="app-topbar-shell mx-auto flex w-full max-w-[1380px] flex-wrap items-center gap-x-3 gap-y-3 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="m-0 flex-shrink-0 text-base font-semibold tracking-tight text-[var(--text-primary)]">
          <Link
            to="/"
            className="app-brand-link inline-flex items-center gap-2 px-3 py-2 text-sm text-[var(--text-primary)] no-underline sm:px-4"
          >
            <Blocks size={16} />
            知其然
          </Link>
        </h2>

        <div className="app-topbar-nav order-3 flex w-full flex-wrap items-center gap-x-2 gap-y-2 pb-1 text-sm font-semibold sm:order-none sm:w-auto sm:flex-nowrap sm:pb-0">
          <Link
            to="/"
            className="app-topbar-link px-3 py-2 text-[var(--text-secondary)] no-underline transition hover:text-[var(--text-primary)]"
            activeProps={{ className: 'app-topbar-link app-segment-active px-3 py-2 no-underline' }}
          >
            首页
          </Link>
          <Link
            to="/workspace/shu"
            className="app-topbar-link inline-flex items-center gap-2 px-3 py-2 text-[var(--text-secondary)] no-underline transition hover:text-[var(--text-primary)]"
            activeProps={{ className: 'app-topbar-link app-segment-active inline-flex items-center gap-2 px-3 py-2 no-underline' }}
          >
            <BrainCircuit size={16} />
            知其数
          </Link>
          <Link
            to="/workspace/wen"
            className="app-topbar-link inline-flex items-center gap-2 px-3 py-2 text-[var(--text-secondary)] no-underline transition hover:text-[var(--text-primary)]"
            activeProps={{ className: 'app-topbar-link app-segment-active inline-flex items-center gap-2 px-3 py-2 no-underline' }}
          >
            <Languages size={16} />
            知其文
          </Link>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
        </div>
      </nav>
    </header>
  )
}
