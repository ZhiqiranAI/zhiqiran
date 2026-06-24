import { useEffect, useState } from 'react'
import { useAuthStore } from '#/stores/auth-store'

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const [hasMounted, setHasMounted] = useState(false)
  const { status, initialized, refresh } = useAuthStore()

  useEffect(() => {
    setHasMounted(true)
  }, [])

  useEffect(() => {
    if (!hasMounted || initialized || status !== 'idle') {
      return
    }

    void refresh()
  }, [hasMounted, initialized, refresh, status])

  if (!hasMounted || !initialized || status === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6">
        <div className="w-full max-w-md rounded-[28px] border border-white/10 bg-white/5 p-8 text-center shadow-2xl shadow-cyan-950/30 backdrop-blur">
          <p className="text-sm uppercase tracking-[0.35em] text-cyan-200">
            Session
          </p>
          <h2 className="mt-4 text-2xl font-semibold text-white">
            正在恢复登录态
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            当前正在读取会话信息并校验访问权限，请稍候。
          </p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
