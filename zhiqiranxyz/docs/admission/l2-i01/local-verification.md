# L2-I01 本地验证记录

2026-11-16（Asia/Shanghai），在 `26ce8d4223895f50e14c7656ee5721ef60d710e9` 基础上的工作区验证为 **PASS_LOCAL_PREPARATION**。真实准入 `BLOCKED`，真实 I01 `NOT_RUN`。本轮没有签发准入文件或新 Gate。

| 检查 | 本地结果 |
| --- | --- |
| Learn 类型与完整受控回归 | 类型检查通过，604 项通过，71 个文件。 |
| Learn I01/runner/交付定向复验 | 最终工作区 25 项通过，3 个文件。验证 7 条具名 I01 断言及整包/子任务登记，缺、跳过、重复断言拒绝。无准入和 fixture 直启均在访问目标前拒绝。 |
| 合成目标和执行证据 | prebuild 校验接受具备所需字段的合成审批，拒绝超窗、候选不符、执行证据缺失、证据改动、049 内容错误、目标或 DB 指纹不符。L2 空库和既有目标均通过合成策略，陈旧 schema 摘要被拒绝。L3 继续要求 L2-RELEASE 的祖先与摘要。 |
| I01 HTTPS 探测逻辑 | 注入传输验证正常 HTTPS/SSO 路径、拒绝 fixture 入口、GET/HEAD/Range 字节一致与权限拒绝、错 Origin 与跨应用注销。没有访问远端测试域名。 |
| Tool | 类型检查通过，267 项测试通过，19 个文件。Web、Worker 构建产物生成，本机 HTTP/Chromium 冒烟通过，Web 停止后独立 Worker 完成 1 项受控探测。外部请求、模型调用、真实云调用均为 0。 |
| 交付静态检查 | Learn 为 `PASS_STATIC_ONLY`，Tool 为 `PASS_STATIC_CONFIGURATION_ONLY`。Flow 禁用，Tool 构建配方要求审定的 Node 24.22.1 基础镜像摘要，两个镜像目标分别注册。 |

## 可复验命令

在 `apps/learn` 运行：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/deployment-check.mjs
node --import ./scripts/fixture-guard.mjs "$(node -p 'require.resolve("vitest/package.json").replace("package.json","vitest.mjs")')" run --config vitest.config.ts tests/i01-local.test.ts tests/runner.test.ts tests/delivery.test.ts
```

在 `apps/tool` 运行：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/deployment-check.mjs
node scripts/run.mjs test:smoke
```

Learn 的 PDF 预览回归在本机使用合成文件和隔离渲染，执行监测需要宿主 `/bin/ps`。Tool Chromium 冒烟和 Worker 探测使用 loopback 及 fixture。

## 准入结论

当前执行文件是在原 F Gate 之后新增或修改，须提交并经过同候选 F 冻结与复审。隔离资源真实标识、角色、审批者、执行窗口及制品摘要均未登记。本轮仅有本地证据，镜像构建、实际交付、应用目标联调及迁移回退的当轮状态为 `NOT_RUN`。后续阿里云基础服务沿用 **PASS（人工验收）**。 [基础服务验收](../aliyun-foundation-acceptance.md) · [隔离目标与执行输入](./README.md) · [待授权项](./authorization-request.json)
