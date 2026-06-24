import { useMemo } from "react";
import type { CSSProperties } from "react";
import type { SequenceVisualizerRenderProps } from "@zhiqiran/protocol";

export interface SequenceVisualizerProps extends SequenceVisualizerRenderProps {
  title?: string;
  style?: CSSProperties;
}

function getLimitHint(values: number[]): string {
  if (values.length < 3) {
    return "数据项较少，适合继续观察后续趋势。";
  }

  const tail = values.slice(-3);
  const max = Math.max(...tail);
  const min = Math.min(...tail);
  if (Math.abs(max - min) < 0.5) {
    return "末尾几项变化较小，可进一步讨论是否存在收敛趋势。";
  }

  return "末尾几项仍在明显变化，更适合讨论增长或发散趋势。";
}

export function SequenceVisualizer({
  sequenceType,
  formula,
  initialTerms,
  showBars,
  showPoints,
  showPartialSum,
  showLimitHint,
  maxTerms,
  title = "sequence_visualizer",
  style,
}: SequenceVisualizerProps) {
  const terms = useMemo(() => initialTerms.slice(0, maxTerms), [initialTerms, maxTerms]);
  const partialSum = useMemo(() => terms.reduce((sum, value) => sum + value, 0), [terms]);
  const maxValue = useMemo(() => Math.max(...terms, 0), [terms]);
  const minValue = useMemo(() => Math.min(...terms, 0), [terms]);
  const chartTop = 40;
  const chartBottom = 220;
  const chartHeight = chartBottom - chartTop;
  const zeroY =
    maxValue === minValue
      ? chartBottom
      : chartTop + (maxValue / (maxValue - minValue)) * chartHeight;

  const getBarY = (value: number) =>
    value >= 0 ? zeroY - (value / Math.max(maxValue, 1)) * (zeroY - chartTop) : zeroY;
  const getBarHeight = (value: number) =>
    value >= 0
      ? Math.abs(zeroY - getBarY(value))
      : Math.abs((value / Math.min(minValue, -1)) * (chartBottom - zeroY));
  const getPointY = (value: number) => {
    if (maxValue === minValue) {
      return zeroY;
    }

    return chartTop + ((maxValue - value) / (maxValue - minValue)) * chartHeight;
  };

  return (
    <div
      style={{
        borderRadius: 24,
        border: "1px solid rgba(18, 32, 56, 0.12)",
        background: "#ffffff",
        padding: 20,
        boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
        color: "#203047",
        ...style,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 16,
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            {title}
          </div>
          <div style={{ marginTop: 8, fontSize: 14, color: "#4d607d" }}>
            sequenceType: {sequenceType}
          </div>
          <div style={{ marginTop: 4, fontSize: 14, color: "#62748c" }}>formula: {formula}</div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Badge text={showBars ? "showBars" : "隐藏柱形"} active={showBars} />
          <Badge text={showPoints ? "showPoints" : "隐藏点"} active={showPoints} />
          <Badge text={showPartialSum ? "showPartialSum" : "隐藏前 n 项和"} active={showPartialSum} />
        </div>
      </div>

      <svg
        viewBox="0 0 620 280"
        style={{
          width: "100%",
          display: "block",
          borderRadius: 18,
          background: "#f7f9fc",
          border: "1px solid rgba(18, 32, 56, 0.08)",
        }}
      >
        <line x1={50} y1={chartBottom} x2={580} y2={chartBottom} stroke="#3d4c63" strokeWidth={2.5} />
        <line x1={50} y1={chartTop} x2={50} y2={chartBottom} stroke="#3d4c63" strokeWidth={2.5} />
        <line x1={50} y1={zeroY} x2={580} y2={zeroY} stroke="rgba(47, 128, 237, 0.32)" strokeDasharray="6 6" />
        {terms.map((value, index) => {
          const x = 82 + index * 72;
          const barHeight = Math.max(4, getBarHeight(value));
          const y = getBarY(value);
          const pointY = getPointY(value);

          return (
            <g key={`${index}-${value}`}>
              {showBars && (
                <rect
                  x={x - 18}
                  y={value >= 0 ? y : zeroY}
                  width={36}
                  height={barHeight}
                  rx={12}
                  fill={value >= 0 ? "#91c8ff" : "#f6b4b4"}
                />
              )}
              {showPoints && <circle cx={x} cy={pointY} r={6} fill="#2f80ed" />}
              <text x={x} y={242} textAnchor="middle" fill="#62748c" fontSize={13}>
                a{index + 1}
              </text>
              <text
                x={x}
                y={value >= 0 ? Math.max(32, pointY - 10) : Math.min(260, pointY + 20)}
                textAnchor="middle"
                fill="#203047"
                fontSize={13}
              >
                {value}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 12,
          marginTop: 16,
        }}
      >
        <div style={{ padding: 14, borderRadius: 16, background: "#f7f9fc" }}>
          <div style={{ fontSize: 13, color: "#62748c", marginBottom: 6 }}>展示项数</div>
          <div style={{ fontSize: 14, color: "#203047" }}>
            {terms.length} / {maxTerms}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 16, background: "#f7f9fc" }}>
          <div style={{ fontSize: 13, color: "#62748c", marginBottom: 6 }}>前 n 项和</div>
          <div style={{ fontSize: 14, color: "#203047" }}>
            {showPartialSum ? partialSum : "当前未开启前 n 项和显示。"}
          </div>
        </div>
      </div>

      {showLimitHint && (
        <div style={{ marginTop: 14, fontSize: 13, color: "#62748c" }}>{getLimitHint(terms)}</div>
      )}
    </div>
  );
}

function Badge({ text, active }: { text: string; active: boolean }) {
  return (
    <span
      style={{
        padding: "8px 10px",
        borderRadius: 999,
        background: active ? "rgba(47, 128, 237, 0.12)" : "#f3f5f8",
        color: active ? "#1d5fb8" : "#6d7d92",
        fontSize: 13,
      }}
    >
      {text}
    </span>
  );
}
