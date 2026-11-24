# 提示词工作坊固定版本链接复验

2026-11-24，源码 `c7feb1c9ad5fac10e8aa46e242d5fa19f941a065`，验证 ID `e3dd47ff-6be1-42a3-ba09-f5d1eca94467`。在工作坊只修复本轮已复现的一项问题。

## 复现与修复

在 Chromium 以测试账号打开私有提示词的 v1 固定地址，保存修订。修复前页面显示 v2，地址中的 `version` 仍是 v1 的 ID，浏览器测试在比较地址与服务端保存结果时退出 1。刷新会按地址重新读取 v1。复现命令是 `node scripts/run.mjs test:assets-browser`，使用修复前的 Web 构建和新增的链接断言。

确认保存成功后，工作坊用服务端返回的版本 ID 同步地址和选中状态，手工选版复用同一逻辑。浏览器实测保存 v2、刷新、导出 v2，随后制造 CAS 冲突，确认地址仍为 v2，保留草稿，再从 v2 分支并刷新到提交的 v4。原 v1 固定链接仍能打开 v1。v4 固定链接经账号二的登录回跳保留，账号二查询该版本返回 404。原账号删除并恢复资产后可重开同一 v4 链接，旧下游运行保持不可访问。浏览器共 7 组检查，2 次本地合成模型请求均来自优化和迭代。[版本选择与保存](../../../../../apps/tool/src/prompt-library.tsx#L268) · [回归脚本](../../../../../apps/tool/scripts/assets-browser.mjs#L214) · [本轮浏览器回执](./assets-browser.json)

## 既有能力及本轮回归

| 能力 | 现有代码 | 历史回执与本轮结果 |
| --- | --- | --- |
| 固定引擎 | [固定核心加载](../../../../../packages/prompt-optimizer-adapter/src/core.server.mjs) · [执行引擎控制](../../../../../apps/tool/src/server/engine-control.server.ts) | [F10 整包回执](../../L2-F10-03/attempt-01/receipt.json)。本轮复现 A/B 固定核心产物并加载，七阶段升级、重启、回退通过。 |
| 输入与变量 | [输入规则](../../../../../packages/prompt-optimizer-adapter/src/input-policy.ts) · [工作坊服务端校验](../../../../../apps/tool/src/server/workshop.server.ts) | [F11-01 回执](../../L2-F11-01/attempt-01/receipt.json)。本轮回归 Unicode 输入、变量、上下文预算及优化和迭代，工作坊浏览器 6 组检查通过。 |
| 同条件 A/B | [工作坊试跑](../../../../../apps/tool/src/comparison-trial.tsx) · [服务端组装](../../../../../packages/prompt-optimizer-adapter/src/comparison.server.ts) | [F11-02 回执](../../L2-F11-02/attempt-01/receipt.json)。本轮浏览器 6 组检查及三阶段重启通过，覆盖固定条件、部分结果与原运行查询。 |
| 不可变版本、私有资产与恢复 | [资产详情和版本入口](../../../../../apps/tool/src/prompt-library.tsx) · [资产持久与生命周期](../../../../../apps/tool/src/server/prompt-assets.server.ts) | [F11-03 原回执](../attempt-01/receipt.json)。本轮浏览器 7 组检查与资产五阶段升级、重启、回退通过。 |

在 `apps/tool` 使用 Node v24.22.1 复跑。

```sh
node scripts/verify.mjs F --task L2-F11
```

`PASS_F_CONTROLLED`，267/267 测试通过，共 19 个文件，16 个子命令全部退出 0。源码逐字节绑定已提交输入，生成 `FROZEN_F11_CONTROLLED_CANDIDATE_ONLY`。回执中的 `dirty: true` 来自工作区原有文档改动。真实云与真实模型调用均为 0，真实质量评测、新源码的 L2-G-F、I、P 和正式发布均为 `NOT_RUN`。[本轮原始回执](./receipt.json)

原始报告、冻结候选及同轮分项回执留在 `apps/tool/.artifacts/verify/2026-11-24T12-14-51.204Z-e3dd47ff-6be1-42a3-ba09-f5d1eca94467/`。
