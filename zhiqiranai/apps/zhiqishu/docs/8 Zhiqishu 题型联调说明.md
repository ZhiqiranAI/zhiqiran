# 8 Zhiqishu 题型联调说明

## 目标

在 `zhiqishu` 消费工程中直接接入 `@zhiqiran/question-playground`，复用正式题型组件、统一协议与评分基础设施，验证多条题目作答链路可直接跑通。

说明：本文件仅描述题型联调范围与验证步骤，不承担知其数正式版 API 契约定义；接口与流式协议真相源统一以 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/4 Zhiqishu 接口与流式协议.md` 为准。

## 当前联调范围

- 路由：`/app/questions`
- 联调容器：`QuestionInteroperabilityPanel`
- 复用包：`@zhiqiran/question-playground`
- 默认联调 fixture：`numeric-input-basic`
- 第二条自动化联调 fixture：`formula-input-equivalence`
- 路由级回归测试：直接覆盖进入 `/app/questions` 的访问路径

## 验证步骤

1. 先在 `zhiqiran-components` 执行 `pnpm build`，确保消费的是正式包入口而不是源码 alias。
2. 进入 `zhiqishu` 的 `题型联调` 导航页。
3. 保持默认 preset `numeric-input-basic`。
4. 在题型预览区输入正确答案 `4` 并点击 `submit`。
5. 观察结果面板：
   - `sessionStatus` 变为 `correct`
   - `scoreResult.score` 为 `1`
   - 预览区出现“回答正确”
6. 切换到 preset `formula-input-equivalence`。
7. 依次点击 `y`、`+`、`x` 输入等价公式并点击 `submit`。
8. 再次观察结果面板：
   - `sessionStatus` 变为 `correct`
   - `scoreResult.score` 为 `1`
   - 预览区出现“公式等价”

## 接入约束

- `zhiqishu` 只通过 `@zhiqiran/question-playground` 等正式包入口消费
- 禁止在 `vite`、`vitest`、`tsconfig` 中继续把 `@zhiqiran/*` 指向 `zhiqiran-components/**/src`
- 如需验证最新组件实现，使用 `pnpm components:build` 或 `pnpm build:with-components`

## 可复用能力

- `Question Playground`：统一题型切换、JSON 编辑区、结果面板
- `question-engine`：尝试次数、揭示答案、反馈模型
- `scoring-engine`：数字题、公式题、选择题、数轴题、图形题评分策略
- `tests/fixtures/questions`：题型定义示例

## 后续扩展

- 将路由级回归测试继续扩展为“导航点击进入 + 直接地址进入”两条独立路径，分别覆盖入口链路与页面直达链路
- 把 `Question Playground` 状态与会话工作台数据结构打通，支持将题型作答结果附加到会话流中
