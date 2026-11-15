# L1-I02-02 A 批重跑与清理回执

2026-11-11，北京时间。用户授权候选 `69d028d` 按冻结计划 `d4643ff9` 重跑 A 批。RDS 和 OSS 只读预检均通过。初始化用时 237.9 秒，状态 `PASS`，客户端上限为 420 秒。OSS 五个固定输入逐件回读摘要，预定 ZIP 键在 runner 启动前为 `404 NoSuchKey`。[批准与时窗](./evidence/execution-window.json) · [RDS 初始化](./evidence/rds-initialize.json) · [OSS 输入核验](./evidence/oss-seed.jsonl)

正式 runner 运行 385.1 秒，结果 `FAIL`。正式验证未通过。执行截止按北京时间 21:21 设定，清理预留至少 20 分钟。[汇总](./receipt.json) · [正式 runner 回执](./evidence/runner-receipt.json) · [逐项结果](./evidence/runner-vitest.json)

| 断言 | 结果 |
| --- | --- |
| `L1I0202-PRE` | `PASS` |
| `L1I0202-RV01` | `PASS` |
| `L1I0202-RV02` | `PASS` |
| `L1I0202-RV07` | `FAIL` |

清理与独立复核通过。临时库及 4 个数据库登录已移除，8 个既有 `NOLOGIN` 角色和双向 CONNECT 隔离均已核对。独立 OSS 客户端确认 6 个固定键不存在。4 个临时 RAM 角色和 5 个策略已移除，4 套旧 STS 均返回 403，本机临时凭据已移除。[RDS 复核](./evidence/rds-reconcile.json) · [OSS 复核](./evidence/oss-cleanup.jsonl) · [RAM 事件](./evidence/ram-events.jsonl) · [旧 STS 复核](./evidence/oss-revoked.jsonl)

RV07 在第一份有效 PDF 的预览期望 `rendered` 时返回 `failed`。只读回查确认预览行已标记失败，租约已结束，生成页数为 0，源文件摘要与冻结样例相符。相同 PDF 和 DOCX 的本机隔离转换复测通过。正式 worker 未保留底层异常，本轮未定位失败环节。[预览状态](./evidence/rds-rv07-readback.json) · [本机转换复测](./evidence/rv07-local-converter.json)

B、C 待单独批准。L1-I02-02 仍为 `IN_PROGRESS`，L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。
