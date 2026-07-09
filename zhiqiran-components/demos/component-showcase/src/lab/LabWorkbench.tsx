import { useMemo, useState } from "react";

import { CodeCopyBlock, Panel } from "../components/showcase-shell";
import {
  LAB_COMPONENT_MAP,
  LAB_COMPONENTS,
  LAB_GROUP_ORDER,
  LAB_PACKAGE_COUNT,
  LAB_PLAN_COMPONENT_TOTAL,
  createInitialLabState,
} from "./registry";
import type {
  LabActionMode,
  LabCommandEnvelope,
  LabComponentState,
  LabDemoConfig,
  LabEditorMode,
  LabFieldDefinition,
  LabLogEntry,
} from "./types";

const packageNameLabels: Record<string, string> = {
  "@zhiqiran/teaching-assist": "教学辅助组件包",
  "@zhiqiran/formula-input-question": "公式输入题组件包",
  "@zhiqiran/graph-plotting-question": "图形作答题组件包",
  "@zhiqiran/numeric-input-question": "数字填空题组件包",
  "@zhiqiran/single-choice-question": "单选题组件包",
  "@zhiqiran/multiple-choice-question": "多选题组件包",
  "@zhiqiran/drag-order-question": "拖拽排序题组件包",
  "@zhiqiran/equation-building-question": "等式构造题组件包",
  "@zhiqiran/fraction-building-question": "分数构造题组件包",
  "@zhiqiran/number-line-question": "数轴作答题组件包",
  "@zhiqiran/free-response-question": "开放作答题组件包",
  "@zhiqiran/stepwise-solution-question": "分步作答题组件包",
  "@zhiqiran/geometry-construction-question": "几何构造题组件包",
  "@zhiqiran/function-algebra": "函数与代数组件包",
  "@zhiqiran/geometry-lab": "几何实验组件包",
};

function packageNameLabel(packageName: string): string {
  return packageNameLabels[packageName] ?? packageName.replace("@zhiqiran/", "");
}

export function LabWorkbench() {
  const fallbackId = LAB_COMPONENTS[0]?.id ?? "";
  const [selectedId, setSelectedId] = useState(LAB_COMPONENTS[0]?.id ?? "");
  const [editorMode, setEditorMode] = useState<LabEditorMode>("json");
  const [actionMode, setActionMode] = useState<LabActionMode>("config");
  const [groupFilter, setGroupFilter] = useState<"全部" | (typeof LAB_GROUP_ORDER)[number]>("全部");
  const [keyword, setKeyword] = useState("");
  const [componentStates, setComponentStates] = useState(createInitialLabState);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [inspectorMode, setInspectorMode] = useState<"overview" | "descriptor" | "activity">("overview");
  const [recentIds, setRecentIds] = useState<string[]>(LAB_COMPONENTS[0] ? [LAB_COMPONENTS[0].id] : []);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(LAB_GROUP_ORDER.map((group, index) => [group, index === 0])),
  );

  const activeSelectedId = selectedId || fallbackId;
  const selectedDefinition = LAB_COMPONENT_MAP[activeSelectedId];
  const selectedState = componentStates[activeSelectedId];

  if (!selectedDefinition || !selectedState) {
    return (
      <div className="page-stack lab-page-stack">
        <section className="lab-hero lab-hero--wide">
          <div>
            <div className="showcase-kicker">数学组件工作台</div>
            <h2>数学组件工作台</h2>
            <p>当前没有可展示的组件，请先确认注册表是否已正确挂载组件。</p>
          </div>
        </section>
      </div>
    );
  }

  const currentDefinition = selectedDefinition;
  const currentState = selectedState;
  const descriptor = useMemo(
    () => selectedDefinition.createDescriptor(selectedState.config),
    [selectedDefinition, selectedState.config],
  );
  const summaryItems = useMemo(
    () => selectedDefinition.createSummary(selectedState.config),
    [selectedDefinition, selectedState.config],
  );
  const catalogGroups = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();
    return LAB_GROUP_ORDER.map((group) => {
      const items = LAB_COMPONENTS.filter((component) => {
        if (groupFilter !== "全部" && component.group !== groupFilter) {
          return false;
        }
        if (component.group !== group) {
          return false;
        }
        if (!normalizedKeyword) {
          return true;
        }

        const haystack = [
          component.title,
          component.packageName,
          component.description,
          component.focus,
          ...component.tags,
        ]
          .join(" ")
          .toLowerCase();

        return haystack.includes(normalizedKeyword);
      });

      return {
        group,
        items,
        expanded:
          normalizedKeyword.length > 0 ||
          groupFilter !== "全部" ||
          expandedGroups[group] ||
          group === selectedDefinition.group,
      };
    }).filter((entry) => entry.items.length > 0);
  }, [expandedGroups, groupFilter, keyword, selectedDefinition.group]);
  const coveragePercent = `${Math.round((LAB_COMPONENTS.length / LAB_PLAN_COMPONENT_TOTAL) * 100)}%`;
  const recentComponents = recentIds
    .map((id) => LAB_COMPONENT_MAP[id])
    .filter((component): component is (typeof LAB_COMPONENTS)[number] => Boolean(component))
    .slice(0, 5);
  const latestLog = selectedState.logs[0] ?? null;
  const hasMultipleGroups = LAB_GROUP_ORDER.length > 1;

  function updateSelectedState(
    updater: (current: LabComponentState) => LabComponentState,
  ): void {
    setComponentStates((current) => ({
      ...current,
      [activeSelectedId]: updater(current[activeSelectedId]!),
    }));
  }

  function handleJsonDraftChange(value: string): void {
    if (actionMode === "config") {
      updateSelectedState((current) => ({
        ...current,
        configDraft: value,
        configError: null,
      }));
      return;
    }

    updateSelectedState((current) => ({
      ...current,
      commandDraft: value,
      commandError: null,
    }));
  }

  function handleApplyJson(): void {
    if (actionMode === "config") {
      try {
        const nextConfig = JSON.parse(currentState.configDraft) as LabDemoConfig;
        updateSelectedState((current) => ({
          ...current,
          config: nextConfig,
          configDraft: JSON.stringify(nextConfig, null, 2),
          configError: null,
          logs: [
            createLog("配置已应用", "JSON 配置解析成功并同步到预览。", "success"),
            ...current.logs,
          ].slice(0, 8),
        }));
      } catch (error) {
        updateSelectedState((current) => ({
          ...current,
          configError: error instanceof Error ? error.message : "JSON 解析失败。",
        }));
      }
      return;
    }

    try {
      const nextCommand = JSON.parse(currentState.commandDraft) as LabCommandEnvelope;
      runCommand(nextCommand);
    } catch (error) {
      updateSelectedState((current) => ({
        ...current,
        commandError: error instanceof Error ? error.message : "指令 JSON 解析失败。",
      }));
    }
  }

  function handleFieldChange(
    path: string,
    field: LabFieldDefinition,
    rawValue: string | boolean,
  ): void {
    if (actionMode === "config") {
      const nextConfig = setByPath(
        currentState.config,
        path,
        coerceFieldValue(field, rawValue),
      ) as LabDemoConfig;
      updateSelectedState((current) => ({
        ...current,
        config: nextConfig,
        configDraft: JSON.stringify(nextConfig, null, 2),
        configError: null,
      }));
      return;
    }

    const nextCommand = setByPath(
      currentState.command,
      path,
      coerceFieldValue(field, rawValue),
    ) as unknown as LabCommandEnvelope;
    updateSelectedState((current) => ({
      ...current,
      command: nextCommand,
      commandDraft: JSON.stringify(nextCommand, null, 2),
      commandError: null,
    }));
  }

  function loadCommandTemplate(payload: LabCommandEnvelope): void {
    updateSelectedState((current) => ({
      ...current,
      command: payload,
      commandDraft: JSON.stringify(payload, null, 2),
      commandError: null,
    }));
    setActionMode("command");
  }

  function resetCurrent(): void {
    updateSelectedState(() => createInitialLabState()[activeSelectedId]!);
  }

  function handleSelectComponent(componentId: string): void {
    setSelectedId(componentId);
    setShowCatalog(false);
    setExpandedGroups((current) => ({
      ...current,
      [LAB_COMPONENT_MAP[componentId]?.group ?? currentDefinition.group]: true,
    }));
    setRecentIds((current) => [componentId, ...current.filter((item) => item !== componentId)].slice(0, 5));
  }

  function toggleGroup(group: (typeof LAB_GROUP_ORDER)[number]): void {
    setExpandedGroups((current) => ({
      ...current,
      [group]: !current[group],
    }));
  }

  function runCommand(payload: LabCommandEnvelope): void {
    const result = currentDefinition.executeCommand(payload, currentState.config);
    updateSelectedState((current) => ({
      ...current,
      config: result.nextConfig,
      configDraft: JSON.stringify(result.nextConfig, null, 2),
      command: payload,
      commandDraft: JSON.stringify(payload, null, 2),
      commandError: null,
      previewSeed: result.bumpPreview ? current.previewSeed + 1 : current.previewSeed,
      logs: [createLog(result.title, result.message, result.status), ...current.logs].slice(0, 8),
      commandHistory: [payload as never, ...current.commandHistory].slice(0, 6),
    }));
  }

  const activeFields =
    actionMode === "config"
      ? selectedDefinition.configFields
      : selectedDefinition.commandFields;
  const activeDraft =
    actionMode === "config" ? selectedState.configDraft : selectedState.commandDraft;
  const activeError =
    actionMode === "config" ? selectedState.configError : selectedState.commandError;
  const activeValue =
    actionMode === "config" ? selectedState.config : selectedState.command;
  const editorTitle =
    editorMode === "json"
      ? actionMode === "config"
        ? "JSON 配置台"
        : "JSON 指令台"
      : actionMode === "config"
        ? "UI 配置台"
        : "UI 指令台";

  return (
    <div className="page-stack lab-page-stack">
      <section className="lab-hero lab-hero--wide">
        <div>
          <div className="showcase-kicker">数学组件工作台</div>
          <h2>数学组件工作台</h2>
          <p>
            当前演示覆盖仓库内已接入的教学辅助、题目作答、函数代数、微积分、统计数据与几何实验组件，
            统一提供配置编辑、指令执行、实时预览、协议摘要和活动日志，便于在一个工作台里完整调试数学组件体系。
          </p>
        </div>
        <div className="lab-hero-metrics">
          <MetricCell label="已接入组件" value={String(LAB_COMPONENTS.length)} />
          <MetricCell label="本轮范围" value={String(LAB_PLAN_COMPONENT_TOTAL)} />
          <MetricCell label="聚焦比例" value={coveragePercent} />
          <MetricCell label="涉及包数" value={String(LAB_PACKAGE_COUNT)} />
        </div>
      </section>

      <section className="lab-plan-grid">
        {LAB_COMPONENTS.map((component) => (
          <button
            key={component.id}
            type="button"
            className="lab-focus-card"
            data-active={component.id === selectedId}
            onClick={() => handleSelectComponent(component.id)}
          >
            <span>{component.group}</span>
            <strong>{component.title}</strong>
            <small>{component.focus}</small>
          </button>
        ))}
      </section>

      <section className="lab-shell" data-catalog-open={showCatalog}>
        <aside className="lab-sidebar" data-open={showCatalog}>
          <div className="lab-sidebar-head lab-sidebar-head--stack">
            <div>
              <h3>组件目录</h3>
              <p>列出当前工作台已接入的全部组件，可按分类快速切换并验证真实预览。</p>
            </div>
            <button
              type="button"
              className="lab-button lab-button--ghost lab-sidebar-close"
              onClick={() => setShowCatalog(false)}
            >
              收起目录
            </button>
            <div className="lab-sidebar-controls">
              {hasMultipleGroups ? (
                <select
                  className="lab-input"
                  value={groupFilter}
                  onChange={(event) =>
                    setGroupFilter(event.target.value as typeof groupFilter)
                  }
                >
                  <option value="全部">全部分类</option>
                  {LAB_GROUP_ORDER.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              ) : null}
              <input
                className="lab-input"
                type="text"
                placeholder="搜索组件、标签、题型或反馈类型"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
              />
            </div>
          </div>

          {recentComponents.length > 0 ? (
            <div className="lab-sidebar-recent">
              <span>最近访问</span>
              <div className="lab-recent-strip">
                {recentComponents.map((component) => (
                  <button
                    key={`recent-${component.id}`}
                    type="button"
                    className="lab-mini-chip lab-mini-chip--button"
                    data-active={component.id === selectedId}
                    onClick={() => handleSelectComponent(component.id)}
                  >
                    {component.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {catalogGroups.length === 0 ? (
            <div className="lab-log-empty">没有匹配的组件，尝试清空筛选条件。</div>
          ) : (
            <div className="lab-sidebar-list">
              {catalogGroups.map((group) => (
                <section key={group.group} className="lab-sidebar-group">
                  <button
                    type="button"
                    className="lab-sidebar-group-head lab-group-toggle"
                    onClick={() => toggleGroup(group.group)}
                  >
                    <span>{group.group}</span>
                    <div className="lab-group-meta">
                      <strong>{group.items.length}</strong>
                      <small>{group.expanded ? "收起" : "展开"}</small>
                    </div>
                  </button>
                  <div className="lab-sidebar-group-list" hidden={!group.expanded}>
                    {group.items.map((component) => (
                      <button
                        key={component.id}
                        type="button"
                        className="lab-sidebar-item"
                        data-active={component.id === selectedId}
                        onClick={() => handleSelectComponent(component.id)}
                      >
                        <span>{component.title}</span>
                        <small title={component.packageName}>{packageNameLabel(component.packageName)}</small>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </aside>

        <div className="lab-workbench">
          <section className="lab-selected-head">
            <div>
              <div className="showcase-kicker">当前组件</div>
              <h3>{selectedDefinition.title}</h3>
              <p>{selectedDefinition.description}</p>
            </div>
            <div className="lab-selected-rail">
              <div className="lab-selected-meta">
                <span className="lab-mini-chip">{selectedDefinition.group}</span>
                <span className="lab-mini-chip">{selectedDefinition.focus}</span>
                <span className="lab-mini-chip">{selectedDefinition.planReference}</span>
              </div>
              <div className="lab-quick-summary">
                {summaryItems.slice(0, 3).map((item) => (
                  <article key={item.label} className="lab-summary-card">
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <div className="lab-toolbar">
            <div className="lab-toolbar-group">
              <button
                type="button"
                className="lab-button lab-button--ghost lab-catalog-toggle"
                onClick={() => setShowCatalog((current) => !current)}
              >
                {showCatalog ? "收起目录" : "展开目录"}
              </button>
              <button
                type="button"
                className="lab-button lab-button--ghost"
                onClick={() => setShowInspector((current) => !current)}
              >
                {showInspector ? "收起检查面板" : "展开检查面板"}
              </button>
              <ModeSwitch
                title="修改方式"
                value={editorMode}
                onChange={(value) => setEditorMode(value as LabEditorMode)}
                options={[
                  { label: "文本修改", value: "json" },
                  { label: "表单修改", value: "ui" },
                ]}
              />
              <ModeSwitch
                title="操作维度"
                value={actionMode}
                onChange={(value) => setActionMode(value as LabActionMode)}
                options={[
                  { label: "修改配置", value: "config" },
                  { label: "执行指令", value: "command" },
                ]}
              />
            </div>
            <div className="lab-toolbar-actions">
              {latestLog ? (
                <div className="lab-inline-note" data-status={latestLog.status}>
                  <strong>{latestLog.title}</strong>
                  <span>{latestLog.message}</span>
                </div>
              ) : null}
              <button type="button" className="lab-button" onClick={handleApplyJson}>
                {editorMode === "json"
                  ? "应用文本配置"
                  : actionMode === "command"
                    ? "执行指令"
                    : "同步配置"}
              </button>
              <button
                type="button"
                className="lab-button lab-button--ghost"
                onClick={resetCurrent}
              >
                恢复默认
              </button>
            </div>
          </div>

          <div className="lab-grid" data-inspector-open={showInspector}>
            <div className="lab-preview-stack">
              <Panel title="实时预览区" subtitle={selectedDefinition.focus}>
                <div className="lab-preview-frame">
                  <div className="lab-preview-stage">
                    {selectedDefinition.renderPreview(selectedState.config, selectedState.previewSeed)}
                  </div>
                </div>
              </Panel>
              <Panel title="指令模板" subtitle="快速装填后可直接执行或继续细调">
                <div className="lab-template-grid">
                  {selectedDefinition.commandTemplates.length === 0 ? (
                    <div className="lab-log-empty">
                      当前组件没有预设模板，可直接切到文本或表单指令模式编写。
                    </div>
                  ) : (
                    selectedDefinition.commandTemplates.map((template) => (
                      <button
                        key={template.id}
                        type="button"
                        className="lab-template-card"
                        onClick={() => loadCommandTemplate(template.payload)}
                      >
                        <strong>{template.title}</strong>
                        <span>{template.description}</span>
                      </button>
                    ))
                  )}
                </div>
              </Panel>
            </div>

            <div className="lab-editor-stack">
              <Panel title={editorTitle} subtitle={selectedDefinition.description}>
                {editorMode === "json" ? (
                  <>
                    <textarea
                      className="lab-textarea"
                      value={activeDraft}
                      onChange={(event) => handleJsonDraftChange(event.target.value)}
                    />
                    {activeError ? <div className="lab-error-banner">{activeError}</div> : null}
                  </>
                ) : (
                  <div className="lab-form-grid">
                    {activeFields.map((field) => (
                      <FieldEditor
                        key={field.path}
                        field={field}
                        value={getByPath(activeValue, field.path)}
                        onChange={(value) => handleFieldChange(field.path, field, value)}
                      />
                    ))}
                  </div>
                )}
              </Panel>
            </div>

            <div className="lab-inspector-stack" data-open={showInspector}>
              <Panel title="检查面板" subtitle="分别查看范围摘要、协议快照和操作活动">
                <div className="lab-inspector-tabs">
                  <button
                    type="button"
                    className="lab-segment"
                    data-active={inspectorMode === "overview"}
                    onClick={() => setInspectorMode("overview")}
                  >
                    概览
                  </button>
                  <button
                    type="button"
                    className="lab-segment"
                    data-active={inspectorMode === "descriptor"}
                    onClick={() => setInspectorMode("descriptor")}
                  >
                    协议快照
                  </button>
                  <button
                    type="button"
                    className="lab-segment"
                    data-active={inspectorMode === "activity"}
                    onClick={() => setInspectorMode("activity")}
                  >
                    活动
                  </button>
                </div>

                {inspectorMode === "overview" ? (
                  <div className="lab-inspector-panel">
                    <div className="doc-table">
                      <div className="doc-row">
                        <div className="doc-name">包名</div>
                        <div className="doc-detail" title={selectedDefinition.packageName}>
                          {packageNameLabel(selectedDefinition.packageName)}
                        </div>
                      </div>
                      <div className="doc-row">
                        <div className="doc-name">计划章节</div>
                        <div className="doc-detail">{selectedDefinition.planReference}</div>
                      </div>
                      <div className="doc-row">
                        <div className="doc-name">覆盖点</div>
                        <div className="doc-detail">{selectedDefinition.coverage.join(" / ")}</div>
                      </div>
                      <div className="doc-row">
                        <div className="doc-name">关键词</div>
                        <div className="doc-detail">{selectedDefinition.tags.join(" / ")}</div>
                      </div>
                    </div>

                    <div className="doc-table">
                      {summaryItems.map((item) => (
                        <div key={item.label} className="doc-row">
                          <div className="doc-name">{item.label}</div>
                          <div className="doc-detail">{item.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {inspectorMode === "descriptor" ? (
                  <div className="lab-inspector-panel">
                    <CodeCopyBlock code={JSON.stringify(descriptor, null, 2)} />
                  </div>
                ) : null}

                {inspectorMode === "activity" ? (
                  <div className="lab-inspector-panel">
                    <div className="lab-log-list">
                      {selectedState.commandHistory.length === 0 ? (
                        <div className="lab-log-empty">
                          还没有指令记录，执行一次模板或 JSON 指令后会显示。
                        </div>
                      ) : (
                        selectedState.commandHistory.map((command, index) => (
                          <article key={`${selectedId}-cmd-${index}`} className="lab-command-card">
                            <strong>{String(command.type)}</strong>
                            <code>{JSON.stringify(command.params)}</code>
                          </article>
                        ))
                      )}
                    </div>
                    <div className="lab-log-list">
                      {selectedState.logs.length === 0 ? (
                        <div className="lab-log-empty">
                          还没有执行记录，先尝试改配置或执行一条指令。
                        </div>
                      ) : (
                        selectedState.logs.map((log) => <LogCard key={log.id} log={log} />)
                      )}
                    </div>
                  </div>
                ) : null}
              </Panel>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function FieldEditor({
  field,
  value,
  onChange,
}: {
  field: LabFieldDefinition;
  value: unknown;
  onChange: (value: string | boolean) => void;
}) {
  const formatted = formatFieldValue(field, value);

  return (
    <label className="lab-field">
      <span>{field.label}</span>
      <small>{field.description}</small>
      {field.kind === "textarea" || field.kind === "list" ? (
        <textarea
          className="lab-input lab-input--area"
          value={formatted}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : field.kind === "switch" ? (
        <button
          type="button"
          className="lab-toggle"
          data-active={Boolean(value)}
          onClick={() => onChange(!Boolean(value))}
        >
          {Boolean(value) ? "已开启" : "已关闭"}
        </button>
      ) : field.kind === "select" ? (
        <select
          className="lab-input"
          value={formatted}
          onChange={(event) => onChange(event.target.value)}
        >
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          className="lab-input"
          type={field.kind === "number" ? "number" : "text"}
          min={field.min}
          max={field.max}
          step={field.step}
          value={formatted}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </label>
  );
}

function ModeSwitch({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: string;
  options: readonly { label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="lab-mode-switch">
      <span>{title}</span>
      <div>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="lab-segment"
            data-active={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function MetricCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="lab-metric-cell">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function LogCard({ log }: { log: LabLogEntry }) {
  return (
    <article className="lab-log-card" data-status={log.status}>
      <strong>{log.title}</strong>
      <span>{log.message}</span>
      <small>{log.timestamp}</small>
    </article>
  );
}

function createLog(title: string, message: string, status: LabLogEntry["status"]): LabLogEntry {
  return {
    id: `${Date.now()}-${title}`,
    title,
    message,
    status,
    timestamp: new Date().toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  };
}

function getByPath(value: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (current, segment) =>
      current && typeof current === "object"
        ? (current as Record<string, unknown>)[segment]
        : undefined,
    value,
  );
}

function setByPath<T>(value: T, path: string, nextValue: unknown): T {
  const draft = JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
  const segments = path.split(".");
  let cursor: Record<string, unknown> = draft;
  for (const segment of segments.slice(0, -1)) {
    const next = cursor[segment];
    if (!next || typeof next !== "object") {
      cursor[segment] = {};
    }
    cursor = cursor[segment] as Record<string, unknown>;
  }
  cursor[segments[segments.length - 1]!] = nextValue;
  return draft as T;
}

function coerceFieldValue(
  field: LabFieldDefinition,
  rawValue: string | boolean,
): unknown {
  if (field.kind === "switch") {
    return Boolean(rawValue);
  }
  if (field.kind === "number") {
    return Number(rawValue);
  }
  if (field.kind === "list") {
    const text = String(rawValue).trim();
    if (!text) {
      return [];
    }
    if (text.startsWith("[")) {
      return JSON.parse(text) as unknown[];
    }
    return text
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return rawValue;
}

function formatFieldValue(field: LabFieldDefinition, value: unknown): string {
  if (field.kind === "list") {
    if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
      return value.join(", ");
    }
    return JSON.stringify(value ?? [], null, 2);
  }
  if (typeof value === "number") {
    return String(value);
  }
  return typeof value === "string" ? value : "";
}
