# RV06 首次 RDS 与 OSS 联合验证

2026-11-12（Asia/Shanghai）。候选 `1822acc`。两个仅覆盖当轮合成键的 OSS 角色成功取得 STS。临时 RDS 库在初始化阶段出现 `PSQL_SESSION_CLOSED`，未写入 OSS 对象。按当轮所有权标记补清临时库和登录。RAM 首次清理遇到 `DeletePolicy` 参数错误，去掉该 API 不接受的参数后补清。原回执保留，随后使用新随机键及按文件批量提交的 SQL 初始化重试。[RDS 事件](./evidence/rv06.jsonl) · [RDS 补清](./evidence/rds-reconcile.json) · [RAM 签发与补清](./evidence/ram.jsonl) · [复验](../attempt-18/report.md)
