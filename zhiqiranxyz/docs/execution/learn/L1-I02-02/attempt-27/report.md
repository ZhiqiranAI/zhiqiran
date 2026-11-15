# RV04 独立正式 runner 本地验证

2026-11-13（Asia/Shanghai）。基于 `bbb06edef34331b68ecae383e11c42379646760e` 冻结候选 `189f3ebcb7a4ef3d2c6bd952a201c97eda454559`。已注册独立正式派发、真实 PostgreSQL 与私有 OSS 适配器、获准会话及 ZIP Worker 端口。正式与本地 runner 复用 PRE 和 RV04 场景。正式启动器的离线反例证明，子进程拒绝被篡改的准入摘要，未进入读取凭据或连接适配器的阶段。[候选增量包](./candidate.bundle) · [正式入口反例](./evidence/formal-launcher-negative.json)

| 本地断言 | 结果 |
| --- | --- |
| PRE | 三个 PDF 和六个 ZIP 固定键起始不存在。七个合成会话的角色匹配。 |
| 教师专用件 | 获准教师读取探针并核对 SHA-256。两在课班和结课班在两次发布前后均无法用教师 URL、学员下载入口或 ZIP 申请取得教师件。学员目录和 ZIP 清单均无该绑定。 |
| 待批原件 | 缺审批的必需件无法发布。三班对待批 B 发出的 GET、HEAD、Range 及 ZIP 申请均被拒绝。审核入口的原件地址返回 404。授权的本地存储读取仍匹配 B 摘要。 |
| 历史预览 | 一条旧页保留 PNG 且换源后指纹失效，另一条页指纹仍有效。两条页对授权审阅者、学员和匿名请求均返回 404。管理视图和准备请求被拒，审核、命令、阅览及转换租约计数不变，转换调用为零。 |
| 换源与结课 | 三班都能取得已批 A，B 草稿期间 A 继续可读。发布 B 源后旧 PDF／ZIP 的原链接拒绝，存储字节仍在。独立审批 B 后三班取得 B，六份 ZIP 的首次代次、清单、SHA-256 与 CRC 通过。关闭结课访问后再读被拒。本地清理通过。 |

合成运行结果为 `PASS_RV04_LOCAL_SYNTHETIC`，共记录 134 条 HTTP 事件和六份 ZIP 结果。离线准入 21/21 通过，覆盖教师材料与 A 重复、教师许可缺失和 Worker 越权读取教师键的拒绝。正式 TLS、OSS 私有权限、真实会话和外部清理的结果保留为 `NOT_RUN`。[本地回执](./evidence/local-run/receipt.json) · [场景证据](./evidence/local-run/events.jsonl) · [准入测试](./evidence/admission.tap)

早一候选的完整 F 在 UTC 日界前出现一项既有维护用例失败。用例从墙钟开始，推进 70 分钟后进入新的 UTC 日桶。最终候选将该用例时钟固定到 UTC 午间，保留跨日检查和重试上限断言。同 SHA 的完整 F 通过类型检查、383 项 Learn 测试、21 项 WWW 测试、构建及 58 组 HTTP／浏览器检查，冻结包复核通过。[首次失败证据](./evidence/f-initial/utc-boundary.json) · [F 回执](./evidence/f-complete/receipt.json) · [冻结包复核](./evidence/f-frozen-check.json)

D02 A/B 继续待签，B PDF 的 SHA-256 与上一轮归档一致。N-B/N-C 原入口保留，其回执和 RV06 专项回执的摘要已核对。正式候选和同 SHA 正式 F Gate、材料许可、独立资源、身份、时窗及清理批准均待补。正式 RV04 和 L1-G-I 为 `NOT_RUN`。本轮未连接 RDS/OSS，ECS、A 批和 D1-0 跳过。[正式准入缺项](../../../../admission/l1-i02-02/rv04/formal-runner-implementation.md) · [归档索引](./receipt.json)
