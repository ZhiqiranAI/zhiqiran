import {
  formatCapabilityCount,
  ideatoneConfig,
  ideatoneServerSharedEntrypoints,
  packageGroups,
} from "@ideatone/core"
import { HeroCard } from "@ideatone/ui"

const highlights = [
  "pnpm workspace 多包管理",
  "Turborepo 任务编排",
  "共享 core 与 ui 包",
  "已接入 @zhiqiran/* 共享底层能力",
  "Vite + React 应用入口",
]

export default function App() {
  return (
    <main className="app-shell">
      <HeroCard
        eyebrow="Monorepo Starter"
        title={ideatoneConfig.name}
        description={ideatoneConfig.description}
      >
        <div className="hero-meta">
          <span>Workspace groups: {packageGroups.join(" / ")}</span>
          <span>App: apps/web</span>
          <span>Shared capabilities: {formatCapabilityCount()}</span>
        </div>
      </HeroCard>

      <section className="panel">
        <h2>开箱即用</h2>
        <ul>
          {highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>共享接入入口</h2>
        <ul>
          {ideatoneServerSharedEntrypoints.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </main>
  )
}
