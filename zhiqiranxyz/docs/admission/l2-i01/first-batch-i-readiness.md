# 首批 L2 真实联调准入与验收登记

> 2026-11-27 专用双测试库隔离要求已取消，现有开发 RDS 进入部署准备。后续以实际数据库连接、既有库基线与应用权限取证。 [历史部署准备](../../execution/learn/L2-I01/attempt-04/report.md)

2026-11-24（Asia/Shanghai），核对工作区 `835989b7bed7d2f11f2a4d053ec4e44174991e8c`。**真实联调准入 `BLOCKED`。I01、I02 的目标实测及 L2-G-I 均为 `NOT_RUN`，本轮未提交 L2-G-I。** 平台范围为获准的非 ADP 课程、获准原件及两项独立工具。收款关闭，ADP 服务端保持封闭。[首批发布清单](../../release/first-batch.md)

## 候选与授权

- 最新归档 L2-G-F 的候选为 `cfec82f24230351e6236d9a36e35c17a153f0bf2`，结果 `PASS / READY`，950 项受控断言。已复算候选、F 回执及其提交中的发布清单摘要，三者与归档记录一致。现工作区有后续 Tool 源码提交和首批清单变动，这份 F 回执仍绑定于 `cfec82f`。若使用当前版本，须冻结实际目标候选和新范围后取得相应 F Gate。[归档 Gate](../../execution/learn/L2-G-F/attempt-08/gate.json) · [冻结候选](../../execution/learn/L2-G-F/attempt-08/candidate.json)
- 仓库已有目标草案及 8 项正式操作授权，8 项均为 `NOT_GRANTED`，草案绑定更早的 `00ae01c`。保留旧目标的只读预检和人工通过确认。现有记录缺少与本候选匹配的目标授权、实际制品和逐项实测回执。I01/I02 旧开发回执仍各自属于 `50feee5` 的本地验证。[授权草案](./authorization-request.json) · [人工确认及原始记录缺项](./manual-test-confirmation.md) · [I01 开发回执](../../execution/learn/L2-G-F/attempt-07/development/receipt.json) · [I02 本地回执](../../execution/learn/L2-I02/attempt-02/receipt.json)
- 离线运行 I01 准入命令返回 `FAIL_CLOSED / MISSING_ADMISSION`，未加载目标配置或访问目标服务。现有 Learn runner 注册了 I01 的 7 项断言，I02 整包及三个子任务均返回 `MISSING_STAGE_ASSERTIONS`。后续需为 I02 落实获准目标上的执行入口，或归档各组按同候选和同环境执行的独立证据。[准入校验](../../../apps/learn/scripts/real-admission.mjs) · [实际断言注册](../../../apps/learn/scripts/stage-policy.mjs)

## 平台联调登记

| 工作项 | 目标状态 | 已有旁证及待验证项 |
| --- | --- | --- |
| 阿里云基础服务 | **PASS（人工验收）** | ECS、RDS、OSS、RAM／STS 和百炼等基础能力直接引用用户签收。 [基础服务验收](../aliyun-foundation-acceptance.md) |
| I01 环境、HTTPS 与 SSO | `NOT_RUN` | 固定获准隔离环境、制品及配置摘要、HTTPS Origin 和两个专用身份。验证登录回跳、跨站会话、注销后的 Web/API/媒体拒绝及跨账号隔离。 |
| I01 Learn/Tool 数据库应用接入 | `NOT_RUN` | 核对两应用的目标连接配置、既有库基线、低权限角色及适用前向 SQL。后续迁移按授权逐项留痕，核对当前课程与历史审批保留、旧业务及旧作业权限不复活。 |
| I01 获准原件取流与访问边界 | `NOT_RUN` | 绑定应用工作负载身份及获准 Bucket、前缀和对象。核对对象字节数及 SHA-256、当前许可取流与跨范围拒绝。 |
| I01 Web、Worker 与转换器 | `NOT_RUN` | 绑定获准的实际部署单元和镜像。核对 Learn 后台任务、隔离转换器、Tool Worker 领用与结果，以及启停、健康探测和运行权限。 |
| I02-01 非 ADP 课程与获准独立原件 | `NOT_RUN` | 归档 F 候选中正式内容及受众登记均为 0。本地合成课验证阅读和锁定分支。目标上登记获准用于测试的样课、原件、角色账号及权益期，再用受限账号复测学习、续学、提交、反馈、成果和复测，以及原件 GET/HEAD/Range、换源和撤销。 |
| I02-01 无商户凭据时的平台运行 | `NOT_RUN` | 本轮本地 6 项定向断言通过。生产配置校验接受无商户字段的合成配置。回归覆盖模拟收银关闭、正式渠道适配校验和数据库运行角色拒绝模拟流水、公开节可读、未购付费节锁定和 ADP 封闭。仍待在获准目标验证真实启动及相同行为。 |
| I02-02 提示词工作坊 | `NOT_RUN` | 固定集 20 例和 4 个 A/B 的字节与归档候选一致。真实模型测试需执行 20×3，至少 54/60 可用，全部保留变量及硬约束，另完成至少 4 个实际 A/B。保留原始响应、判据、实际模型版本和配置。[固定质量集](../../../apps/tool/quality/README.md) |
| I02-02 资料问答实验台 | `NOT_RUN` | 固定 20 例字节与归档候选一致。真实测试按 20×3 执行，可回答至少 27/30，资料不足、冲突、越权合计 30/30。核对真实来源、引用、持久结果与越权零派发。[固定案例说明](../../../apps/tool/acceptance/document-qa-quality.md) |
| I02-02 费用与 I02-03 撤权、恢复 | `NOT_RUN` | 旧本地回执有替身账本、重启、晚响应及撤权证据。目标上按真实价格和供应商凭证核对实际用量、费用、额度及未知占用，实测计划内停机与 Worker 重启、可兼容回退、撤权后旧链接及旧委托拒绝、未知结果不自动重发、重复凭证仅入账一次。 |

## 渠道单独登记

| 渠道 | 首发目标配置 | 真实渠道联调 |
| --- | --- | --- |
| 支付宝 | 商户凭据缺省，收款关闭。目标待验证。 | 待渠道审核，`NOT_RUN`。已有 AC-PAY-01/02 模拟证据。平台上线并获批后按实际商户订单、通知、查单及实账留证。 |
| 微信支付 | 商户凭据缺省，收款关闭。目标待验证。 | 待渠道审核，`NOT_RUN`。已有受控跨渠道记录。平台上线并获批后单独验证交易、通知、查单、权益及对账。 |

平台 L2-G-I 的支付项核对收款关闭时的平台行为。正式渠道结果在上线后的渠道回执登记。[首发与渠道启用规则](../../release/first-batch.md#平台首发与上线后的收款启用)

## 本地复跑与交接

在 `apps/learn` 使用 Node v24.22.1。以下首条命令为离线准入检查，当前预期退出 1 并返回 `MISSING_ADMISSION`。第二条测试只选择 6 个本地断言。

```sh
env -i PATH="$PATH" LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --validate-only

mkdir -p .artifacts/i-readiness
LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 node --import ./scripts/fixture-guard.mjs \
  ./node_modules/vitest/vitest.mjs run --config vitest.config.ts \
  tests/runner.test.ts tests/course-orders.test.ts tests/online-course-reader.test.ts tests/first-batch.test.ts \
  -t 'validates a real production configuration locally|AC-PAY-01-FIXTURE|AC-PAY-02-PRODUCTION-FENCE|L20803-LESSON-DIRECTORY|L20803-LESSON-ACCESS|L20801-CLOSED' \
  --reporter=json --outputFile=.artifacts/i-readiness/2026-11-24-835989b-payment-fence.json
```

本轮测试报告 SHA-256 为 `c2191ca4458d12fe307837c22ac5ff0e96d844dd85e3a56c9153b7be502e2247`，6/6 通过。其余 21 个用例未选入本轮。无真实数据库、OSS、SSO、模型或支付调用。

下一项可复用的输入为已选联调候选 SHA 与对应 F Gate、获准隔离环境和操作授权引用、受限测试账号、目标样课及原件审批清单、获准模型配置和费用上限。首批适用 I01/I02 项均有同候选和同目标证据后再提交 L2-G-I。
