# L1-I02-02 A 批执行与清理回执

2026-11-11，北京时间。按用户批准执行候选 `69d028d` 和计划 `d4643ff9` 的 A 批。按保守分钟边界记录执行截止 21:24，runner 截止 21:04。[批准与时窗](./evidence/approval.json) · [候选核验](./evidence/candidate.json)

- RDS 使用 `verify-full` 在 `postgres` 运行冻结的只读预检。检查八个既有 `NOLOGIN` 角色、双向 CONNECT 隔离、A 批临时资源不存在以及管理员的三个必要授权选项，结果通过。OSS 两次签名预检通过，版本控制为 `DISABLED`，六个完整键均为 `404 NoSuchKey`。[RDS](./evidence/rds-preflight.json) · [OSS](./evidence/oss-preflight.jsonl)
- 创建本批临时 RAM 角色和策略，签发四套短时 STS，立即删除签发 AccessKey。创建标记过的临时库及四个临时登录。初始化被本机 psql 的 150 秒等待上限中止。尚未确认初始化 SQL 能跑完。OSS 样例上传、正式 PRE 和 RV01／RV02／RV07 均为 `NOT_RUN`。自动审批拒绝了同窗重建、写入和启动的组合操作，理由是无法保证至少 20 分钟清理预留，重试未启动。[RAM 事件](./evidence/ram-events.jsonl) · [RDS 建库](./evidence/rds-provision.json) · [超时](./evidence/rds-initialize-timeout.json) · [重试审查](./evidence/retry-review.json)
- 清理复核通过。删除带归属标记的临时库及四个登录，另开只读会话确认八个原角色与双向隔离。独立 OSS 客户端逐键确认六个键缺失，未发起对象删除。RAM 首次解绑响应不明确，回查确认绑定已移除后继续删除策略与角色。再次确认四个角色和五个策略不存在，签发用户无附加策略和 AccessKey，四套旧 STS 均返回 403。本机运行目录及临时凭据已移除。[RDS 清理](./evidence/rds-cleanup.json) · [RDS 独立复核](./evidence/rds-reconcile.json) · [OSS 独立复核](./evidence/oss-cleanup.jsonl) · [STS 撤权](./evidence/oss-revoked.jsonl) · [本机清理](./evidence/local-cleanup.json)

L1-I02-02 保持 `IN_PROGRESS`，真实准入 `BLOCKED`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。候选和同 SHA F Gate 保持有效。下一次 A 批需新时窗，准备阶段按初始化实际时长预留客户端时间，runner 继续按截止和最多 30 分钟约束，保留至少 20 分钟清理。B、C 等待单独批准。[完整回执](./receipt.json)
