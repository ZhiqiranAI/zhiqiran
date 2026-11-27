# L2-I01 构建前准入与同候选交接

2026-11-25（Asia/Shanghai）。候选 `b80397520477bf18463015dc94f112c019faa431` 的 I01 准入为 **`BLOCKED`**，目标实测为 **`NOT_RUN`**。在干净候选检出的 `apps/learn` 执行构建前检查，退出 1，返回 `FAIL_CLOSED / MISSING_ADMISSION`，`receiptDirectory` 为 `null`。真实云调用为 0。[实际命令和输出](./prebuild.log) · [结构化核对记录](./prebuild-check.json)

## 已绑定的来源

- 同 SHA L2-G-F 为 `PASS / READY`，955/955 项受控断言通过。本轮复算 Gate 所引用的候选、F08 回执和原始断言矩阵摘要，均匹配。首批清单摘要及 65/65 个 SQL 源文件字节同候选匹配。内容仍为 `FIXTURE_ONLY`，正式内容和受众均为空。[同 SHA Gate](../../L2-G-F/attempt-09/gate.json) · [清单和 SQL 摘要](../../L2-G-F/attempt-09/scope-and-sql.json)
- 现有 `i01Target` 和授权草案绑定旧候选 `00ae01c`，状态为 `DRAFT_NOT_AUTHORIZED`。八项动作均为 `NOT_GRANTED`，W2/W3/W4 起止时间未确认。旧人工测试汇总待回填实际目标、制品和逐项原始证据。[目标草案](../../../../admission/l2-i01/i01-target-draft.json) · [授权草案](../../../../admission/l2-i01/authorization-request.json) · [人工确认](../../../../admission/l2-i01/manual-test-confirmation.md)
- 当前隔离环境、配置、制品摘要和运行单元映射待交接。旧共享 RDS 记录为 `NO_GO_SHARED_INSTANCE`，独立 RDS 开通确认待同实际资产和安全连接引用绑定。[目标与授权清单](../../../../admission/l2-i01/first-batch-target-checklist.md)

## 目标执行登记

| 工作 | 本轮实绩 | 待补输入或回执 |
| --- | --- | --- |
| 构建、私有仓登记与部署 | `NOT_RUN` | 平台运维提供隔离目标和交付入口、各动作窗口与审批。获准后归档运行单、不可变镜像/站点摘要和六单元组合。 |
| 双库低权限与 SQL | `NOT_RUN` | DBA 提供 Learn/Tool 的实际基线、TLS/CA、只读与迁移身份、获准文件及摘要。归档迁移前后 schema/ACL、当前权限和退役围栏。 |
| HTTPS、SSO 回跳与注销 | `NOT_RUN` | 身份负责人提交四个隔离 HTTPS Origin、两名专用用户和仅限指定测试会话的注销批准。 |
| 私有 OSS 原件 | `NOT_RUN` | 原件负责人提交审批及对象绑定、期限、用途、指纹和短期身份。归档 GET/HEAD/Range 及受限身份结果。 |
| Worker、转换器和旧作业停切 | `NOT_RUN` | 平台运维提供各运行单元健康、租约、转换隔离和实际停切回执。绑定 `post-deploy` 与六单元制品、配置和环境。 |
| 无商户凭据、关模拟支付、ADP 封闭 | `NOT_RUN` | 在同目标实际启动，记录无商户配置下的健康、模拟入口拒绝、未购付费节锁定及 ADP 服务端拒绝。与 I01 目标证据一并归档。 |
| 正式 I01 runner | 0/7 项，`NOT_RUN` | 7 个具名断言已在候选注册。构建前准入通过并完成获准动作后，提供实际 `i01Execution` 并在对应配置下运行。 |

## 解锁输入与 I02 接续

由目标负责人提供绑定本 SHA 的受审准入文件及引用根，包含同 SHA G-F、批准的 `i01Target`、环境和配置摘要、实际目标与四个 Origin、双库基线和两个测试身份。批准正文包含操作者、审批人、允许动作与有效时窗。当前正式 runner 在构建前核对 `target-probe`、`readonly-sql` 和 `test-session-logout` 的有效授权。构建登记、显式 SQL、私有对象访问和隔离部署使用对应动作授权，连接与会话通过安全配置引用注入。[I01 目标校验器](../../../../../apps/learn/scripts/i01-policy.mjs) · [交付与操作边界](../../../../../apps/learn/deploy/delivery-runbook.md)

在同候选的 `apps/learn` 执行。首条在有效窗口核对构建前准入，预期结果为 `ADMISSION_VALIDATED_NOT_RUN`。第二条需要实际制品、迁移与部署证据及目标运行配置。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 \
  --admission "$I01_PREBUILD_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real TOOL_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 \
  --admission "$I01_ADMISSION"
```

I02 的前置回执 **尚未签发**。待 I01 实测并取得 `PASS_I` 后，归档其原始回执、测试与部署证据，将经复核的 `L2-I01` / `DONE` 记录绑定同一候选 SHA、`imageDigest`、`environmentDigest`、`configDigest` 及原始回执摘要。I02 用该记录及其文件摘要作为前置证据引用。[I02 准入与证据格式](../../../../../apps/learn/docs/online-stage-verification.md)
