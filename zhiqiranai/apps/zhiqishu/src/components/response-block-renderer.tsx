import type { ResponseBlockRecord } from '#/lib/sessions'
import { GeoGebraEmbed } from '#/components/geogebra-embed'
import { VisualResponseFigure } from '#/components/visual-response-figure'

const blockLabels: Record<ResponseBlockRecord['blockType'], string> = {
  problem_understanding: '题目理解',
  strategy_analysis: '讲解策略',
  step_explanation: '步骤拆解',
  verification: '结果验证',
  summary: '方法总结',
  geogebra: 'GeoGebra',
  chart: '图像辅助',
  illustration: '示意图说明',
  animation_entry: '动画入口',
}

export function ResponseBlockRenderer({
  block,
  activeAnchor,
  onFocusAnchor,
}: {
  block: ResponseBlockRecord
  activeAnchor?: string | null
  onFocusAnchor?: (anchorKey: string) => void
}) {
  const anchorKey =
    typeof block.renderHints.anchorKey === 'string'
      ? block.renderHints.anchorKey
      : null
  const isActive = anchorKey ? activeAnchor === anchorKey : false
  const linkedVisuals =
    block.renderHints.linkedVisuals &&
    Array.isArray(block.renderHints.linkedVisuals)
      ? (block.renderHints.linkedVisuals as Array<{
          stepIndex: number
          anchorKey: string
          label: string
        }>)
      : []

  return (
    <article
      data-visual-anchor={anchorKey ?? undefined}
      className={`rounded-2xl border px-4 py-4 transition ${
        isActive
          ? 'border-cyan-300/50 bg-cyan-300/10 shadow-[0_0_0_1px_rgba(103,232,249,0.18)]'
          : 'border-white/10 bg-white/5'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs uppercase tracking-[0.2em] text-cyan-200">
          {blockLabels[block.blockType]}
        </span>
        <span className="text-xs text-slate-500">#{block.blockOrder}</span>
      </div>

      <h4 className="mt-3 text-base font-medium text-white">{block.title}</h4>

      {typeof block.content.text === 'string' ? (
        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-200">
          {block.content.text}
        </p>
      ) : null}

      {Array.isArray(block.content.steps) && block.content.steps.length > 0 ? (
        <ol className="mt-3 space-y-2 text-sm leading-7 text-slate-200">
          {block.content.steps.map((step, index) => (
            <li key={`${block.id}-${index}`}>
              <span className="mr-2 text-cyan-200">{index + 1}.</span>
              {step}
              {linkedVisuals
                .filter((item) => item.stepIndex === index + 1)
                .map((item) => (
                  <button
                    key={`${block.id}-${item.anchorKey}`}
                    type="button"
                    onClick={() => onFocusAnchor?.(item.anchorKey)}
                    className="ml-3 rounded-full border border-cyan-300/30 px-3 py-1 text-xs text-cyan-100 transition hover:border-cyan-200 hover:bg-cyan-300/10"
                  >
                    {item.label}
                  </button>
                ))}
            </li>
          ))}
        </ol>
      ) : null}

      {Array.isArray(block.content.bullets) &&
      block.content.bullets.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm leading-7 text-slate-200">
          {block.content.bullets.map((item, index) => (
            <li key={`${block.id}-bullet-${index}`}>- {item}</li>
          ))}
        </ul>
      ) : null}

      {typeof block.content.caption === 'string' ? (
        <div className="mt-3 rounded-2xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-sm leading-6 text-cyan-50">
          {block.content.caption}
        </div>
      ) : null}

      {typeof block.content.prompt === 'string' ? (
        <p className="mt-3 text-xs leading-6 text-slate-400">
          Prompt: {block.content.prompt}
        </p>
      ) : null}

      {typeof block.content.instruction === 'string' ? (
        <p className="mt-3 text-xs leading-6 text-slate-400">
          指令：{block.content.instruction}
        </p>
      ) : null}

      {Array.isArray(block.content.mistakes) &&
      block.content.mistakes.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm leading-6 text-amber-50">
          <p className="font-medium">易错点提示</p>
          <ul className="mt-2 space-y-1">
            {block.content.mistakes.map((item, index) => (
              <li key={`${block.id}-mistake-${index}`}>- {item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {block.blockType === 'geogebra' ? <GeoGebraEmbed block={block} /> : null}
      {block.blockType === 'chart' || block.blockType === 'illustration' ? (
        <VisualResponseFigure block={block} />
      ) : null}
    </article>
  )
}
