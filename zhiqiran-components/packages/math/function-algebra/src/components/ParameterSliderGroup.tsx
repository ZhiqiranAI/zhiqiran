import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { ParameterSliderGroupRenderProps } from "@zhiqiran/protocol";

export interface ParameterSliderGroupProps extends ParameterSliderGroupRenderProps {
  title?: string;
  style?: CSSProperties;
  values?: Record<string, number>;
  onSliderChange?: (sliderId: string, value: number) => void;
  onValuesChange?: (nextValues: Record<string, number>) => void;
}

function formatSliderValue(value: number, formatValue: string): string {
  if (formatValue === "percent") {
    return `${Math.round(value * 100)}%`;
  }

  const decimalMatch = formatValue.match(/0\.([0]+)/);
  if (decimalMatch) {
    return value.toFixed(decimalMatch[1]!.length);
  }

  return value.toString();
}

export function ParameterSliderGroup({
  sliders,
  min,
  max,
  step,
  defaultValue,
  showValue,
  formatValue,
  layout,
  bindTargets,
  title = "parameter_slider_group",
  style,
  values,
  onSliderChange,
  onValuesChange,
}: ParameterSliderGroupProps) {
  const [internalValues, setInternalValues] = useState<Record<string, number>>({});

  useEffect(() => {
    if (values) {
      return;
    }

    setInternalValues(
      Object.fromEntries(sliders.map((slider) => [slider.id, slider.value ?? defaultValue])),
    );
  }, [defaultValue, sliders, values]);

  const bindTargetsText = useMemo(() => bindTargets.join(" | "), [bindTargets]);
  const currentValues = values ?? internalValues;
  const activeCount = sliders.filter((slider) => !slider.locked).length;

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
          alignItems: "flex-start",
          marginBottom: 18,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            {title}
          </div>
          <div style={{ marginTop: 8, fontSize: 14, color: "#4d607d" }}>
            min: {min} | max: {max} | step: {step}
          </div>
        </div>
        <div style={{ maxWidth: 240, fontSize: 13, color: "#62748c", textAlign: "right" }}>
          绑定目标：{bindTargetsText || "当前没有绑定目标。"}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            layout === "horizontal" ? "repeat(auto-fit, minmax(220px, 1fr))" : "1fr",
          gap: 14,
        }}
      >
        {sliders.map((slider) => {
          const currentValue = currentValues[slider.id] ?? slider.value ?? defaultValue;
          return (
            <label
              key={slider.id}
              style={{
                display: "grid",
                gap: 10,
                padding: 16,
                borderRadius: 18,
                background: slider.locked ? "#f3f5f8" : "#f7f9fc",
                border: slider.locked
                  ? "1px solid rgba(102, 118, 138, 0.18)"
                  : "1px solid rgba(47, 128, 237, 0.12)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{slider.label}</span>
                {showValue && (
                  <span style={{ fontSize: 13, color: "#4d607d" }}>
                    {formatSliderValue(currentValue, formatValue)}
                  </span>
                )}
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={currentValue}
                disabled={slider.locked}
                onChange={(event) => {
                  const nextValue = Number(event.target.value);
                  const nextValues = { ...currentValues, [slider.id]: nextValue };
                  if (!values) {
                    setInternalValues(nextValues);
                  }
                  onSliderChange?.(slider.id, nextValue);
                  onValuesChange?.(nextValues);
                }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, color: "#62748c" }}>
                <span>{slider.hint ?? "可用于调节教学参数。"}</span>
                <span>{slider.locked ? "已锁定" : "可调节"}</span>
              </div>
            </label>
          );
        })}
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          marginTop: 16,
          padding: 14,
          borderRadius: 16,
          background: "#f7f9fc",
          fontSize: 13,
          color: "#62748c",
        }}
      >
        <span>当前滑块数量：{sliders.length}</span>
        <span>可调节：{activeCount}</span>
      </div>
    </div>
  );
}
