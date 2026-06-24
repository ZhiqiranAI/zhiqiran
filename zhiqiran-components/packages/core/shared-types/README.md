# @zhiqiran/shared-types

AI 教学系统公共类型定义包。

## 安装

```bash
pnpm add @zhiqiran/shared-types
```

## 导出项

- `ComponentPackageMetadata`
- `ComponentPackageFixture`
- `ComponentPackageState`

## 依赖说明

- 无运行时依赖

## 配置示例

```ts
import type { ComponentPackageMetadata } from "@zhiqiran/shared-types";

const metadata: ComponentPackageMetadata = {
  packageName: "@zhiqiran/protocol",
  packageVersion: "0.1.0",
  releaseChannel: "stable",
};
```

## 联调方法

- 通过 `pnpm test` 和 `pnpm typecheck` 验证导出稳定性
