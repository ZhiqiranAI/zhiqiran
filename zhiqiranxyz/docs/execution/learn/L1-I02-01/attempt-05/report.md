# L1-I02-01 原时窗重跑回执

修复候选 `0297e35` 获准在北京时间 2026-11-11 12:33:42.939 前按原 SQL 计划 `6dab27e4` 和最小权限范围重跑。候选和[同 SHA F Gate](../attempt-04/f-gate-0297e35.json)保持不变。[机器回执与证据摘要](./receipt.json)

RDS `verify-full` 只读预检和签名 OSS 预检通过。两套短时 STS 重新签发，临时签发 AccessKey 随即删除。临时库按原计划建库、初始化并独立复核，耗时约 3 分 38 秒，12:14:46 完成。为预留 20 分钟清理时间，runner 须在 12:13:42 前结束。重建前低估了初始化所需时间，runner 未启动，两项正式断言均为 `NOT_RUN`。本轮没有上传 OSS 原件、生成 ZIP 或写入业务样例。[只读预检](./evidence/rds-preflight.json) · [OSS 预检](./evidence/oss-preflight.json) · [执行时序](./evidence/retry-steps.json)

已导出脱敏审计并删除临时库和三个临时登录。独立只读会话确认既有八个 `NOLOGIN` 角色和两库双向隔离仍有效。独立签名 HEAD 确认两个 OSS 固定键均返回 `404 NoSuchKey`。临时 RAM 角色和策略已移除，签发用户保留且无附加策略及 AccessKey，两套旧 STS 均返回 `403 AccessDenied`。本机临时秘密文件已删除。[RDS 复核](./evidence/rds-reconcile.json) · [OSS 复核](./evidence/oss-absence-no-write.json) · [RAM 复核](./evidence/ram-verification.json) · [STS 复核](./evidence/sts-revoke-check.json)

L1-I02-01 保持 `IN_PROGRESS`，L1-G-I 保持 `NOT_RUN / NOT_ASSESSED`。下一次需要同一候选、同一 SQL 计划的新时窗。重建前按实测准备耗时、正式 runner 的 8 分钟上限和 20 分钟清理预留核算余量，建议至少留 35 分钟再建立资源。本轮未使用生产凭据，未部署或发布。
