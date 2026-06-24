import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const workspaceRoot = fileURLToPath(new URL("..", import.meta.url));
const allowedGroups = new Set(["core", "runtime", "rendering", "math", "teaching", "questions"]);

function readArg(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function toPascalCase(value) {
  return value
    .split("-")
    .filter(Boolean)
    .map((segment) => segment[0].toUpperCase() + segment.slice(1))
    .join("");
}

async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

const group = readArg("--group");
const packageDirectoryName = readArg("--name");
const packageName = readArg("--package");

if (!group || !packageDirectoryName || !packageName) {
  console.error(
    "用法：pnpm create:package -- --group <core|runtime|rendering|math|teaching|questions> --name <kebab-case> --package <@zhiqiran/name>",
  );
  process.exit(1);
}

if (!allowedGroups.has(group)) {
  console.error(`不支持的 group：${group}`);
  process.exit(1);
}

if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(packageDirectoryName)) {
  console.error(`包目录名必须为 kebab-case：${packageDirectoryName}`);
  process.exit(1);
}

if (!/^@zhiqiran\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(packageName)) {
  console.error(`包名必须形如 @zhiqiran/<name>：${packageName}`);
  process.exit(1);
}

const packageDirectory = path.join(workspaceRoot, "packages", group, packageDirectoryName);
if (await pathExists(packageDirectory)) {
  console.error(`目标目录已存在：${packageDirectory}`);
  process.exit(1);
}

const symbolBaseName = toPascalCase(packageDirectoryName);

const files = new Map([
  [
    "package.json",
    `${JSON.stringify(
      {
        name: packageName,
        version: "0.1.0",
        private: false,
        description: `${symbolBaseName} 包模板。`,
        type: "module",
        main: "./dist/index.js",
        module: "./dist/index.js",
        types: "./dist/index.d.ts",
        files: ["dist"],
        publishConfig: {
          access: "public",
        },
        exports: {
          ".": {
            types: "./dist/index.d.ts",
            import: "./dist/index.js",
          },
        },
        scripts: {
          build: "tsc -p tsconfig.build.json",
          typecheck: "tsc -p tsconfig.json --noEmit",
          lint: "eslint \"src/**/*.{ts,tsx}\"",
          test: `pnpm --dir ../../.. exec vitest run --config vitest.config.ts packages/${group}/${packageDirectoryName}/src/__tests__`,
          clean: "rimraf dist",
        },
      },
      null,
      2,
    )}\n`,
  ],
  [
    "README.md",
    `# ${packageName}

${symbolBaseName} 的正式包模板。

## 安装

\`\`\`bash
pnpm add ${packageName}
\`\`\`

## 导出项

- \`${symbolBaseName}PublicConfig\`
- \`${symbolBaseName}InternalState\`
- \`${symbolBaseName}FixtureRecord\`
- \`create${symbolBaseName}Descriptor()\`

## 开发命令

\`\`\`bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
\`\`\`
`,
  ],
  [
    "tsconfig.json",
    `{
  "extends": "../../../tsconfig.base.json",
  "compilerOptions": {
    "noEmit": true
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "src/**/*.d.ts"]
}
`,
  ],
  [
    "tsconfig.build.json",
    `{
  "extends": "../../../tsconfig.package.json",
  "compilerOptions": {
    "rootDir": "./src",
    "outDir": "./dist",
    "tsBuildInfoFile": "./dist/.tsbuildinfo"
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "src/**/*.d.ts"],
  "exclude": ["src/**/*.test.ts", "src/**/*.test.tsx", "src/**/__tests__/**"]
}
`,
  ],
  [
    "src/index.ts",
    `export type { ${symbolBaseName}FixtureRecord } from "./types/fixtures";
export type { ${symbolBaseName}InternalState } from "./types/internal-state";
export type { ${symbolBaseName}PublicConfig } from "./types/public-types";
export { create${symbolBaseName}Descriptor } from "./utils/create-descriptor";
`,
  ],
  [
    "src/types/public-types.ts",
    `/**
 * ${symbolBaseName} 对外暴露的配置。
 */
export interface ${symbolBaseName}PublicConfig {
  readonly componentId: string;
  readonly title: string;
}
`,
  ],
  [
    "src/types/internal-state.ts",
    `/**
 * ${symbolBaseName} 运行时内部状态。
 */
export interface ${symbolBaseName}InternalState {
  readonly initializedAt: string;
  readonly ready: boolean;
}
`,
  ],
  [
    "src/types/fixtures.ts",
    `/**
 * ${symbolBaseName} 联调用 fixture 数据描述。
 */
export interface ${symbolBaseName}FixtureRecord {
  readonly fixtureId: string;
  readonly title: string;
}
`,
  ],
  [
    "src/utils/create-descriptor.ts",
    `import type { ${symbolBaseName}PublicConfig } from "../types/public-types";

/**
 * 生成模板包最小可用描述，便于在集成测试中验证导出链路。
 */
export function create${symbolBaseName}Descriptor(
  config: ${symbolBaseName}PublicConfig,
): ${symbolBaseName}PublicConfig {
  return config;
}
`,
  ],
  [
    `src/__tests__/${symbolBaseName}.test.ts`,
    `import { describe, expect, it } from "vitest";
import { create${symbolBaseName}Descriptor } from "../utils/create-descriptor";

describe("${symbolBaseName}", () => {
  it("returns the provided descriptor", () => {
    expect(
      create${symbolBaseName}Descriptor({
        componentId: "${packageDirectoryName}",
        title: "${symbolBaseName}",
      }),
    ).toEqual({
      componentId: "${packageDirectoryName}",
      title: "${symbolBaseName}",
    });
  });
});
`,
  ],
]);

await mkdir(packageDirectory, { recursive: true });

for (const [relativeFilePath, contents] of files) {
  const targetFilePath = path.join(packageDirectory, relativeFilePath);
  await mkdir(path.dirname(targetFilePath), { recursive: true });
  await writeFile(targetFilePath, contents, "utf8");
}

console.log(`已创建包模板：packages/${group}/${packageDirectoryName}`);
