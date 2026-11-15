# L1-I02 联调与首批发布资料索引

> **历史执行归档。** 2026-11-15 已取消线下教学与资料交付发布。下文原任务状态及候选回执维持当时结论。L1 退出当前执行依赖，线上准入以[现行实施计划](../ZhiqiranXYZ学习应用开发实施计划.md#online-scope)为准。

任务状态以[实施计划](../ZhiqiranXYZ学习应用开发实施计划.md#task-l1-i02)为准。首批开放范围及验收边界见[发布清单](../release/first-batch.md#l1-document-scope)。

| 事项 | 已归档结果 | 继续验收所需输入 |
| --- | --- | --- |
| L1-I02-01 | `23f1dfd` 两项正式 I 断言及清理复核通过。任务为 `DONE / PASS_I`。 | 回执适用于原候选、SQL 计划和窗口。[登记](./l1-i02-01/registration.json) · [实测与清理](../execution/learn/L1-I02-01/attempt-10/report.md) |
| L1-I02-02 · RV04 / RV06 / RV07 | RV06 补齐了非生产 RDS 的两种事务顺序及 OSS 保留、删除和终态。RV04 换源交付与 RV07 关闭预览在 `c9ea5a6` 上分别为 `PASS_I_SLICE`。历史 A 批及 N-C 失败按原范围保留。 | 实际首批候选和材料仍需独立审批。ECS 首次部署适用证据待补，在线转换与 D1-0 后置。[RV06 复验](../execution/learn/L1-I02-02/attempt-18/report.md) · [RV04 / RV07 结果](./l1-i02-02/document-boundaries/README.md) · [ECS 安排](./l1-i02-02/ecs-integration-plan.md) |
| L1-I02-02 · RV01 / RV02 | `f43602a` 通过 26 项定向 F 测试并取得切片 F Gate。本地两条受限页面直达和历史返回为 403，BFCache 实际恢复 0/2。恢复页泄漏断言及正式 RV01/RV02 均为 `NOT_RUN`。 | 需要隔离 HTTPS、真实测试 SSO、目标浏览器驱动及独立准入和时窗。[准入登记](./l1-i02-02/README.md#rv01rv02-本地收口与正式准入) · [本地复核](../execution/learn/L1-I02-02/attempt-39/report.md) |
| L1-I02-03 | D16 岩汀谷非生产交付、ZIP 及撤权按登记范围通过。首批最小清单 v1 的 36 件、44 条用途和 14 组拟发放成员已冻结，离线验证仍拒绝当前正式放行。 | 分发许可、实际班级与课次以及目标独立审批待补。首批实际发放为 `NOT_RUN`。[D16 适用范围](../execution/learn/L1-I02-03/d16-acceptance-and-gate-inputs.md) · [最小清单](./l1-i02-03/first-batch-minimum-v1/README.md) · [离线回执](../execution/learn/L1-I02-03/attempt-12/receipt.json) |

L1-I02 保持 `IN_PROGRESS`，L1-G-I 保持 `NOT_RUN / NOT_ASSESSED`。ECS 部署、首批实际发放及后续验收分别按获准范围登记。

## 原始路径与复核

- 仓库保留计划、准入说明、各轮结果、适用的机器回执和材料摘要。历史回执、冻结清单及被摘要引用的文档保留原字节，因此其中的路径可能指向对应轮次的本地归档。
- 原始日志、候选 Git bundle、受限教材及源稿、教师材料、ZIP、证书、外部签认资料与含具体云资源标识的登记保留在原工作区。带「归档」的路径相对于引用它的文档。核对原件时用回执或清单的 SHA-256 对照。
- RV01/RV02 的冻结校验使用独立候选检出及已登记构建产物。最小清单的离线准入复验还需要逐件材料及签认附件。仅持有仓库副本时，可以核对规则和已归档回执。完整复验须从原归档读取对应输入。
