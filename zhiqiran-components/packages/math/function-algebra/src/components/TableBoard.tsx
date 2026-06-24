import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type {
  TableBoardRow,
  TableColumnDefinition,
  TableHighlightCell,
} from "@zhiqiran/shared-types";
import { calculusCardStyle } from "./calculus-helpers";

export interface TableBoardProps {
  title?: string;
  columns: TableColumnDefinition[];
  rows: TableBoardRow[];
  editable: boolean;
  showRowNumbers: boolean;
  allowAddRow: boolean;
  allowDeleteRow: boolean;
  highlightedCell?: TableHighlightCell | null;
  style?: CSSProperties;
}

function createEmptyRow(columns: TableColumnDefinition[]): TableBoardRow {
  return columns.reduce<TableBoardRow>((row, column) => {
    row[column.id] = column.type === "number" ? 0 : "";
    return row;
  }, {});
}

export function TableBoard({
  title = "table_board",
  columns,
  rows,
  editable,
  showRowNumbers,
  allowAddRow,
  allowDeleteRow,
  highlightedCell = null,
  style,
}: TableBoardProps) {
  const [localRows, setLocalRows] = useState(rows);

  useEffect(() => setLocalRows(rows), [rows]);

  const numericColumnIds = useMemo(
    () => columns.filter((column) => column.type === "number").map((column) => column.id),
    [columns],
  );

  return (
    <div style={{ ...calculusCardStyle, ...style }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
            {title}
          </div>
          <h3 style={{ margin: "8px 0 0", fontSize: 28, color: "#0f172a" }}>数据表编辑面板</h3>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7, color: "#475569" }}>
            支持单元格编辑、增删行、高亮定位，并适合作为值表、统计表和函数表的演示载体。
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {allowAddRow ? (
            <button type="button" onClick={() => setLocalRows((current) => [...current, createEmptyRow(columns)])}>
              新增行
            </button>
          ) : null}
          <button type="button" onClick={() => setLocalRows(rows)}>
            重置表格
          </button>
        </div>
      </div>

      <div style={{ marginTop: 18, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0 }}>
          <thead>
            <tr>
              {showRowNumbers ? (
                <th style={{ padding: 12, textAlign: "left", background: "#e2e8f0", color: "#334155" }}>#</th>
              ) : null}
              {columns.map((column) => (
                <th
                  key={column.id}
                  style={{ padding: 12, textAlign: "left", background: "#e2e8f0", color: "#334155" }}
                >
                  {column.label}
                </th>
              ))}
              {allowDeleteRow ? (
                <th style={{ padding: 12, textAlign: "left", background: "#e2e8f0", color: "#334155" }}>操作</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {localRows.map((row, rowIndex) => (
              <tr key={`row-${rowIndex}`}>
                {showRowNumbers ? (
                  <td style={{ padding: 12, borderBottom: "1px solid #e2e8f0", color: "#64748b" }}>{rowIndex + 1}</td>
                ) : null}
                {columns.map((column) => {
                  const isHighlighted =
                    highlightedCell?.rowIndex === rowIndex && highlightedCell.columnId === column.id;
                  return (
                    <td
                      key={`${rowIndex}-${column.id}`}
                      style={{
                        padding: 8,
                        borderBottom: "1px solid #e2e8f0",
                        background: isHighlighted ? "rgba(251, 191, 36, 0.18)" : "#ffffff",
                      }}
                    >
                      {editable && !column.readonly ? (
                        <input
                          type={column.type === "number" ? "number" : "text"}
                          value={String(row[column.id] ?? "")}
                          onChange={(event) =>
                            setLocalRows((current) =>
                              current.map((item, index) =>
                                index === rowIndex
                                  ? {
                                      ...item,
                                      [column.id]:
                                        column.type === "number"
                                          ? Number(event.target.value)
                                          : event.target.value,
                                    }
                                  : item,
                              ),
                            )
                          }
                          style={{ width: "100%" }}
                        />
                      ) : (
                        <span>{String(row[column.id] ?? "")}</span>
                      )}
                    </td>
                  );
                })}
                {allowDeleteRow ? (
                  <td style={{ padding: 8, borderBottom: "1px solid #e2e8f0" }}>
                    <button type="button" onClick={() => setLocalRows((current) => current.filter((_, index) => index !== rowIndex))}>
                      删除
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
          marginTop: 18,
        }}
      >
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.86)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>列数 / 行数</div>
          <div style={{ marginTop: 6, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>
            {columns.length} / {localRows.length}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.86)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>数值列</div>
          <div style={{ marginTop: 6, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>
            {numericColumnIds.join(", ") || "无"}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.86)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>编辑状态</div>
          <div style={{ marginTop: 6, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>
            {editable ? "可编辑" : "只读"}
          </div>
        </div>
      </div>
    </div>
  );
}
