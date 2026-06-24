import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import type { AlgebraTilesBoardRenderProps } from "@zhiqiran/protocol";
import type { AlgebraTileTerm } from "@zhiqiran/shared-types";

export interface AlgebraTilesBoardProps extends AlgebraTilesBoardRenderProps {
  title?: string;
  style?: CSSProperties;
  onTermsChange?: (nextTerms: AlgebraTileTerm[]) => void;
}

const paletteMap: Record<string, string[]> = {
  classic: ["#78a6ff", "#9bdfc4", "#ffd78a", "#f6a6a6"],
  pastel: ["#91c8ff", "#b7e7cf", "#ffe1a6", "#f7b2c7"],
  contrast: ["#2f80ed", "#27ae60", "#f2994a", "#eb5757"],
};

export function AlgebraTilesBoard({
  terms,
  tileTheme,
  showLabels,
  allowDrag,
  snapToGrid,
  showAreaValues,
  title = "algebra_tiles_board",
  style,
  onTermsChange,
}: AlgebraTilesBoardProps) {
  const [tileState, setTileState] = useState<AlgebraTileTerm[]>(terms);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const palette = paletteMap[tileTheme] ?? paletteMap.classic ?? [];
  const unit = 36;

  useEffect(() => {
    setTileState(terms);
  }, [terms]);

  const groupedCount = useMemo(
    () => tileState.filter((item) => item.groupId).length,
    [tileState],
  );

  const updateTilePosition = (
    tileId: string,
    nextX: number,
    nextY: number,
    finalize: boolean,
  ) => {
    setTileState((current) => {
      const nextTerms = current.map((tile) => {
        if (tile.id !== tileId) {
          return tile;
        }

        const x = finalize && snapToGrid ? Math.round(nextX) : nextX;
        const y = finalize && snapToGrid ? Math.round(nextY) : nextY;
        return { ...tile, x: Math.max(0, x), y: Math.max(0, y) };
      });
      onTermsChange?.(nextTerms);
      return nextTerms;
    });
  };

  const handlePointerDown = (
    tile: AlgebraTileTerm,
    event: ReactPointerEvent<SVGRectElement>,
  ) => {
    if (!allowDrag) {
      return;
    }

    event.preventDefault();
    const startClientX = event.clientX;
    const startClientY = event.clientY;
    setDraggingId(tile.id);

    const handleMove = (moveEvent: PointerEvent) => {
      const deltaX = (moveEvent.clientX - startClientX) / unit;
      const deltaY = (moveEvent.clientY - startClientY) / unit;
      updateTilePosition(tile.id, tile.x + deltaX, tile.y + deltaY, false);
    };

    const handleUp = (upEvent: PointerEvent) => {
      const deltaX = (upEvent.clientX - startClientX) / unit;
      const deltaY = (upEvent.clientY - startClientY) / unit;
      updateTilePosition(tile.id, tile.x + deltaX, tile.y + deltaY, true);
      setDraggingId(null);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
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
          <div style={{ marginTop: 8, fontSize: 14, color: "#4d607d" }}>tileTheme: {tileTheme}</div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Badge text={allowDrag ? "allowDrag" : "固定布局"} active={allowDrag} />
          <Badge text={snapToGrid ? "snapToGrid" : "自由摆放"} active={snapToGrid} />
          <Badge text={showAreaValues ? "showAreaValues" : "隐藏面积"} active={showAreaValues} />
        </div>
      </div>

      <svg
        viewBox="0 0 460 260"
        style={{
          width: "100%",
          display: "block",
          borderRadius: 18,
          background: "#f7f9fc",
          border: "1px solid rgba(18, 32, 56, 0.08)",
          cursor: allowDrag ? "grab" : "default",
        }}
      >
        {snapToGrid &&
          Array.from({ length: 13 }).map((_, index) => (
            <g key={`grid-${index}`}>
              <line
                x1={20 + unit * index}
                y1={16}
                x2={20 + unit * index}
                y2={244}
                stroke="rgba(32, 48, 71, 0.08)"
              />
              <line
                x1={20}
                y1={16 + unit * index}
                x2={440}
                y2={16 + unit * index}
                stroke="rgba(32, 48, 71, 0.08)"
              />
            </g>
          ))}
        {tileState.map((term, index) => {
          const fill = term.color ?? palette[index % palette.length];
          const x = 20 + term.x * unit;
          const y = 20 + term.y * unit;
          const width = term.widthUnits * unit;
          const height = term.heightUnits * unit;
          const area = term.widthUnits * term.heightUnits;

          return (
            <g key={term.id}>
              <rect
                x={x}
                y={y}
                width={width}
                height={height}
                rx={16}
                fill={fill}
                fillOpacity={draggingId === term.id ? 0.62 : 0.88}
                stroke={term.groupId ? "#203047" : "rgba(18, 32, 56, 0.12)"}
                strokeDasharray={term.groupId ? "8 5" : undefined}
                onPointerDown={(event) => handlePointerDown(term, event)}
                style={{ touchAction: "none" }}
              />
              {showLabels && (
                <text x={x + 14} y={y + 24} fill="#203047" fontSize={15} fontWeight={700}>
                  {term.label}
                </text>
              )}
              {showAreaValues && (
                <text x={x + 14} y={y + height - 14} fill="#203047" fontSize={13}>
                  area = {area}
                </text>
              )}
            </g>
          );
        })}
      </svg>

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
        <span>总图块：{tileState.length}</span>
        <span>已分组：{groupedCount}</span>
      </div>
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
