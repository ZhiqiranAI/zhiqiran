import { useEffect, useMemo, useRef, useState } from 'react'

import type { ResponseBlockRecord } from '#/lib/sessions'

declare global {
  interface Window {
    GGBApplet?: new (params: Record<string, unknown>) => {
      inject: (container: HTMLElement) => void
    }
  }
}

export function GeoGebraEmbed({ block }: { block: ResponseBlockRecord }) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const script = useMemo(() => {
    return typeof block.content.script === 'string' ? block.content.script : ''
  }, [block.content.script])

  useEffect(() => {
    if (!mountRef.current || !script.trim()) {
      setStatus('error')
      setErrorMessage('GeoGebra 脚本为空，暂时无法渲染。')
      return
    }

    let cancelled = false

    const run = async () => {
      try {
        setStatus('loading')
        setErrorMessage(null)
        await ensureGeoGebraApi()

        if (cancelled || !mountRef.current || !window.GGBApplet) {
          return
        }

        const config = readGeoGebraConfig(block.renderHints)
        const commands = script
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)

        const applet = new window.GGBApplet({
          appName: config.appName,
          width: config.width,
          height: config.height,
          showToolBar: false,
          showAlgebraInput: false,
          showResetIcon: true,
          language: 'zh',
          useBrowserForJS: true,
          axis: config.showAxis,
          grid: config.showGrid,
          xAxisMin: config.xAxisRange[0],
          xAxisMax: config.xAxisRange[1],
          yAxisMin: config.yAxisRange[0],
          yAxisMax: config.yAxisRange[1],
          appletOnLoad(api: { evalCommand: (command: string) => void }) {
            for (const command of commands) {
              api.evalCommand(command)
            }

            if (!cancelled) {
              setStatus('ready')
            }
          },
        })

        mountRef.current.replaceChildren()
        applet.inject(mountRef.current)
      } catch (error) {
        if (!cancelled) {
          setStatus('error')
          setErrorMessage(
            error instanceof Error ? error.message : 'GeoGebra 加载失败。',
          )
        }
      }
    }

    void run()

    return () => {
      cancelled = true
      mountRef.current?.replaceChildren()
    }
  }, [block.renderHints, script])

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/70">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs text-slate-400">
        <span>GeoGebra 交互坐标系</span>
        <span>
          {status === 'ready'
            ? '已就绪'
            : status === 'loading'
              ? '加载中'
              : '失败'}
        </span>
      </div>
      <div ref={mountRef} className="min-h-[360px] bg-white" />
      {errorMessage ? (
        <div className="border-t border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">
          {errorMessage}
        </div>
      ) : null}
    </div>
  )
}

function readGeoGebraConfig(renderHints: Record<string, unknown>) {
  const config =
    renderHints.config && typeof renderHints.config === 'object'
      ? (renderHints.config as Record<string, unknown>)
      : {}

  return {
    appName:
      config.appName === 'graphing' || config.appName === 'geometry'
        ? config.appName
        : 'graphing',
    width: typeof config.width === 'number' ? config.width : 720,
    height: typeof config.height === 'number' ? config.height : 420,
    showAxis: typeof config.showAxis === 'boolean' ? config.showAxis : true,
    showGrid: typeof config.showGrid === 'boolean' ? config.showGrid : true,
    xAxisRange: Array.isArray(config.xAxisRange)
      ? [Number(config.xAxisRange[0] ?? -6), Number(config.xAxisRange[1] ?? 6)]
      : [-6, 6],
    yAxisRange: Array.isArray(config.yAxisRange)
      ? [Number(config.yAxisRange[0] ?? -6), Number(config.yAxisRange[1] ?? 10)]
      : [-6, 10],
  }
}

async function ensureGeoGebraApi() {
  if (typeof window === 'undefined') {
    return
  }

  if (window.GGBApplet) {
    return
  }

  await new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.geogebra.org/apps/deployggb.js"]',
    )

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(), { once: true })
      existingScript.addEventListener(
        'error',
        () => reject(new Error('GeoGebra API 加载失败。')),
        { once: true },
      )

      if (window.GGBApplet) {
        resolve()
      }
      return
    }

    const script = document.createElement('script')
    script.src = 'https://www.geogebra.org/apps/deployggb.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('GeoGebra API 加载失败。'))
    document.head.appendChild(script)
  })
}
