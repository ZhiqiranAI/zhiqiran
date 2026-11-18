# L2-G-F 复审 · Tool 线上准入

2026-11-17（北京时间），候选 `5217cf0bfd47f9a296ab4d0ff6d874a5ba8beb88` 的 L2-G-F 复审 **PASS / READY（仅 F）**。本地复审未发现阻断此阶段的新增问题。真实 L2-I01 准入仍为 `BLOCKED`，真实联调 `NOT_RUN`，独立人工 Gate 签认 `NOT_RUN`。 [本轮 Gate](./gate.json) · [00ae01c 历史 Gate](../attempt-05/gate.json)

## 改动和准入复审

修复提交的父提交为 `00ae01c427b250fb1481cb51d19f34f50384760e`。提交仅含两处 Tool 准入函数、两份回归、三个现行移交模板和适配器说明。Learn 代码和 Learn/Tool SQL 无差异。

| 路径 | I | P | RELEASE |
| --- | --- | --- | --- |
| Tool 独立准入 | `L2-G-F` | `L2-G-I` | 独立入口仍按原注册阶段限制 |
| 受控提示词候选 B | `L2-G-F` | `L2-G-I` | `L2-G-P` |

对应 L2 Gate 须同候选并为 `PASS`。复验缺 Gate、错误阶段 Gate、仅有旧 L1 发布回执、同阶段失败或跨 SHA 均被拒绝。显式外部授权、准入摘要、来源和阶段绑定继续生效。独立入口还核验已登记真实测试集合，受控候选 B 继续核验 profile、构建/制品与读取契约。P 和 RELEASE 的准入分支使用本地合成 Gate 测试。 [Tool 准入回执](./tool-admission-check.json) · [本地复核脚本](./recheck-tool-admission.mjs)

## 同 SHA 冻结和验证

- 从干净的 `5217cf0` 检出运行 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08`。20 条子命令通过，921 项测试通过。Learn 604、Tool 267、WWW 21、API 21、共享包 8。两组 Tool 准入相关测试文件共 25 项通过。构建、本机 HTTP、跨应用浏览器、引擎持久升级/回退和提示词对比均有本次回执。部署检查为 `PASS_STATIC_ONLY`。 [F 回执](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-17T03-24-01.055Z-1baab22b-5c7a-459c-aa04-2626ffde12b3/receipt.json)
- 复核 1,055 项候选输入、679 项 runner 输入、562 条历史断言映射、两项 L2-GF-001 复验及 8 份补充回执。295 个本地构建文件按冻结清单核对并归档。候选清单 SHA-256 为 `4e65524b43b27ab642e15d1c3f4d37b5c4901e74d90ebd2dab6f20a4e4ea1939`，verificationId 为 `aac08284-2d83-4bb3-94a2-a84225be3f7f`。 [候选清单](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-17T03-24-01.055Z-1baab22b-5c7a-459c-aa04-2626ffde12b3/candidate.json) · [证据核对](./f-evidence-check.json) · [本地制品归档](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-17T03-24-01.055Z-1baab22b-5c7a-459c-aa04-2626ffde12b3/local-builds.tar.gz)
- Learn 的同 SHA 准入证据可解析，旧 Gate、缺目标及未获批草案均被拒绝。七项真实 I01 断言保留登记。空库、混合 047 库、线上原件审批与 GET/HEAD/Range 和撤销均有本地回归。旧权限脚本两份复放均以 `42883` 被拒绝，24 个退役 RPC 未恢复，线上下载、预览和转换权限有效。 [I01 边界](./i01-boundary-check.json) · [旧授权回放](./rollback-check.json)

## 独立 F09 回执

干净检出首次 F09 缺少已安装的跨工作区依赖。补齐离线依赖后，267 项测试和类型检查、构建、HTTP、持久进程恢复等八条子命令均通过，但独立 F09 汇总为 `FAIL`，报 `OMITTED_DUPLICATE_OR_UNREGISTERED_ASSERTIONS`。汇总器仅登记了 246 项，拒绝 21 项已通过用例，其中含 20 条 QA 质量用例和一条 L2-F08 准入用例。与 `00ae01c` 的冻结报告比对，断言清单和未登记项完全相同。该故障保留为独立 F09 问题。完整 L2-F08 已按自身清单通过验证并冻结。 [独立 F09 对比与原回执](./standalone-f09-check.json)

## 未验证项

独立 Tool 的真实 I/P 仍无可执行的真实测试套件回执。受控候选 B 的真实 Worker 启动、供应商模型、原生 RDS/OSS/SSO、真实迁移/恢复、目标容器镜像与部署、性能、真实 I01、推送和发布均未执行。新 SHA 的真实准入仍需绑定实际隔离目标、逐项授权和交付证据。以前候选的人工测试确认按原范围保留。
