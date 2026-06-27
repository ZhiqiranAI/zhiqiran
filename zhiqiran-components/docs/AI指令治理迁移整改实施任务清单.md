# AI 指令治理迁移整改实施任务清单

## 1. 文档用途

本文档用于承接对 `zhiqiran-components`、`zhiqiran-shared`、`zhiqiran-packages` 的专项核查结论，把当前未闭环事项整理为一版可执行、可验收、可判定是否允许移除旧仓的整改实施清单。

本文档不是原始迁移方案的替代品，而是面向当前收口阶段的执行文档。执行过程中应同时参考：

- `docs/consuming-packages.md`
- `docs/migration-checklist.md`
- `/Users/anray/Documents/project/zhiqiran/zhiqiran-packages/docs/AI指令治理迁移实施任务清单.md`

## 2. 当前核查结论

### 2.1 已确认完成的事项

- `zhiqiran-shared` 已承接正式 AI 指令治理主干能力，包含 `ai-command-gateway`、`observability`、`runtime-session`
- `zhiqiran-components` 已完成 `ai-gateway` compatibility facade、`server-core` memory facade、`component-kit` 注入式宿主改造
- `runtime-core`、`ai-gateway`、`server-core`、`component-kit`、playground 关键测试均已通过

### 2.2 当前阻塞项

| 优先级 | 问题 | 影响 |
| --- | --- | --- |
| P0 | `zhiqiran-components` 根级 `pnpm build` 失败，`turbo` 在 workspace discovery 阶段报 `Workspace package resolves outside repository root` | 无法满足阶段性整体构建验收 |
| P0 | `@zhiqiran/course-config` 独立 `build` 失败，`ServerRuntime` 类型解析与使用不一致 | Phase 3 / Phase 5 未闭环 |
| P0 | `zhiqiran-packages` 仍保留 `canvas-core`、`function-algebra`、`geometry-lab`、`renderer-svg` 等残留业务包 | 旧仓不具备完全移除条件 |
| P1 | `zhiqiran-packages/Demo/playground` 仍直接依赖旧仓数学与渲染包 | 新旧仓边界未完全收口 |
| P1 | 旧仓脚本仍明确标记 15 个 deferred 包 | 旧仓仍是事实上的业务承载体之一 |

### 2.3 当前结论

- 迁移主干已经完成，但收口验收尚未完成
- `zhiqiran-packages` 当前不具备完全移除条件
- 后续整改目标不是新增方案，而是完成构建闭环、类型闭环、包迁移闭环和旧仓清理闭环

## 3. 整改总目标

- `zhiqiran-shared` 继续作为唯一正式 AI 指令治理底座
- `zhiqiran-components` 只保留组件域、宿主编排、memory/mock adapter 和正式发布包
- `zhiqiran-packages` 不再承接任何正式业务能力
- `zhiqiran-components` 与 `zhiqiran-shared` 的构建、测试、playground 回归全部通过
- `zhiqiran-packages` 中遗留能力全部迁移完成或明确废弃
- 达到旧仓完全移除条件

## 4. 执行原则

- 先修构建链路，再修类型链路，最后做旧包迁移与旧仓清理
- 每个阶段必须有明确的完成标志，不允许只做代码搬运、不补验收命令
- 新增或迁移后的正式能力只能落到 `zhiqiran-components/packages/*/*` 或 `zhiqiran-shared/packages/*`
- demo、fixture、playground 可以保留 memory/mock 运行方式，但不得继续依赖旧仓正式业务包
- 旧仓中的残留目录删除前，必须先完成新仓替代实现、接入切换与回归验证

## 5. 阶段总览

| 阶段 | 目标 | 完成标志 |
| --- | --- | --- |
| Phase A | 修复 `zhiqiran-components` 根级构建链路 | `pnpm build` 在 `zhiqiran-components` 根目录通过 |
| Phase B | 修复 `course-config` 的类型与构建闭环 | `@zhiqiran/course-config build/test` 全通过 |
| Phase C | 完成旧仓遗留数学/渲染包迁移 | `canvas-core`、`function-algebra`、`geometry-lab`、`renderer-svg` 在新仓落地 |
| Phase D | 切换 demo / playground / 消费链路 | 旧 Demo 不再依赖旧仓残留包 |
| Phase E | 完成最终回归与旧仓移除判定 | 满足全部移除条件，输出移除结论 |

## 6. Phase A：修复 `zhiqiran-components` 根级构建链路

### 6.1 执行目标

- 让 `zhiqiran-components` 可以作为独立工作区正常执行 `pnpm build`
- 清理 `turbo` 与 `pnpm-workspace` 的越界发现问题

### 6.2 问题定位

- 当前 `zhiqiran-components/pnpm-workspace.yaml` 把 `../zhiqiran-shared/packages/*` 纳入子工作区
- `turbo run build` 在子仓执行时会把 `zhiqiran-shared` 解析为仓库根之外的包，从而直接失败
- 本轮整改确认采用“上层总工作区安装依赖 + 子仓独立执行构建脚本”的模式
- `pnpm-workspace.yaml` 中保留 `zhiqiran-shared`，仅用于 `workspace:*` 依赖解析；`build / lint / clean` 不再使用 `turbo` 对外部 workspace 做 discovery

### 6.3 任务清单

- [x] 盘点 `zhiqiran-components` 为什么需要在子仓 `pnpm-workspace.yaml` 中声明 `../zhiqiran-shared/packages/*`
- [x] 明确采用“上层总工作区安装依赖 + 子仓独立执行构建脚本”，不再与 `turbo` discovery 混用
- [ ] 若保留子仓完全独立安装与构建，再调整 `pnpm-workspace.yaml` 移除越界包发现；本轮不采用该方案
- [x] 调整 `build`、`lint`、`clean` 脚本，避免在子仓内对外部 workspace 做 `turbo` discovery
- [x] 复核 `tsconfig.base.json`、`vitest.config.ts`、发布脚本对 `zhiqiran-shared` 的源码 alias 使用方式
- [x] 更新 `docs/consuming-packages.md`，明确推荐的开发/构建方式

### 6.4 验收标准

- [x] 在 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components` 执行 `pnpm build` 通过
- [x] `pnpm verify` 中的 `build` 阶段不再因为 workspace 越界而失败
- [x] 对 `zhiqiran-shared` 的依赖方式有文档化说明，且与实际构建链路一致

### 6.5 验收命令

- `pnpm build`
- `pnpm verify`

## 7. Phase B：修复 `@zhiqiran/course-config` 的类型与构建闭环

### 7.1 执行目标

- 消除 `course-config` 在 build 与 test 环境中对 `ServerRuntime` 类型解析不一致的问题
- 保证 `course-config` 作为正式包可独立构建、测试和发布

### 7.2 问题定位

- `course-config` 的 `teaching-state-machine.ts` 直接使用 `serverRuntime.sessionStore`、`eventBus`、`auditLogger`
- `server-core` 的公开类型已调整为 `TeachingRuntimeRecordSource` 的正式 alias，源码与 `dist` 声明产物保持一致
- `course-config` 的 `build` 仍通过 `tsconfig.build.json` 指向 `@zhiqiran/server-core/dist/index.d.ts`，`test` 继续通过根级 `vitest.config.ts` 使用源码 alias 联调
- 当前已完成 build/test 两条链路的类型闭环，正式发布路径可用

### 7.3 任务清单

- [x] 明确 `ServerRuntime` 继续作为 `TeachingRuntimeRecordSource` 的正式别名保留
- [x] 检查 `@zhiqiran/server-core` 的 `dist` 类型产物与源码公开类型一致
- [x] 检查 `course-config/tsconfig.build.json` 中 `@zhiqiran/server-core` 的路径映射正确指向稳定产物
- [x] 统一 `build` 与 `test` 使用的类型解析路径，确保两条链路对 `ServerRuntime` 的字段可见性一致
- [x] 为 `course-config` 补充构建级回归说明，覆盖 `TeachingStateMachine` 对 `ServerRuntime` 的使用
- [x] 在 `course-config` README 中补充 compatibility facade 与 `@zhiqiran/runtime-session` 的边界说明

### 7.4 验收标准

- [x] `pnpm --filter @zhiqiran/course-config build` 通过
- [x] `pnpm --filter @zhiqiran/course-config test` 通过
- [x] `TeachingStateMachine` 的正式类型引用在 build/test 下保持一致
- [x] `course-config` README 或相关接入文档完成同步更新

### 7.5 验收命令

- `pnpm --filter @zhiqiran/course-config build`
- `pnpm --filter @zhiqiran/course-config test`

## 8. Phase C：迁移 `zhiqiran-packages` 遗留业务包

### 8.1 执行目标

- 把旧仓中仍独占的数学/渲染能力迁移到 `zhiqiran-components`
- 让 `zhiqiran-packages` 不再保留任何正式业务包

### 8.2 待迁移包

| 旧包 | 当前目录 | 目标目录 | 当前状态 |
| --- | --- | --- | --- |
| `@zhiqiran/canvas-core` | `zhiqiran-packages/zhiqiran-math/canvas-core` | `zhiqiran-components/packages/rendering/canvas-core` | 已迁移 |
| `@zhiqiran/function-algebra` | `zhiqiran-packages/zhiqiran-math/function-algebra` | `zhiqiran-components/packages/math/function-algebra` | 已迁移 |
| `@zhiqiran/geometry-lab` | `zhiqiran-packages/zhiqiran-math/geometry-lab` | `zhiqiran-components/packages/math/geometry-lab` | 已迁移 |
| `@zhiqiran/renderer-svg` | `zhiqiran-packages/zhiqiran-math/renderer-svg` | `zhiqiran-components/packages/rendering/renderer-svg` | 已迁移 |

### 8.3 任务清单

- [x] 为 `canvas-core` 建立正式包目录、README、构建配置、测试入口、对外导出
- [x] 为 `function-algebra` 建立正式包目录，并迁移函数绘图、方程板、积分板、统计板等公开组件
- [x] 为 `geometry-lab` 建立正式包目录，并迁移几何板、点集、三角形、圆、多边形等公开组件
- [x] 评估 `renderer-svg` 是否仍需要保留为独立发布包，若需要则迁移，若不需要则明确废弃策略
- [x] 把旧仓中的协议依赖、shared type 依赖统一切换为新仓正式包入口
- [x] 更新 `docs/release/release-manifest.json` 或对应制品清单，纳入新迁移包

### 8.4 验收标准

- [x] 新仓存在上述 4 个目标包的正式目录与 `package.json`
- [x] 旧仓对这些能力的直接使用可以在新仓找到等价替代
- [x] 每个迁移包至少具备 `build / test / lint` 基本脚本
- [x] 对外导出只经由正式包入口，不再依赖旧仓源码路径

### 8.5 验收命令

- `pnpm --filter @zhiqiran/canvas-core build`
- `pnpm --filter @zhiqiran/function-algebra build`
- `pnpm --filter @zhiqiran/geometry-lab build`
- `pnpm --filter @zhiqiran/renderer-svg build`
- `pnpm --filter @zhiqiran/canvas-core test`
- `pnpm --filter @zhiqiran/function-algebra test`
- `pnpm --filter @zhiqiran/geometry-lab test`
- `pnpm --filter @zhiqiran/renderer-svg test`

## 9. Phase D：切换 demo / playground / 消费链路

### 9.1 执行目标

- 把旧 Demo 对旧仓残留包的依赖切换到新仓正式包
- 确保新旧消费路径都只经由 `shared + components` 正式出口

### 9.2 当前问题

- `zhiqiran-packages/Demo/playground/package.json` 已切换为通过新仓正式包路径消费 `@zhiqiran/canvas-core`、`@zhiqiran/function-algebra`、`@zhiqiran/geometry-lab`
- 新仓已补充 `@zhiqiran/demo-playground`，统一承接 `Section5/6/7` 的画布、函数、几何三类联调场景

### 9.3 任务清单

- [x] 梳理 `zhiqiran-packages/Demo/playground` 中对旧包的直接 import
- [x] 在 `zhiqiran-components/demos` 中建立等价示例，或把旧 Demo 切换到新包
- [x] 确保 `Section5/6/7` 的能力全部可由新仓正式包提供
- [x] 移除旧 Demo 对旧数学/渲染包的 `workspace:*` 依赖
- [x] 更新消费接入文档，明确联调样例应基于 `zhiqiran-components/demos` 或正式包

### 9.4 验收标准

- [x] 旧 Demo 不再直接依赖旧仓残留业务包
- [x] 新 Demo / playground 可完整覆盖画布、函数、几何三个场景
- [x] fixture、命令回放、失败路径在新 demo 中仍可复现

### 9.5 验收命令

- `pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`
- `pnpm --filter @zhiqiran/demo-playground build`

## 10. Phase E：最终回归与旧仓移除判定

### 10.1 执行目标

- 通过完整回归确认迁移整改闭环
- 给出 `zhiqiran-packages` 是否允许完全移除的正式结论

### 10.2 任务清单

- [x] 复跑 `zhiqiran-shared` 的 `ai-command-gateway / observability / runtime-session` build/test
- [x] 复跑 `zhiqiran-components` 的 `runtime-core / ai-gateway / server-core / component-kit / course-config` build/test
- [x] 复跑 `playground` 回归
- [x] 核查旧仓脚本 `packages:verify` 中的 deferred 清单是否已清空或仅剩明确允许保留的非业务项
- [x] 核查旧仓 README、迁移文档、接入文档是否已同步到最终状态
- [x] 输出最终移除判定记录

### 10.3 总体验收命令

- `pnpm --filter @zhiqiran/ai-command-gateway build`
- `pnpm --filter @zhiqiran/ai-command-gateway test`
- `pnpm --filter @zhiqiran/observability build`
- `pnpm --filter @zhiqiran/observability test`
- `pnpm --filter @zhiqiran/runtime-session build`
- `pnpm --filter @zhiqiran/runtime-session test`
- `pnpm build`
- `pnpm verify`
- `pnpm --filter @zhiqiran/course-config build`
- `pnpm --filter @zhiqiran/course-config test`
- `pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`
- `pnpm packages:verify`

## 11. `zhiqiran-packages` 完全移除判定条件

只有同时满足以下条件，才允许判定 `zhiqiran-packages` 可完全移除：

- [x] `zhiqiran-shared` 是唯一正式 AI 指令治理底座
- [x] `zhiqiran-components` 根级 `pnpm build` 和 `pnpm verify` 全通过
- [x] `@zhiqiran/course-config` 及相关正式包均可独立构建、测试
- [x] `canvas-core`、`function-algebra`、`geometry-lab`、`renderer-svg` 已迁入新仓或明确废弃
- [x] 旧 Demo / playground 不再依赖旧仓正式业务包
- [x] `zhiqiran-packages/scripts/verify-package-matrix.mjs` 中不再存在承接正式业务能力的 deferred 包
- [x] README、迁移文档、接入文档、发布清单全部更新完毕

若任一条件未满足，则结论应维持为：

- `zhiqiran-packages` 暂不具备完全移除条件

### 11.1 Phase E 回归记录与最终结论

- 回归通过：`pnpm --filter @zhiqiran/ai-command-gateway build`
- 回归通过：`pnpm --filter @zhiqiran/ai-command-gateway test`
- 回归通过：`pnpm --filter @zhiqiran/observability build`
- 回归通过：`pnpm --filter @zhiqiran/observability test`
- 回归通过：`pnpm --filter @zhiqiran/runtime-session build`
- 回归通过：`pnpm --filter @zhiqiran/runtime-session test`
- 回归通过：`pnpm build`
- 回归通过：`pnpm verify`
- 回归通过：`pnpm --filter @zhiqiran/course-config build`
- 回归通过：`pnpm --filter @zhiqiran/course-config test`
- 回归通过：`pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`
- 回归通过：`pnpm packages:verify`
- 复核结果：`zhiqiran-packages/scripts/verify-package-matrix.mjs` 已同步为最终状态，当前仅保留 `@zhiqiran/demo-playground` 作为旧仓可构建兼容壳层，原 15 个业务包已改列为 retired 迁移记录，不再计入 deferred 清单
- 最终结论：当前回归、消费链路、发布清单与包矩阵脚本均已收口完成，`zhiqiran-packages` 已具备完全移除条件

## 12. 建议执行顺序

1. 先完成 Phase A，解决根级构建失败
2. 再完成 Phase B，修复 `course-config` 构建闭环
3. 然后推进 Phase C，把旧仓独占业务包迁移到新仓
4. 再完成 Phase D，切换 demo / playground 与消费链路
5. 最后执行 Phase E，统一回归并输出移除结论

## 13. 建议交付物

每个阶段完成后，至少同步以下交付物：

- 代码变更
- 阶段性验收命令结果
- 更新后的 README / docs
- 风险与回滚说明
- 是否允许进入下一阶段的结论
