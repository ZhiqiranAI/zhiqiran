import { AlertTriangle, BadgeCheck, LoaderCircle, Orbit } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type {
  ContentItem,
  GeoGebraContentItem,
  GeoGebraRuntimeError,
  GeoGebraValidationStatus,
} from '@zhiqiran/mvp-protocol'
import {
  extractAssignedLabel,
  extractPrimaryReferencedLabel,
  extractReferencedLabels,
  extractRelevantLabel,
  isGeoGebraPresentationCommand,
  isGlobalPresentationCommand,
  parseGeoGebraCommands,
  sanitizeGeoGebraScript,
} from '@zhiqiran/mvp-geogebra-skill/runtime-shared'

declare global {
  interface Window {
    GGBApplet?: new (
      config: Record<string, unknown> & { appletOnLoad?: (api: GeoGebraApi) => void },
      start: boolean,
    ) => GeoGebraAppletHandle
  }
}

type GeoGebraAppletHandle = {
  inject: (id: string) => void
  remove?: () => void
}

type GeoGebraApi = {
  evalCommand: (command: string) => boolean
  exists?: (label: string) => boolean
}

type GeoValidationResult =
  | { ok: true }
  | { ok: false; failedCommand: string; message: string; runtimeErrors: GeoGebraRuntimeError[] }

const GEO_SCRIPT_ID = 'zhiqiran-geogebra-script'
const GEO_SCRIPT_SRC = 'https://www.geogebra.org/apps/deployggb.js'
const GEO_VALIDATION_TIMEOUT_MS = 8000
const MAX_GEO_COMMANDS = 24
const GEO_SCRIPT_LOAD_TIMEOUT_MS = 10000
const GEO_RUNTIME_READY_TIMEOUT_MS = 5000
const REPAIR_RETRY_DELAY_MS = 1200
const DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event'
const DEBUG_SESSION_ID = 'geogebra-stuck-validating'
let canReportDebugEvent = true
let geoScriptLoadPromise: Promise<void> | null = null

function isDebugEnabled() {
  return typeof window !== 'undefined' && window.location.search.includes('__debug_runtime=1')
}

function reportDebugEvent(payload: {
  runId: 'pre-fix' | 'post-fix'
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  if (!isDebugEnabled() || !canReportDebugEvent) {
    return
  }

  fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {
    canReportDebugEvent = false
  })
}

function summarizeScript(script: string) {
  const commands = parseGeoGebraCommands(script)
  return {
    commandCount: commands.length,
    firstCommands: commands.slice(0, 6).map((item) => item.command),
    lastCommands: commands.slice(-3).map((item) => item.command),
  }
}

export function ShuVisualPanel({
  item,
  order,
  question,
  outline,
  onItemUpdate,
}: {
  item: GeoGebraContentItem
  order: number
  question: string
  outline?: string
  onItemUpdate: (itemId: string, updater: (item: ContentItem) => ContentItem) => void
}) {
  const rawId = useId()
  const appletId = rawId.replace(/:/g, '')
  const validationAttempts = item.validation?.attempts ?? 0
  const [shouldStartValidation] = useState(true)
  const onItemUpdateRef = useRef(onItemUpdate)
  const appletHandleRef = useRef<GeoGebraAppletHandle | null>(null)
  const panelRef = useRef<HTMLElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    onItemUpdateRef.current = onItemUpdate
  }, [onItemUpdate])

  useEffect(() => {
    if (!shouldStartValidation) {
      return
    }

    const effectKey = `${item.id}:${item.script}:${validationAttempts}`
    const validationRunId = `${item.id}:attempt-${validationAttempts}:ts-${Date.now()}`
    // #region debug-point A:effect-enter
    reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'A', location: 'ShuVisualPanel.tsx:64', msg: '[DEBUG] geogebra effect entered', data: { itemId: item.id, effectKey, validationRunId, status: item.validation?.status ?? 'pending', attempts: item.validation?.attempts ?? 0, title: item.title, scriptSummary: summarizeScript(item.script) } })
    // #endregion
    let cancelled = false
    void (async () => {
      let attempts = validationAttempts
      let workingScript = sanitizeGeoGebraScript(item.script)
      let workingCaption = item.caption

      while (!cancelled) {
        onItemUpdateRef.current(item.id, (current) =>
          current.kind === 'geogebra'
            ? {
                ...current,
                script: workingScript,
                caption: workingCaption ?? current.caption,
                validation: {
                  status: 'validating',
                  attempts,
                  message:
                    attempts > 0 ? `正在验证第 ${attempts} 次修复后的脚本。` : current.validation?.message,
                  failedCommand: current.validation?.failedCommand,
                  errors: current.validation?.errors,
                },
              }
            : current,
        )

        // #region debug-point C:status-validating
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'C', location: 'ShuVisualPanel.tsx:99', msg: '[DEBUG] validation state updated to validating', data: { itemId: item.id, validationRunId, attempts, previousStatus: item.validation?.status ?? 'pending', scriptSummary: summarizeScript(workingScript) } })
        // #endregion
        // #region debug-point B:validate-start
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:102', msg: '[DEBUG] geogebra validate start', data: { itemId: item.id, validationRunId, scriptLength: workingScript.length, attempts, scriptSummary: summarizeScript(workingScript) } })
        // #endregion
        const result = await mountAndValidateGeoGebra(appletId, workingScript, appletHandleRef)
        if (cancelled) {
          // #region debug-point D:validate-cancelled
          reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'D', location: 'ShuVisualPanel.tsx:104', msg: '[DEBUG] validation result ignored because effect was cancelled', data: { itemId: item.id, validationRunId, attempts } })
          // #endregion
          return
        }

        if (result.ok) {
          // #region debug-point B:validate-success
          reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:114', msg: '[DEBUG] geogebra validate success', data: { itemId: item.id, validationRunId, attempts, scriptSummary: summarizeScript(workingScript), containerChildCount: document.getElementById(appletId)?.childElementCount ?? 0 } })
          // #endregion
          onItemUpdateRef.current(item.id, (current) =>
            current.kind === 'geogebra'
              ? {
                  ...current,
                  script: workingScript,
                  caption: workingCaption ?? current.caption,
                  validation: {
                    status: attempts > 0 ? 'repaired' : 'passed',
                    attempts,
                    message:
                      attempts > 0
                        ? `脚本经过 ${attempts} 次真实修复后通过验证。`
                        : '脚本已通过真实执行验证。',
                    failedCommand: undefined,
                    errors: [],
                  },
                }
              : current,
          )
          // #region debug-point C:status-passed
          reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'C', location: 'ShuVisualPanel.tsx:130', msg: '[DEBUG] validation state updated after success', data: { itemId: item.id, validationRunId, nextStatus: attempts > 0 ? 'repaired' : 'passed', attempts } })
          // #endregion
          return
        }

        attempts += 1
        // #region debug-point C:validate-failed
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'C', location: 'ShuVisualPanel.tsx:135', msg: '[DEBUG] geogebra validate failed', data: { itemId: item.id, validationRunId, attempts, failedCommand: result.failedCommand, message: result.message, runtimeErrorCount: result.runtimeErrors.length } })
        // #endregion

        onItemUpdateRef.current(item.id, (current) =>
          current.kind === 'geogebra'
            ? {
                ...current,
                script: workingScript,
                caption: workingCaption ?? current.caption,
                validation: {
                  status: 'repairing',
                  attempts,
                  message: `第 ${attempts} 次修复中：${result.message}`,
                  failedCommand: result.failedCommand,
                  errors: result.runtimeErrors,
                },
              }
            : current,
        )

        // #region debug-point C:status-repairing
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'C', location: 'ShuVisualPanel.tsx:168', msg: '[DEBUG] validation state updated to repairing', data: { itemId: item.id, validationRunId, attempts, failedCommand: result.failedCommand } })
        // #endregion

        let repaired: { script: string; caption?: string } | null = null
        while (!cancelled && !repaired) {
          // #region debug-point C:repair-request
          reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'C', location: 'ShuVisualPanel.tsx:171', msg: '[DEBUG] geogebra repair request start', data: { itemId: item.id, validationRunId, attempts, failedCommand: result.failedCommand } })
          // #endregion
          try {
            const repairResponse = await fetch('/api/shu/geogebra/repair', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                question,
                outline,
                title: item.title,
                script: workingScript,
                intent: item.intent,
                runtimeErrors: result.runtimeErrors,
                failure: {
                  line: result.runtimeErrors[0]?.line,
                  failedCommand: result.failedCommand,
                  message: result.message,
                  attempt: attempts,
                },
              }),
            })
            const repairResponseText = await repairResponse.clone().text()

            // #region debug-point E:repair-response-meta
            reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'E', location: 'ShuVisualPanel.tsx:187', msg: '[DEBUG] geogebra repair response meta', data: { itemId: item.id, validationRunId, ok: repairResponse.ok, status: repairResponse.status, cancelled, responsePreview: repairResponseText.slice(0, 320), originalScriptSummary: summarizeScript(workingScript) } })
            // #endregion

            if (!repairResponse.ok) {
              throw new Error(`GeoGebra 自动修复请求失败（HTTP ${repairResponse.status}）`)
            }

            const nextPayload = (await repairResponse.json()) as { script?: string; caption?: string }
            if (!nextPayload.script?.trim()) {
              throw new Error('GeoGebra 自动修复返回空脚本。')
            }

            repaired = {
              script: sanitizeGeoGebraScript(nextPayload.script),
              caption: nextPayload.caption,
            }

            // #region debug-point D:repair-response
            reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'D', location: 'ShuVisualPanel.tsx:208', msg: '[DEBUG] geogebra repair response received', data: { itemId: item.id, validationRunId, attempts, repairedScriptLength: repaired.script.length, repairedScriptSummary: summarizeScript(repaired.script) } })
            // #endregion
          } catch (error) {
            const message = error instanceof Error ? error.message : 'GeoGebra 自动修复请求失败。'
            // #region debug-point E:repair-retry
            reportDebugEvent({
              runId: 'pre-fix',
              hypothesisId: 'E',
              location: 'ShuVisualPanel.tsx:repair-loop',
              msg: '[DEBUG] repair request failed and will retry',
              data: {
                itemId: item.id,
                validationRunId,
                attempts,
                message,
              },
            })
            // #endregion
            onItemUpdateRef.current(item.id, (current) =>
              current.kind === 'geogebra'
                ? {
                    ...current,
                    script: workingScript,
                    caption: workingCaption ?? current.caption,
                    validation: {
                      status: 'repairing',
                      attempts,
                      message: `第 ${attempts} 次修复请求失败，正在基于真实错误继续重试：${message}`,
                      failedCommand: result.failedCommand,
                      errors: result.runtimeErrors,
                    },
                  }
                : current,
            )
            await waitMs(REPAIR_RETRY_DELAY_MS)
          }
        }

        if (cancelled || !repaired) {
          return
        }

        workingScript = repaired.script
        workingCaption = repaired.caption ?? workingCaption
        onItemUpdateRef.current(item.id, (current) =>
          current.kind === 'geogebra'
            ? {
                ...current,
                script: workingScript,
                caption: workingCaption ?? current.caption,
                validation: {
                  status: 'validating',
                  attempts,
                  message: `第 ${attempts} 次修复完成，正在重新做真实校验。`,
                  failedCommand: undefined,
                  errors: [],
                },
              }
            : current,
        )
        // #region debug-point C:status-validating-repaired
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'C', location: 'ShuVisualPanel.tsx:224', msg: '[DEBUG] validation state updated to validating after repair', data: { itemId: item.id, validationRunId, attempts, repairedScriptSummary: summarizeScript(workingScript) } })
        // #endregion
        // #region debug-point D:second-validation-start
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'D', location: 'ShuVisualPanel.tsx:225', msg: '[DEBUG] repaired script written back for second validation', data: { itemId: item.id, validationRunId, attempts, repairedScriptPreview: workingScript.slice(0, 320) } })
        // #endregion
      }
    })().catch((error) => {
      // #region debug-point E:effect-unhandled
      reportDebugEvent({
        runId: 'pre-fix',
        hypothesisId: 'E',
        location: 'ShuVisualPanel.tsx:effect',
        msg: '[DEBUG] geogebra effect async chain threw',
        data: {
          itemId: item.id,
          validationRunId,
          attempts: validationAttempts,
          message: error instanceof Error ? error.message : 'unknown',
        },
      })
      // #endregion
      onItemUpdateRef.current(item.id, (current) =>
        current.kind === 'geogebra'
          ? {
              ...current,
              validation: {
                status: 'failed',
                attempts: current.validation?.attempts ?? validationAttempts,
                message:
                  error instanceof Error
                    ? `GeoGebra 真实校验链异常终止：${error.message}`
                    : 'GeoGebra 真实校验链异常终止。',
                failedCommand: current.validation?.failedCommand,
                errors: current.validation?.errors,
              },
            }
          : current,
      )
    })

    return () => {
      cancelled = true
      // #region debug-point D:effect-cleanup
      reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'D', location: 'ShuVisualPanel.tsx:231', msg: '[DEBUG] geogebra effect cleanup', data: { itemId: item.id, validationRunId, appletId, containerChildCount: document.getElementById(appletId)?.childElementCount ?? 0, containerHtmlLength: document.getElementById(appletId)?.innerHTML.length ?? 0 } })
      // #endregion
      try {
        appletHandleRef.current?.remove?.()
      } catch {}
      appletHandleRef.current = null
      const container = document.getElementById(appletId)
      if (container) {
        container.innerHTML = ''
      }
    }
  }, [
    appletId,
    item.id,
    question,
    outline,
    shouldStartValidation,
  ])

  useEffect(() => {
    // #region debug-point A:render-validation-snapshot
    reportDebugEvent({
      runId: 'pre-fix',
      hypothesisId: 'A',
      location: 'ShuVisualPanel.tsx:render',
      msg: '[DEBUG] geogebra validation snapshot',
      data: {
        itemId: item.id,
        status: item.validation?.status ?? 'pending',
        attempts: item.validation?.attempts ?? 0,
        failedCommand: item.validation?.failedCommand,
        shouldStartValidation,
      },
    })
    // #endregion
  }, [
    item.id,
    item.validation?.status,
    item.validation?.attempts,
    item.validation?.failedCommand,
    shouldStartValidation,
  ])

  useEffect(() => {
    if (typeof window === 'undefined' || !isDebugEnabled()) {
      return
    }

    const snapshot = (reason: string) => {
      const panel = panelRef.current
      const host = hostRef.current
      const panelRect = panel?.getBoundingClientRect()
      const hostRect = host?.getBoundingClientRect()
      // #region debug-point H5:panel-layout
      reportDebugEvent({
        runId: 'pre-fix',
        hypothesisId: 'H5',
        location: 'ShuVisualPanel.tsx:layout',
        msg: '[DEBUG] shu visual panel layout snapshot',
        data: {
          itemId: item.id,
          reason,
          panel: panel
            ? {
                clientHeight: panel.clientHeight,
                scrollHeight: panel.scrollHeight,
                rectHeight: Number((panelRect?.height ?? 0).toFixed(2)),
                overflowY: window.getComputedStyle(panel).overflowY,
              }
            : null,
          host: host
            ? {
                clientHeight: host.clientHeight,
                scrollHeight: host.scrollHeight,
                rectHeight: Number((hostRect?.height ?? 0).toFixed(2)),
                overflowY: window.getComputedStyle(host).overflowY,
              }
            : null,
        },
      })
      // #endregion
    }

    const frameId = window.requestAnimationFrame(() => snapshot('raf-after-render'))
    const timeoutId = window.setTimeout(() => snapshot('timeout-after-render'), 300)
    const resizeObserver = new ResizeObserver(() => snapshot('resize-observer'))
    if (panelRef.current) {
      resizeObserver.observe(panelRef.current)
    }
    if (hostRef.current) {
      resizeObserver.observe(hostRef.current)
    }

    return () => {
      window.cancelAnimationFrame(frameId)
      window.clearTimeout(timeoutId)
      resizeObserver.disconnect()
    }
  }, [item.id, item.script, item.validation?.status])

  const validation = item.validation
  const tone =
    validation?.status === 'failed'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : validation?.status === 'repaired'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-[#d6dde8] bg-white/88 text-slate-600'

  return (
    <section ref={panelRef} className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)]/92 p-5 shadow-[var(--shadow-soft)]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.22em] text-[#1d6a73] uppercase">
            内容 {order}
          </p>
          <h3 className="mt-2 text-lg font-semibold text-slate-950">{item.title}</h3>
          {item.caption ? <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">{item.caption}</p> : null}
        </div>
        <div className={`inline-flex items-center gap-2 rounded-[12px] border px-3 py-1.5 text-xs font-medium ${tone}`}>
          {validation?.status === 'failed' ? <AlertTriangle size={14} /> : null}
          {validation?.status === 'passed' || validation?.status === 'repaired' ? <BadgeCheck size={14} /> : null}
          {validation?.status === 'validating' || validation?.status === 'repairing' ? (
            <LoaderCircle className="animate-spin" size={14} />
          ) : null}
          {!validation?.status || validation.status === 'pending' ? <Orbit size={14} /> : null}
          {shouldStartValidation ? statusLabel(validation?.status) : '等待启动真实校验'}
        </div>
      </div>

      <div
        ref={hostRef}
        id={appletId}
        className={`min-h-[360px] overflow-hidden rounded-[14px] border border-[var(--line-soft)] bg-[linear-gradient(180deg,#f8fbff,#eef3f8)] ${
          shouldStartValidation ? '' : 'flex items-center justify-center'
        }`}
      >
      </div>

      <div className="mt-4 rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/82 px-4 py-3 text-sm leading-7 text-slate-600">
        <p className="font-medium text-slate-900">GeoGebra Skill 状态</p>
        <p className="mt-1">
          {validation?.message ?? '脚本会先真实执行，再根据执行结果决定是否继续让 AI 自动修复。'}
        </p>
        {validation?.failedCommand ? (
          <p className="mt-2 rounded-[10px] bg-white/90 px-3 py-2 font-mono text-xs text-slate-700">
            失败命令：{validation.failedCommand}
          </p>
        ) : null}
      </div>
    </section>
  )
}

async function mountAndValidateGeoGebra(
  appletId: string,
  script: string,
  appletHandleRef?: { current: GeoGebraAppletHandle | null },
): Promise<GeoValidationResult> {
  try {
    await ensureGeoScript()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'GeoGebra 脚本加载失败。'
    return {
      ok: false,
      failedCommand: 'deployggb.js',
      message,
      runtimeErrors: [{ line: 0, command: 'deployggb.js', message }],
    }
  }
  if (!window.GGBApplet) {
    return {
      ok: false,
      failedCommand: 'GGBApplet',
      message: 'GeoGebra 运行时未加载。',
      runtimeErrors: [{ line: 0, command: 'GGBApplet', message: 'GeoGebra 运行时未加载。' }],
    }
  }

  const container = document.getElementById(appletId)
  if (!container) {
    return {
      ok: false,
      failedCommand: 'container',
      message: 'GeoGebra 容器不存在。',
      runtimeErrors: [{ line: 0, command: 'container', message: 'GeoGebra 容器不存在。' }],
    }
  }

  container.innerHTML = ''
  try {
    appletHandleRef?.current?.remove?.()
  } catch {}
  if (appletHandleRef) {
    appletHandleRef.current = null
  }

  const commands = parseGeoGebraCommands(script)
  if (!commands.length) {
    return {
      ok: false,
      failedCommand: 'script',
      message: 'GeoGebra 脚本为空。',
      runtimeErrors: [{ line: 0, command: '[空脚本]', message: 'GeoGebra 脚本为空。' }],
    }
  }

  if (commands.length > MAX_GEO_COMMANDS) {
    return {
      ok: false,
      failedCommand: 'script',
      message: `GeoGebra 命令过多（>${MAX_GEO_COMMANDS} 条），已拒绝本轮验证。`,
      runtimeErrors: [
        {
          line: 0,
          command: '[命令过多]',
          message: `GeoGebra 命令过多（>${MAX_GEO_COMMANDS} 条），已拒绝本轮验证。`,
        },
      ],
    }
  }

  return new Promise<GeoValidationResult>((resolve) => {
    const startedAt = Date.now()
    let settled = false
    let timeoutId = 0
    const settle = (result: GeoValidationResult) => {
      if (settled) {
        return
      }
      settled = true
      window.clearTimeout(timeoutId)
      resolve(result)
    }

    timeoutId = window.setTimeout(() => {
      if (!settled) {
        // #region debug-point B:validate-timeout
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:329', msg: '[DEBUG] geogebra validate timeout watchdog fired', data: { appletId, elapsedMs: Date.now() - startedAt, scriptSummary: summarizeScript(script) } })
        // #endregion
        settle({
          ok: false,
          failedCommand: 'timeout',
          message: 'GeoGebra 验证超时，已终止当前脚本验证。',
          runtimeErrors: [
            {
              line: 0,
              command: '[timeout]',
              message: 'GeoGebra 验证超时，已终止当前脚本验证。',
            },
          ],
        })
      }
    }, GEO_VALIDATION_TIMEOUT_MS)

    const GGBApplet = window.GGBApplet
    if (!GGBApplet) {
      settle({
        ok: false,
        failedCommand: 'GGBApplet',
        message: 'GeoGebra 运行时未加载。',
        runtimeErrors: [{ line: 0, command: 'GGBApplet', message: 'GeoGebra 运行时未加载。' }],
      })
      return
    }

    try {
      const applet = new GGBApplet(
        buildGeoGebraAppletConfig((api: GeoGebraApi) => {
          // #region debug-point B:applet-loaded
          reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:358', msg: '[DEBUG] geogebra applet loaded', data: { appletId, commandCount: commands.length, scriptSummary: summarizeScript(script), containerChildCount: document.getElementById(appletId)?.childElementCount ?? 0 } })
          // #endregion
          void runGeoCommands(api, commands, appletId).then(settle)
        }),
        true,
      )

      if (appletHandleRef) {
        appletHandleRef.current = applet
      }
      applet.inject(appletId)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'GeoGebra Applet 初始化失败。'
      settle({
        ok: false,
        failedCommand: 'GGBApplet',
        message,
        runtimeErrors: [{ line: 0, command: 'GGBApplet', message }],
      })
    }
  })
}

async function runGeoCommands(
  api: GeoGebraApi,
  commands: Array<{ line: number; command: string }>,
  appletId: string,
): Promise<GeoValidationResult> {
  const runtimeErrors: GeoGebraRuntimeError[] = []
  const blockedLabels = new Set<string>()
  const skippedCommands: Array<{ line: number; command: string; label: string }> = []
  const definitionLineByLabel = new Map<string, number>()

  commands.forEach((item) => {
    const label = extractAssignedLabel(item.command)
    if (label) {
      definitionLineByLabel.set(label, item.line)
    }
  })

  for (const item of commands) {
    await nextFrame()
    const command = item.command
    const referencedLabel = extractPrimaryReferencedLabel(command)
    if (referencedLabel && blockedLabels.has(referencedLabel)) {
      skippedCommands.push({
        line: item.line,
        command,
        label: referencedLabel,
      })
      continue
    }

    try {
      // #region debug-point B:command-start
      reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:382', msg: '[DEBUG] geogebra command start', data: { appletId, command, line: item.line } })
      // #endregion
      const success = api.evalCommand(command)
      // #region debug-point B:command-returned
      reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:386', msg: '[DEBUG] geogebra command returned', data: { appletId, command, line: item.line, success } })
      // #endregion
      if (!success) {
        if (isIgnorablePresentationFailure(api, command)) {
          continue
        }

        const blockingLabel = extractRelevantLabel(command)
        if (blockingLabel) {
          blockedLabels.add(blockingLabel)
        }

        // #region debug-point B:command-failed
        reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:390', msg: '[DEBUG] geogebra command returned false', data: { appletId, command, line: item.line } })
        // #endregion
        runtimeErrors.push({
          line: item.line,
          command,
          message: buildFailureMessage(command, definitionLineByLabel, 'GeoGebra 返回 false，命令未成功执行'),
        })
      }
    } catch (error) {
      if (isIgnorablePresentationFailure(api, command)) {
        continue
      }

      const blockingLabel = extractRelevantLabel(command)
      if (blockingLabel) {
        blockedLabels.add(blockingLabel)
      }

      // #region debug-point B:command-exception
      reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:400', msg: '[DEBUG] geogebra command threw exception', data: { appletId, command, line: item.line, message: error instanceof Error ? error.message : 'unknown' } })
      // #endregion
      runtimeErrors.push({
        line: item.line,
        command,
        message: buildFailureMessage(
          command,
          definitionLineByLabel,
          error instanceof Error ? error.message : 'GeoGebra 执行异常。',
        ),
      })
    }
  }

  if (skippedCommands.length > 0) {
    runtimeErrors.push({
      line: 0,
      command: '[已跳过依赖命令]',
      message: `检测到 ${skippedCommands.length} 条依赖命令被跳过，首条为第 ${skippedCommands[0].line} 行 ${skippedCommands[0].command}`,
    })
  }

  if (runtimeErrors.length > 0) {
    // #region debug-point B:command-run-failed
    reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:430', msg: '[DEBUG] geogebra command batch failed', data: { appletId, runtimeErrors: runtimeErrors.slice(0, 8), skippedCommands: skippedCommands.slice(0, 5) } })
    // #endregion
    return {
      ok: false,
      failedCommand: runtimeErrors[0]?.command ?? 'script',
      message: runtimeErrors[0]?.message ?? 'GeoGebra 真实运行失败。',
      runtimeErrors,
    }
  }

  // #region debug-point B:command-run-passed
  reportDebugEvent({ runId: 'pre-fix', hypothesisId: 'B', location: 'ShuVisualPanel.tsx:439', msg: '[DEBUG] geogebra command batch passed', data: { appletId, commandCount: commands.length } })
  // #endregion
  return { ok: true }
}

function isIgnorablePresentationFailure(api: GeoGebraApi, command: string): boolean {
  return (
    isGeoGebraPresentationCommand(command) &&
    (isGlobalPresentationCommand(command) || allReferencedLabelsExist(api, command))
  )
}

function allReferencedLabelsExist(api: GeoGebraApi, command: string): boolean {
  if (typeof api.exists !== 'function') {
    return false
  }

  const referencedLabels = extractReferencedLabels(command)
  if (!referencedLabels.length) {
    return false
  }

  return referencedLabels.every((label) => api.exists?.(label))
}

function buildFailureMessage(
  command: string,
  definitionLineByLabel: Map<string, number>,
  fallbackMessage: string,
): string {
  const label = extractRelevantLabel(command)
  const definitionLine = label ? definitionLineByLabel.get(label) : undefined
  if (label && definitionLine) {
    return `${fallbackMessage}，疑似前置对象 ${label} 未成功创建（请检查第 ${definitionLine} 行）`
  }

  return fallbackMessage
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(), 0)
  })
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function buildGeoGebraAppletConfig(appletOnLoad: (api: GeoGebraApi) => void) {
  return {
    appName: 'classic',
    width: 560,
    height: 360,
    showToolBar: false,
    showAlgebraInput: false,
    showMenuBar: false,
    enableLabelDrags: true,
    enableShiftDragZoom: true,
    enableRightClick: false,
    showResetIcon: true,
    language: 'zh',
    useBrowserForJS: true,
    axis: false,
    grid: true,
    appletOnLoad,
  }
}

function waitForGeoGebraRuntime(timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.GGBApplet) {
      resolve()
      return
    }

    const intervalId = window.setInterval(() => {
      if (!window.GGBApplet) {
        return
      }
      window.clearInterval(intervalId)
      window.clearTimeout(timeoutId)
      resolve()
    }, 100)

    const timeoutId = window.setTimeout(() => {
      window.clearInterval(intervalId)
      reject(new Error('GGBApplet 对象未就绪。'))
    }, timeoutMs)
  })
}

function ensureGeoScript(): Promise<void> {
  if (window.GGBApplet) {
    return Promise.resolve()
  }

  if (geoScriptLoadPromise) {
    return geoScriptLoadPromise
  }

  const promise = new Promise<void>((resolve, reject) => {
    let settled = false
    let timeoutId = 0

    const finish = (callback: () => void) => {
      if (settled) {
        return
      }
      settled = true
      window.clearTimeout(timeoutId)
      callback()
    }

    const handleLoaded = () => {
      void waitForGeoGebraRuntime(GEO_RUNTIME_READY_TIMEOUT_MS)
        .then(() => finish(() => resolve()))
        .catch((error) => {
          finish(() => reject(error))
        })
    }

    const handleError = () => {
      finish(() => reject(new Error('GeoGebra 脚本加载失败。')))
    }

    timeoutId = window.setTimeout(() => {
      handleError()
    }, GEO_SCRIPT_LOAD_TIMEOUT_MS)

    const existing = document.getElementById(GEO_SCRIPT_ID) as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', handleLoaded, { once: true })
      existing.addEventListener('error', handleError, { once: true })
      if (existing.dataset.loaded === 'true') {
        handleLoaded()
      }
      return
    }

    const script = document.createElement('script')
    script.id = GEO_SCRIPT_ID
    script.src = GEO_SCRIPT_SRC
    script.async = true
    script.onload = () => {
      script.dataset.loaded = 'true'
      handleLoaded()
    }
    script.onerror = handleError
    document.head.appendChild(script)
  }).finally(() => {
    if (!window.GGBApplet) {
      geoScriptLoadPromise = null
    }
  })

  geoScriptLoadPromise = promise
  return promise
}

function statusLabel(status?: GeoGebraValidationStatus) {
  switch (status) {
    case 'validating':
      return '脚本验证中'
    case 'repairing':
      return '自动修复中'
    case 'passed':
      return '脚本已验证'
    case 'repaired':
      return '脚本已修复'
    case 'failed':
      return '脚本修复失败'
    default:
      return '等待校验'
  }
}
