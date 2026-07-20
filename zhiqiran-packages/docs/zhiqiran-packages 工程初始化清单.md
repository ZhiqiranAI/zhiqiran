# zhiqiran-packages 工程初始化清单

> 文档版本：V1.0  
> 文档定位：用于在 `/Users/anray/Documents/project/zhiqiran` 根目录下初始化全新组件工程 `zhiqiran-packages` 的执行清单  
> 关联文档：
> - `知其然新组件完整实现方案.md`
> - `知其然新组件体系介绍.md`

## 1. 目标与范围

本清单用于指导在当前 Monorepo 中新增独立工程 `zhiqiran-packages`，并完成首批基础设施搭建。

本次初始化阶段仅覆盖以下范围：

1. 根工作区接入 `zhiqiran-packages`
2. 初始化 `zhiqiran-packages` 目录结构
3. 初始化根级 `package.json`、`tsconfig`、`vitest` 基线
4. 初始化首批协议包、宿主包与 5 个适配器包
5. 输出 `zhiqishu` / `zhiqiwen` 的首轮接入清单

不在本清单内的事项：

1. 第三方库完整功能实现
2. 所有历史组件包迁移完成
3. 全量业务页面切换
4. 最终发布与灰度切换

## 2. 初始化总顺序

建议按以下顺序执行：

1. 修改根工作区 `pnpm-workspace.yaml`
2. 修改根 `package.json` 的递归脚本
3. 创建 `zhiqiran-packages` 工程骨架
4. 初始化 `zhiqiran-packages` 根级基线配置
5. 初始化协议与宿主包
6. 初始化首批 5 个适配器包
7. 初始化 demo / test / docs / scripts 目录
8. 调整 `zhiqishu` / `zhiqiwen` 的接入脚本与依赖

## 3. 根工作区改动清单

### 3.1 修改根 `pnpm-workspace.yaml`

当前根工作区已经纳入 `zhiqiran-components`、`zhiqiran-shared`、`zhiqiranai` 等成员，但尚未包含 `zhiqiran-packages`。

需要新增以下两项：

```yaml
packages:
  - zhiqiran-shared/packages/*
  - zhiqiranai/apps/*
  - zhiqiranai/packages/*
  - zhiqirancom/apps/*
  - zhiqirancom/packages/*
  - ideatone/apps/*
  - ideatone/packages/*
  - zhiqiran-mvp/packages/*
  - zhiqiran-mvp/apps/*
  - zhiqiran-components/packages/*/*
  - zhiqiran-components/demos/*
  - zhiqiran-packages/packages/*/*
  - zhiqiran-packages/demos/*
```

说明：

1. `zhiqiran-packages` 建议沿用 `packages/<group>/<name>` 的二级结构，因此根工作区应使用 `packages/*/*`
2. demo 工程单独纳入 `zhiqiran-packages/demos/*`

### 3.2 修改根 `package.json`

需要把根级递归脚本同步纳入 `zhiqiran-packages`。

建议把以下过滤项加入 `build`、`check`、`test`、`clean`：

```json
"--filter './zhiqiran-packages/packages/*/*'"
"--filter './zhiqiran-packages/demos/*'"
```

建议修改后的脚本结构如下：

```json
{
  "scripts": {
    "build": "pnpm -r --filter './zhiqiran-shared/packages/*' --filter './zhiqiranai/apps/*' --filter './zhiqiranai/packages/*' --filter './zhiqirancom/apps/*' --filter './zhiqirancom/packages/*' --filter './ideatone/apps/*' --filter './ideatone/packages/*' --filter './zhiqiran-mvp/packages/*' --filter './zhiqiran-mvp/apps/*' --filter './zhiqiran-packages/packages/*/*' --filter './zhiqiran-packages/demos/*' --if-present run build",
    "check": "pnpm -r --filter './zhiqiran-shared/packages/*' --filter './zhiqiranai/apps/*' --filter './zhiqiranai/packages/*' --filter './zhiqirancom/apps/*' --filter './zhiqirancom/packages/*' --filter './ideatone/apps/*' --filter './ideatone/packages/*' --filter './zhiqiran-mvp/packages/*' --filter './zhiqiran-mvp/apps/*' --filter './zhiqiran-packages/packages/*/*' --filter './zhiqiran-packages/demos/*' --if-present run check",
    "test": "pnpm -r --filter './zhiqiran-shared/packages/*' --filter './zhiqiranai/apps/*' --filter './zhiqiranai/packages/*' --filter './zhiqirancom/apps/*' --filter './zhiqirancom/packages/*' --filter './ideatone/apps/*' --filter './ideatone/packages/*' --filter './zhiqiran-mvp/packages/*' --filter './zhiqiran-mvp/apps/*' --filter './zhiqiran-packages/packages/*/*' --filter './zhiqiran-packages/demos/*' --if-present run test",
    "clean": "pnpm -r --filter './zhiqiran-shared/packages/*' --filter './zhiqiranai/apps/*' --filter './zhiqiranai/packages/*' --filter './zhiqirancom/apps/*' --filter './zhiqirancom/packages/*' --filter './ideatone/apps/*' --filter './ideatone/packages/*' --filter './zhiqiran-mvp/packages/*' --filter './zhiqiran-mvp/apps/*' --filter './zhiqiran-packages/packages/*/*' --filter './zhiqiran-packages/demos/*' --if-present run clean"
  }
}
```

## 4. zhiqiran-packages 初始目录树

建议首版目录如下：

```text
/Users/anray/Documents/project/zhiqiran/
  zhiqiran-packages/
    .changeset/
      README.md
      config.json
    demos/
      component-showcase/
      migration-lab/
    docs/
      README.md
    packages/
      core/
        scene-protocol/
        component-protocol/
      runtime/
        runtime-core/
        component-host/
        compatibility-bridge/
      adapters/
        surveyjs-renderer/
        jsxgraph-adapter/
        cindyjs-adapter/
        mathbox-adapter/
        manim-player/
      tooling/
        scene-fixtures/
        migration-tools/
    scripts/
      create-package.mjs
      release-pack.mjs
      write-release-manifest.mjs
    tests/
      fixtures/
      integration/
      regression/
    .gitignore
    .npmrc
    .prettierignore
    .prettierrc.json
    CHANGELOG.md
    README.md
    eslint.config.mjs
    package.json
    pnpm-workspace.yaml
    tsconfig.base.json
    tsconfig.json
    tsconfig.package.json
    turbo.json
    vitest.config.ts
```

目录说明：

1. `packages/core`：协议与通用类型
2. `packages/runtime`：宿主、运行时、兼容桥接
3. `packages/adapters`：第三方引擎适配层
4. `packages/tooling`：fixture、迁移脚本、校验工具
5. `demos`：首批验证工程
6. `tests`：集成与回归测试

## 5. zhiqiran-packages 根级基线

### 5.1 根 `package.json` 基线

建议直接参考 `zhiqiran-components` 的组织方式，但统一升级到根工作区的 `pnpm@11.10.0`。

推荐基线：

```json
{
  "name": "zhiqiran-packages",
  "private": true,
  "version": "0.1.0",
  "packageManager": "pnpm@11.10.0",
  "description": "知其然新一代标准化组件工作区。",
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=11.0.0"
  },
  "scripts": {
    "build:shared": "pnpm --dir ../zhiqiran-shared --filter @zhiqiran/shared-types --filter @zhiqiran/protocol --filter @zhiqiran/ai-command-gateway --filter @zhiqiran/component-command-metadata --filter @zhiqiran/observability --filter @zhiqiran/runtime-session build",
    "build:local": "pnpm -r --filter \"./packages/*/*\" --filter \"./demos/*\" --if-present run build",
    "build": "pnpm build:shared && pnpm build:local",
    "clean": "pnpm -r --filter \"./packages/*/*\" --filter \"./demos/*\" --if-present run clean && rimraf .turbo node_modules",
    "lint": "pnpm -r --filter \"./packages/*/*\" --filter \"./demos/*\" --if-present run lint",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run",
    "verify": "pnpm lint && pnpm typecheck && pnpm test && pnpm build",
    "create:package": "node ./scripts/create-package.mjs",
    "changeset": "pnpm dlx @changesets/cli changeset",
    "version:packages": "pnpm dlx @changesets/cli version",
    "release:check": "pnpm verify && pnpm dlx @changesets/cli status --output=.changeset/status.json",
    "release:pack": "node ./scripts/release-pack.mjs",
    "release:manifest": "node ./scripts/write-release-manifest.mjs",
    "format": "prettier --write .",
    "format:check": "prettier --check ."
  },
  "devDependencies": {
    "@eslint/js": "^9.30.0",
    "@testing-library/react": "^16.3.0",
    "@testing-library/user-event": "^14.6.1",
    "@types/node": "^24.0.7",
    "@types/react": "^19.2.0",
    "@types/react-dom": "^19.2.0",
    "@typescript-eslint/eslint-plugin": "^8.35.0",
    "@typescript-eslint/parser": "^8.35.0",
    "eslint": "^9.30.0",
    "eslint-config-prettier": "^10.1.5",
    "globals": "^16.3.0",
    "jsdom": "^28.1.0",
    "prettier": "^3.8.1",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "rimraf": "^6.0.1",
    "turbo": "^2.5.4",
    "typescript": "^6.0.2",
    "vitest": "^4.1.5"
  }
}
```

### 5.2 `pnpm-workspace.yaml` 基线

建议与当前组件仓保持一致的本地联调方式：

```yaml
packages:
  - ../zhiqiran-shared/packages/*
  - packages/*/*
  - demos/*

ignoredBuiltDependencies:
  - esbuild
  - sharp
```

说明：

1. `../zhiqiran-shared/packages/*` 用于本地联调共享包
2. `packages/*/*` 适配 `core/runtime/adapters/tooling` 四类分组
3. `demos/*` 方便将演示工程纳入同一工作区

### 5.3 `tsconfig.base.json` 基线

建议保留与现有组件仓一致的严格模式，并减少首批 alias 数量，只配置当前必需项。

推荐基线：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noImplicitOverride": true,
    "noUncheckedIndexedAccess": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "useDefineForClassFields": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "types": ["node"],
    "baseUrl": ".",
    "ignoreDeprecations": "6.0",
    "paths": {
      "@zhiqiran/ai-command-gateway": ["../zhiqiran-shared/packages/ai-command-gateway/index.ts"],
      "@zhiqiran/component-command-metadata": ["../zhiqiran-shared/packages/component-command-metadata/index.ts"],
      "@zhiqiran/observability": ["../zhiqiran-shared/packages/observability/index.ts"],
      "@zhiqiran/runtime-session": ["../zhiqiran-shared/packages/runtime-session/index.ts"],
      "@zhiqiran/scene-protocol": ["packages/core/scene-protocol/src/index.ts"],
      "@zhiqiran/component-protocol": ["packages/core/component-protocol/src/index.ts"],
      "@zhiqiran/runtime-core": ["packages/runtime/runtime-core/src/index.ts"],
      "@zhiqiran/component-host": ["packages/runtime/component-host/src/index.ts"],
      "@zhiqiran/compatibility-bridge": ["packages/runtime/compatibility-bridge/src/index.ts"],
      "@zhiqiran/surveyjs-renderer": ["packages/adapters/surveyjs-renderer/src/index.ts"],
      "@zhiqiran/jsxgraph-adapter": ["packages/adapters/jsxgraph-adapter/src/index.ts"],
      "@zhiqiran/cindyjs-adapter": ["packages/adapters/cindyjs-adapter/src/index.ts"],
      "@zhiqiran/mathbox-adapter": ["packages/adapters/mathbox-adapter/src/index.ts"],
      "@zhiqiran/manim-player": ["packages/adapters/manim-player/src/index.ts"],
      "@zhiqiran/scene-fixtures": ["packages/tooling/scene-fixtures/src/index.ts"]
    }
  }
}
```

### 5.4 `tsconfig.json` 与 `tsconfig.package.json` 基线

推荐根 `tsconfig.json`：

```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "noEmit": true,
    "allowImportingTsExtensions": true
  },
  "include": [
    "demos/**/*.d.ts",
    "demos/**/*.ts",
    "demos/**/*.tsx",
    "packages/**/*.ts",
    "packages/**/*.tsx",
    "tests/**/*.ts",
    "tests/**/*.tsx",
    "scripts/**/*.mjs",
    "vitest.config.ts"
  ],
  "exclude": ["node_modules", "dist", "coverage", ".turbo"]
}
```

推荐根 `tsconfig.package.json`：

```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

### 5.5 `vitest.config.ts` 基线

建议保留当前组件仓的测试形态，但别一开始把 alias 铺太大，只覆盖首批包。

推荐基线：

```ts
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const workspaceRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "@zhiqiran/ai-command-gateway": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/ai-command-gateway/index.ts",
      ),
      "@zhiqiran/component-command-metadata": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/component-command-metadata/index.ts",
      ),
      "@zhiqiran/observability": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/observability/index.ts",
      ),
      "@zhiqiran/runtime-session": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/runtime-session/index.ts",
      ),
      "@zhiqiran/scene-protocol": path.resolve(
        workspaceRoot,
        "packages/core/scene-protocol/src/index.ts",
      ),
      "@zhiqiran/component-protocol": path.resolve(
        workspaceRoot,
        "packages/core/component-protocol/src/index.ts",
      ),
      "@zhiqiran/runtime-core": path.resolve(
        workspaceRoot,
        "packages/runtime/runtime-core/src/index.ts",
      ),
      "@zhiqiran/component-host": path.resolve(
        workspaceRoot,
        "packages/runtime/component-host/src/index.ts",
      ),
      "@zhiqiran/compatibility-bridge": path.resolve(
        workspaceRoot,
        "packages/runtime/compatibility-bridge/src/index.ts",
      ),
      "@zhiqiran/surveyjs-renderer": path.resolve(
        workspaceRoot,
        "packages/adapters/surveyjs-renderer/src/index.ts",
      ),
      "@zhiqiran/jsxgraph-adapter": path.resolve(
        workspaceRoot,
        "packages/adapters/jsxgraph-adapter/src/index.ts",
      ),
      "@zhiqiran/cindyjs-adapter": path.resolve(
        workspaceRoot,
        "packages/adapters/cindyjs-adapter/src/index.ts",
      ),
      "@zhiqiran/mathbox-adapter": path.resolve(
        workspaceRoot,
        "packages/adapters/mathbox-adapter/src/index.ts",
      ),
      "@zhiqiran/manim-player": path.resolve(
        workspaceRoot,
        "packages/adapters/manim-player/src/index.ts",
      ),
    },
  },
  test: {
    environment: "jsdom",
    include: [
      "packages/**/src/**/*.test.ts",
      "packages/**/src/**/*.test.tsx",
      "packages/**/src/**/__tests__/**/*.ts",
      "packages/**/src/**/__tests__/**/*.tsx",
      "demos/**/__tests__/**/*.ts",
      "demos/**/__tests__/**/*.tsx",
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx"
    ],
    coverage: {
      reporter: ["text", "html"]
    }
  }
});
```

## 6. 首批包初始化建议

### 6.1 首批非适配器基础包

在创建 5 个适配器包之前，建议先初始化以下 6 个基础包：

1. `@zhiqiran/scene-protocol`
2. `@zhiqiran/component-protocol`
3. `@zhiqiran/runtime-core`
4. `@zhiqiran/component-host`
5. `@zhiqiran/compatibility-bridge`
6. `@zhiqiran/scene-fixtures`

原因：

1. 适配器包需要先依赖协议层
2. 适配器事件需要写入 `runtime-core`
3. 应用接入必须依赖宿主层
4. 迁移期必须先有兼容桥接层

### 6.2 包模板策略

建议直接参考现有 `zhiqiran-components/scripts/create-package.mjs`，但做两项调整：

1. `allowedGroups` 调整为：
   - `core`
   - `runtime`
   - `adapters`
   - `tooling`
2. 生成模板增加 React 组件包的可选模板分支，支持自动生成：
   - `peerDependencies.react`
   - `peerDependencies.react-dom`
   - `src/react/`
   - `src/adapter/`

## 7. 首批 5 个适配器包的创建顺序

### 7.1 推荐顺序

建议首批 5 个适配器包按以下顺序创建：

1. `@zhiqiran/surveyjs-renderer`
2. `@zhiqiran/jsxgraph-adapter`
3. `@zhiqiran/cindyjs-adapter`
4. `@zhiqiran/mathbox-adapter`
5. `@zhiqiran/manim-player`

### 7.2 顺序依据

#### 1. `@zhiqiran/surveyjs-renderer`

优先级最高的原因：

1. 题目交互是业务价值最高、接入链路最短的能力域
2. `zhiqishu`、`zhiqiwen` 都更容易先从题目场景验证宿主层
3. SurveyJS 的 JSON 驱动模式天然适合作为协议层第一批落地对象

#### 2. `@zhiqiran/jsxgraph-adapter`

优先级第二的原因：

1. 二维数学场景覆盖面最大
2. 能最快替换函数图像、坐标系、参数变化类场景
3. 与 `SurveyJS` 组合后即可支撑“讲解 + 图形 + 作答”的首轮样板

#### 3. `@zhiqiran/cindyjs-adapter`

优先级第三的原因：

1. 几何场景复杂度高于 JSXGraph
2. 需要在协议层已有足够稳定基础后接入
3. 能补上旧几何实验板迁移的关键能力

#### 4. `@zhiqiran/mathbox-adapter`

优先级第四的原因：

1. 3D 能力价值高，但对浏览器环境、性能与降级策略要求更高
2. 适合在二维和几何适配器稳定后再推进

#### 5. `@zhiqiran/manim-player`

优先级第五的原因：

1. 它依赖前端播放器与服务端渲染任务协同
2. 需要与后端或任务服务联调，不适合最早落地
3. 但应在首批适配器名单内占位，保证协议设计时已考虑动画链路

### 7.3 创建命令建议

如果 `zhiqiran-packages` 延续脚手架命令，可按如下顺序执行：

```bash
pnpm --dir ./zhiqiran-packages create:package -- --group adapters --name surveyjs-renderer --package @zhiqiran/surveyjs-renderer
pnpm --dir ./zhiqiran-packages create:package -- --group adapters --name jsxgraph-adapter --package @zhiqiran/jsxgraph-adapter
pnpm --dir ./zhiqiran-packages create:package -- --group adapters --name cindyjs-adapter --package @zhiqiran/cindyjs-adapter
pnpm --dir ./zhiqiran-packages create:package -- --group adapters --name mathbox-adapter --package @zhiqiran/mathbox-adapter
pnpm --dir ./zhiqiran-packages create:package -- --group adapters --name manim-player --package @zhiqiran/manim-player
```

## 8. 首批包的 `package.json` 基线模板

### 8.1 协议类包模板

适用于：

- `scene-protocol`
- `component-protocol`
- `scene-fixtures`

推荐模板：

```json
{
  "name": "@zhiqiran/scene-protocol",
  "version": "0.1.0",
  "private": false,
  "description": "知其然新组件场景协议。",
  "type": "module",
  "main": "./dist/index.js",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "files": ["dist"],
  "publishConfig": {
    "access": "public"
  },
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "lint": "eslint \"src/**/*.{ts,tsx}\"",
    "test": "pnpm --dir ../../.. exec vitest run --config vitest.config.ts packages/core/scene-protocol/src/__tests__",
    "clean": "rimraf dist"
  },
  "dependencies": {
    "zod": "^3.25.76"
  },
  "devDependencies": {
    "@types/node": "^24.13.1"
  }
}
```

### 8.2 React 适配器包模板

适用于：

- `surveyjs-renderer`
- `jsxgraph-adapter`
- `cindyjs-adapter`
- `mathbox-adapter`
- `manim-player`

推荐模板：

```json
{
  "name": "@zhiqiran/jsxgraph-adapter",
  "version": "0.1.0",
  "private": false,
  "description": "知其然 JSXGraph 适配器。",
  "type": "module",
  "main": "./dist/index.js",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "files": ["dist"],
  "publishConfig": {
    "access": "public"
  },
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "pnpm --dir ../../.. --filter @zhiqiran/scene-protocol --filter @zhiqiran/component-protocol --filter @zhiqiran/runtime-core build && tsc -p tsconfig.build.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "lint": "eslint \"src/**/*.{ts,tsx}\"",
    "test": "pnpm --dir ../../.. exec vitest run --config vitest.config.ts packages/adapters/jsxgraph-adapter/src/__tests__",
    "clean": "rimraf dist"
  },
  "dependencies": {
    "@zhiqiran/scene-protocol": "workspace:*",
    "@zhiqiran/component-protocol": "workspace:*",
    "@zhiqiran/runtime-core": "workspace:*",
    "jsxgraph": "^1.10.1"
  },
  "peerDependencies": {
    "react": "^19.2.0",
    "react-dom": "^19.2.0"
  }
}
```

说明：

1. `react`、`react-dom` 统一放在 `peerDependencies`
2. 第三方引擎放在适配器包 `dependencies`
3. 所有 React 适配器包都需依赖协议层与 runtime 层

## 9. zhiqishu / zhiqiwen 首轮接入清单

### 9.1 `zhiqishu` 首轮接入清单

建议按以下顺序完成：

1. 修改脚本：
   - `components:build` -> `pnpm --dir ../../../zhiqiran-packages build`
   - `components:verify` -> `pnpm --dir ../../../zhiqiran-packages verify`
2. 在 `dependencies` 中新增首批包：
   - `@zhiqiran/scene-protocol`
   - `@zhiqiran/component-host`
   - `@zhiqiran/surveyjs-renderer`
   - `@zhiqiran/jsxgraph-adapter`
3. 保留旧依赖，不立刻删除
4. 新建一条最小验证路由，例如：
   - `/app/scene/$sessionId`
5. 新增一个 `createServerFn` 返回标准 `TeachingScene`
6. 在页面中渲染 `TeachingSceneHost`
7. 补齐 smoke test

建议增加脚本：

```json
{
  "scripts": {
    "components:build": "pnpm --dir ../../../zhiqiran-packages build",
    "components:verify": "pnpm --dir ../../../zhiqiran-packages verify",
    "dev:with-components": "pnpm components:build && pnpm dev",
    "build:with-components": "pnpm components:build && pnpm build"
  }
}
```

### 9.2 `zhiqiwen` 首轮接入清单

`zhiqiwen` 当前更轻量，建议先以最小可运行接入为目标：

1. 新增脚本：

```json
{
  "scripts": {
    "components:build": "pnpm --dir ../../../zhiqiran-packages build",
    "components:verify": "pnpm --dir ../../../zhiqiran-packages verify",
    "typecheck": "pnpm components:build && tsc --noEmit",
    "check": "pnpm typecheck"
  }
}
```

2. 在 `dependencies` 中新增：
   - `@zhiqiran/scene-protocol`
   - `@zhiqiran/component-host`
   - `@zhiqiran/surveyjs-renderer`
3. 新建最小页面路由，先验证：
   - 标准 scene 渲染
   - SurveyJS 题目渲染
   - 路由守卫下的正常加载
4. 若需要 Query，再补充：
   - `@tanstack/react-query`
   - `@tanstack/react-router-ssr-query`

### 9.3 首轮接入完成标准

`zhiqishu` 与 `zhiqiwen` 首轮接入完成后，至少满足：

1. `pnpm --dir ../../../zhiqiran-packages build` 可执行成功
2. 应用 `check` 可通过
3. 至少 1 个新页面能渲染 `TeachingSceneHost`
4. 至少 1 个适配器能力能在页面中真实渲染
5. 至少 1 条事件回传链路跑通

## 10. 初始化验收清单

完成 `zhiqiran-packages` 初始化后，需逐项验收：

### 10.1 根工作区

- 根 `pnpm-workspace.yaml` 已纳入 `zhiqiran-packages`
- 根 `package.json` 递归脚本已纳入 `zhiqiran-packages`
- 根目录 `pnpm install` 成功

### 10.2 新工程

- `zhiqiran-packages` 目录骨架已创建
- 根 `package.json`、`tsconfig`、`vitest` 已落盘
- `.changeset`、`scripts`、`tests`、`docs` 目录已创建

### 10.3 首批包

- 基础协议包已创建
- 5 个适配器包已创建
- 首批包 `build / typecheck / test` 可执行

### 10.4 业务应用

- `zhiqishu` 已接入新构建脚本
- `zhiqiwen` 已接入新构建脚本
- 至少一个应用完成最小场景验证

## 11. 下一步建议

完成初始化后，建议立刻进入以下三项工作：

1. 编写 `zhiqiran-packages` 的 `create-package.mjs`，支持 `core/runtime/adapters/tooling` 四类分组
2. 优先实现：
   - `@zhiqiran/scene-protocol`
   - `@zhiqiran/component-protocol`
   - `@zhiqiran/component-host`
   - `@zhiqiran/surveyjs-renderer`
3. 在 `zhiqishu` 中先完成“SurveyJS + 标准场景宿主”的最小闭环，再启动 `JSXGraph` 接入
