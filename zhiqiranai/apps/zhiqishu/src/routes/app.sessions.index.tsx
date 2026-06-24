import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Inbox } from 'lucide-react'

import { QuestionComposer } from '#/components/question-composer'
import { useSessionStore } from '#/stores/session-store'

export const Route = createFileRoute('/app/sessions/')({
  component: SessionsIndexPage,
})

function SessionsIndexPage() {
  const navigate = useNavigate()
  const { createSession } = useSessionStore()

  async function handleCreateSession() {
    const session = createSession({ title: '新的数学会话' })
    await navigate({
      to: '/app/sessions/$sessionId',
      params: { sessionId: session.id },
    })
  }

  return (
    <div className="space-y-6">
      <QuestionComposer />

      <section className="rounded-[28px] border border-dashed border-white/10 bg-slate-950/40 px-6 py-10 text-center">
        <div className="mx-auto flex max-w-xl flex-col items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-300/10 text-cyan-100">
            <Inbox className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-2xl font-semibold text-white">
            会话详情页已准备就绪
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-300">
            当前已完成会话列表、创建、切换与删除链路。点击左侧任意会话，或立即创建一条新的题目会话继续进入详情页。
          </p>
          <button
            type="button"
            onClick={() => void handleCreateSession()}
            className="mt-6 rounded-full bg-cyan-300 px-5 py-3 text-sm font-medium text-slate-950 transition hover:bg-cyan-200"
          >
            创建第一条会话
          </button>
        </div>
      </section>
    </div>
  )
}
