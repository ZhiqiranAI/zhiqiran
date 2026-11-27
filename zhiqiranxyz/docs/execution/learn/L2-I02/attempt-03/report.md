# L2-I02 准入核对与真实观测交接

2026-11-25（Asia/Shanghai）。候选 `b80397520477bf18463015dc94f112c019faa431` 的同 SHA G-F 为 `PASS / READY`，955/955 项通过。**I02 准入 `BLOCKED`，三组目标实测均为 `NOT_RUN`。** 同 SHA 的 I01 记录仍是构建前阻断，未签出 I02 所需的 `L2-I01 / DONE`。已核对候选干净，F Gate 引用的候选及回执摘要匹配，I01 构建前记录引用同一 Gate。历史 I02 本地回归绑定 `50feee5`。[同 SHA G-F](../../L2-G-F/attempt-09/gate.json) · [同 SHA I01 状态](../../L2-I01/attempt-01/report.md) · [历史 I02 本地回归](../attempt-02/receipt.json)

从候选的 `apps/learn` 分别执行整包及三个子任务的 `--validate-only`。四次均退出 1，返回 `FAIL_CLOSED / MISSING_ADMISSION`，未生成目标 runner 回执。整包注册 3 条真实观测断言，本轮实测 0/3。本次真实云、供应商调用为 0。[原始命令输出](./preflight.log) · [结构化准入和用量状态](./preflight-check.json)

## 三组真实观测待交接

| 组 | 本轮结果 | 获准目标应交的原始证据 |
| --- | --- | --- |
| I02-01 · `course` | `NOT_RUN`，无目标观测 | 用获准非 ADP 样课及独立测试身份记录匿名免费节可读、未购付费节锁定、已授权学员可读和续学。用同一学习者的标识关联提交、导师角色反馈、复测和成果导出，并记录另一账号的访问结果。私有原件记录 GET/HEAD/Range 响应，以及换源和撤销后访问旧授权的结果。留脱敏响应、测试身份及原件审批引用。 |
| I02-02 · `quality` | `NOT_RUN`，工作坊 0/60，真实 A/B 0/4，资料问答 0/60。质量分数未测。 | 工作坊 20 例各三次，至少 54/60 可用，变量、事实与硬约束全部保留。另做冻结清单的四组真实 A/B，记录两侧模型、参数和输出。资料问答 20 例各三次，可回答至少 27/30，资料不足、冲突和越权合计 30/30。归档请求与结果 ID、原始响应摘要、失败样本、评分依据、供应商用量和实际费用。 |
| I02-03 · `recovery` | `NOT_RUN`，费用、币种、账本与恢复结果未取得 | 绑定供应商交易与唯一账本入账，核对实际用量、金额、币种和重复凭证。归档 Worker 中断前后实例 ID、晚回包、未知状态自动重发次数、引用和旧委托撤权响应，以及兼容回退前后的运行组合和旧授权拒绝。保存原始日志、结果和失败原因。 |

已核对冻结候选的两套数据集字节和 SHA-256。工作坊 20 例与 4 个 A/B 都匹配，资料问答 20 例分为可回答 10、资料不足 4、冲突 3、越权拒绝 3。候选的正式内容和受众均为 0。收款关闭、模拟支付禁用和 ADP 服务端封闭是本次目标执行边界，运行状态随目标观测留证，当前实测 `NOT_RUN`。[固定输入摘要](./preflight-check.json) · [冻结首批范围](../../L2-G-F/attempt-09/scope-and-sql.json)

## 准入和复核

接续所需为同 SHA、同目标的 `L2-I01 / DONE` 及原始执行证据，和对应 `I02_ADMISSION` 授权及安全访问引用。准入文件要绑定候选、目标、制品/配置/环境摘要、发布范围，与 `course/quality/recovery` 的操作范围及有效窗口。真实模型调用、撤权、Worker 中断重启和回退使用获准的动作、资源和费用上限。

先在有效授权窗口执行第一条。目标采集完成后将真实观测以 `stageEvidence` 引用，使用第二条复核绑定、摘要和内容。续学过程、兼容回退和支付/ADP 边界的实际证据随本轮附档，供复核人核对对应业务结果。[I02 证据格式](../../../../../apps/learn/docs/online-stage-verification.md) · [断言实现](../../../../../apps/learn/scripts/online-stage-evidence.mjs)

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02 \
  --admission "$I02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02 \
  --admission "$I02_ADMISSION"
```
