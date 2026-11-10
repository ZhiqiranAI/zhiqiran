# L1-I01-02 正式资源配置执行复核

2026-11-10，北京时间。负责人 Howell，复核人 Anray 按实施计划登记。L1-I01-01 完成后，按任务卡复核已执行的 RDS 初始化与隔离探针配置。正式测试候选为 `884a85bec72050d94a1e1c4df195fac63feb79df`。

| 任务卡条件 | 复核结果 |
| --- | --- |
| 独立管理身份及批准时窗 | 独立角色管理员在 E1 窗口创建 8 个 `NOLOGIN NOINHERIT` 角色。首次 E2 因跨库保护回滚。Anray 授权开发账号降权后，正式库 owner 在 14:06:20–14:36:20 的续跑窗口完成 E2a 和 E2b，随后新建只读会话执行 E3。 |
| 已审 SQL 及最小权限 | 从正式候选 Git 对象重新计算 `001–016` 和 `permissions.sql` 的 17 个摘要，均与已审输入一致。E1、E2a、E2b、E3 执行文件及运行角色清单共 5 个摘要匹配回执。E3 实测 84 张 RLS 表、168 个例程和 93 项精确例程授权。随后复核两个 owner 的跨库登录均被服务端拒绝。 |
| SAE RRSA 和 RAM 最小权限 | 上海两台 SAE 探针分别使用读角色和操作角色，跨角色请求均被拒。读角色限固定样例读取，操作角色临时策略限定 4 个固定键及 Bucket 版本状态查询。正式 I 的五项授权回执摘要匹配候选，62 条脱敏云端事件均在 17:51:02–19:51:02 的登记时窗内。 |
| 收尾 | 精确清理本轮对象后，独立会话确认四键不存在。两台探针复核为 0 个运行实例，RAM 临时绑定解除，RDS 最终只读复核确认测试行无残留。 |

本次采用已有真实执行回执及本机 SHA-256 复核登记 `DONE`。向 L1-I01-03 移交同候选 RDS、OSS、STS 的 11 项 `PASS_I` 证据和独立清理结果。

[RDS 审批与身份分工](../../../../admission/l1-i01/formal-preparation/rds-init-approval.md) · [RDS 初始化续跑](../../../../admission/l1-i01/formal-preparation/rds-isolation-and-resume-receipt.md) · [双向连接隔离](../../../../admission/l1-i01/formal-preparation/rds-bidirectional-connect-receipt.md) · [同候选 SAE 与正式 I 回执](../../../../admission/l1-i01/formal-preparation/formal-i-expiry-receipt.md)
