export type SharedAuthSessionSummary = {
  authenticated: boolean;
  userId?: string | null;
  sessionId?: string;
  expiresAt?: string;
  displayName?: string;
};
export type ToolDefinition = {
  id: string;
  routeBase: string;
  title: string;
  order: number;
  status: "preparing" | "enabled" | "disabled";
  sections: readonly ("runs" | "prompts" | "assets")[];
};
export type ResourceKind = "run" | "asset" | "prompt";
export type Resource = {
  id: string;
  toolId: string;
  ownerId: string;
  kind: ResourceKind;
  revision: number;
  deleted: boolean;
  label: string;
  sample: boolean;
};
export const reserved = [
  "api",
  "internal",
  "manage",
  "auth",
  "assets",
  "health",
  "_server",
  "_serverFn",
  "__server",
  "__tsr",
];
export class ToolError extends Error {
  constructor(
    readonly code: string,
    readonly status = 400,
  ) {
    super(code);
  }
}
export const definitions: readonly ToolDefinition[] = [
  {
    id: "prompt-optimizer",
    routeBase: "/prompt-optimizer",
    title: "提示词工作坊",
    order: 1,
    status: "preparing",
    sections: ["runs", "prompts"],
  },
  {
    id: "document-qa",
    routeBase: "/document-qa",
    title: "资料问答实验台",
    order: 2,
    status: "preparing",
    sections: ["runs", "assets"],
  },
];
export const identifier = (v: unknown): v is string =>
  typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v);
export function validateRegistry(list: readonly ToolDefinition[]) {
  if (!Array.isArray(list) || !list.length)
    throw new ToolError("INVALID_REGISTRY");
  const ids = new Set(),
    routes = new Set();
  for (const d of list as readonly ToolDefinition[]) {
    if (
      !d ||
      typeof d !== "object" ||
      !identifier(d.id) ||
      !/^\/[a-z][a-z0-9-]{0,63}$/.test(d.routeBase) ||
      reserved.includes(d.routeBase.slice(1)) ||
      typeof d.title !== "string" ||
      !d.title.trim() ||
      !Number.isSafeInteger(d.order) ||
      d.order < 0 ||
      !["preparing", "enabled", "disabled"].includes(d.status) ||
      !Array.isArray(d.sections) ||
      !d.sections.length ||
      d.sections.some(
        (s: unknown) => !["runs", "prompts", "assets"].includes(s as string),
      ) ||
      new Set(d.sections).size !== d.sections.length ||
      ids.has(d.id) ||
      routes.has(d.routeBase)
    )
      throw new ToolError("INVALID_REGISTRY");
    ids.add(d.id);
    routes.add(d.routeBase);
  }
  return [...list].sort(
    (a, b) => a.order - b.order || a.id.localeCompare(b.id),
  );
}
export function resolveToolPath(path: string, list: readonly ToolDefinition[]) {
  if (!list.length) throw new ToolError("NOT_FOUND", 404);
  validateRegistry(list);
  if (!/^\/[a-z0-9-]+(?:\/[a-zA-Z0-9_-]+){0,2}$/.test(path))
    throw new ToolError("NOT_FOUND", 404);
  const [slug, section, id] = path.slice(1).split("/");
  const tool = list.find((d) => d.routeBase === "/" + slug);
  if (
    !tool ||
    tool.status === "disabled" ||
    (section && !tool.sections.includes(section as never)) ||
    (id && !identifier(id))
  )
    throw new ToolError("NOT_FOUND", 404);
  return { tool, section: section ?? null, id: id ?? null };
}
export function resourceKind(section: string): ResourceKind {
  if (section === "runs") return "run";
  if (section === "assets") return "asset";
  if (section === "prompts") return "prompt";
  throw new ToolError("NOT_FOUND", 404);
}
export type ToolPorts = {
  registry: () => Promise<readonly ToolDefinition[]>;
  identityActive: (ownerId: string) => Promise<boolean>;
  entitled: (ownerId: string, toolId: string) => Promise<boolean>;
  resources: (
    ownerId: string,
    toolId: string,
    kind: ResourceKind,
  ) => Promise<readonly Resource[]>;
  resource: (id: string) => Promise<Resource | null>;
};

export function publicTool(d: ToolDefinition): ToolDefinition {
  return {
    id: d.id,
    routeBase: d.routeBase,
    title: d.title,
    order: d.order,
    status: d.status,
    sections: [...d.sections],
  };
}
