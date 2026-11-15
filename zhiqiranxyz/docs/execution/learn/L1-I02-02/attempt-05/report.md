# L1-I02-02 RV07 本机复现、修复与 F Gate

候选 `d3737f0f55512a24cba353ba87eda452f02c31a3` 基于 `69d028d`。上一轮正式 A 批在第一份有效 PDF 的预览返回 `failed`，落库状态为失败、0 页、租约已结束。旧 worker 没有保留底层异常。清理阶段另一操作身份曾从该对象的 HEAD 读到正确长度，因此不能用旧回执确认正式失败由 HEAD 触发。[上一轮正式回执](../attempt-04/report.md) · [清理时的对象复核](../attempt-04/evidence/oss-cleanup.jsonl)

本机使用 PostgreSQL 18.6、同一驱动、冻结 SQL、真实 OSS SDK 与回环 HTTP 服务。正常响应下旧候选通过 RV01、RV02、RV07。把首个 PDF 的 HEAD 改为 HTTP 200 且缺少 `Content-Length`，GET 内容和 SHA-256 仍与清单一致，旧候选在同一断言返回 `failed`。修复候选在这一条件下通过 RV01、RV02、RV07，超页、加密和无效样例仍受控失败。[正常对照](./evidence/baseline-normal.txt) · [故障复现](./evidence/baseline-missing-head.txt) · [修复复验](./evidence/fixed-missing-head.txt)

预览 worker 按租约中的字节数和 SHA-256 验证有上限的 GET 流。生产 worker 和正式 runner 记录失败阶段、预定义错误代码、允许的 SQLSTATE 及失败状态更新结果。源校验、日志脱敏和数据库登记超时共纳入 26 项定向回归。完整 F 通过类型检查、测试、构建、HTTP／浏览器和 www，覆盖 Learn 366 项、www 21 项、HTTP／浏览器 58 组。已独立校验冻结证据及同 SHA F Gate，A 批本机准入空跑仅校验合成清单。[定向回归](./evidence/targeted-tests.json) · [F runner](./evidence/f-runner.json) · [同 SHA F Gate](./f-gate.json) · [准入空跑](./evidence/offline-dry-run.json)

新候选的真实 A 批为 `NOT_RUN`，批准为 `NOT_GRANTED`。正式失败触发条件仍待重跑确认。本次真实云调用为 0，本机 PostgreSQL 已关闭。B、C 待单独批准。[A 批重跑审批与时窗](../../../../admission/l1-i02-02/rv07-a-retry.md) · [归档回执](./receipt.json)
