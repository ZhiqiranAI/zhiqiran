# L1-I02-02 RV07 登记超时修复：A 批重跑审批

候选 `cf96f17516611d195b20ba57b2d71fec9ac55e51`，计划 SHA-256 `46d0c93a5cb6304a76b0c9cd7a387989a3bd809f3f7b2dcbc8333090378322fb`。本单只申请 A 批，批准 `NOT_GRANTED`，新候选实测 `NOT_RUN`。B、C 另行批准。[冻结计划](../../../../.artifacts/learn-i02-02-rv07-timeout-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/plan.json) · [同 SHA F Gate](../../execution/learn/L1-I02-02/attempt-07/f-gate.json) · [逐文件审批索引](./rv07-timeout-a-retry-index.json) · [上轮实测及清理](../../execution/learn/L1-I02-02/attempt-06/report.md)

变更仅影响预览页登记：登记语句超时上限 30 秒，并受当前工作预算约束；其他 SQL 保留原连接设置。出现取消时记录原因枚举、应用的语句超时和客户端观察耗时。A 批控制、初始化、种子及内联 SQL 源文件与上次一致，SQL 集合 SHA-256 为 `8e30863934111047c8861742a7a88f8bcaaa2ec0610a26b02393769cda74c887`。继续绑定 L1-I02-01 `23f1dfd` 的正式通过和清理回执。[只读预检 SQL](../../../../.artifacts/learn-i02-02-rv07-timeout-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/preflight.sql) · [清理 SQL](../../../../.artifacts/learn-i02-02-rv07-timeout-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/cleanup.sql) · [独立复核 SQL](../../../../.artifacts/learn-i02-02-rv07-timeout-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/reconcile.sql)

| 范围 | 申请的操作 |
| --- | --- |
| 非生产 RDS | 当前本机既有白名单，`verify-full`。只读核对 TLS、临时名称、现有八个 `NOLOGIN` 和双向 CONNECT 隔离。通过后创建、初始化并仅在 `learn_i0202_a` 写合成数据。临时登录限 `learn_i0202_a_owner`、`learn_i0202_a_web`、`learn_i0202_a_conversion`、`learn_i0202_a_worker`，按原方案授予所需成员资格，清理时撤回。 |
| 上海私有 OSS `zhiqiranxyz` | 仅六个固定键，前缀 `learn/i02/l1-i02-02-01/a/`。五个输入为 `preview-a.pdf`、`preview-b.pdf`、`preview.docx`、`preview-encrypted.pdf`、`preview-invalid.pdf`，唯一生成键为 `learner.zip`。签名只读预检确认版本控制关闭、六键均为 404；随后禁止覆盖地上传固定输入，并按清单核对字节和 SHA-256。 |
| RAM / STS | 原非生产签发身份 `zhiqiranxyztest`。临时操作身份可查询版本控制、读六键、写五个输入及按归属删六键；Web 只读指定对象，转换只读五个输入，打包只读 DOCX、写唯一 ZIP。四套短时 STS 截止于批准时窗；角色、绑定及策略均按原模板。若为签发创建临时 AccessKey，签发后立即删除。[权限模板](../../../../.artifacts/learn-i02-02-rv07-timeout-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/oss-a.json)，SHA-256 `e7b54409b92e4b7499ea406cb0bfa79201873393f384c7ea87d546d18c86a13a`。 |

T0 为新批准指定的北京时间起点，建议自批准消息发出起算 60 分钟：

1. **T0 起先做只读预检。** RDS、签名 OSS 和 RAM 资源状态均通过后才创建临时授权和写入。初始化客户端最多 7 分钟。任一先决条件不符即停止后续写入。
2. **runner 最多 30 分钟，且最迟 T+40 停止。** 执行 PRE、RV01、RV02、RV07。首份有效 PDF 和 DOCX 必须登记预览页并通过访问断言；超页、加密和无效样例必须受控失败，同时验收 ZIP。诊断仅保留阶段、受控错误码、SQLSTATE、取消原因枚举、超时和耗时数值、失败状态更新结果与时间戳。若再出现 `57014`，按取消类型和耗时归档，不凭 SQLSTATE 判定原因。
3. **至少预留最后 20 分钟用于清理和独立复核。** 收束 runner 和客户端，保留脱敏台账。按归属和摘要删除对象、临时库和登录；独立签名 HEAD 确认六键缺失，另开 RDS 只读会话核对临时资源无残留、原八个角色及双向 CONNECT 隔离。撤销临时 RAM 授权并移除临时角色、策略及本机秘密文件，复核旧 STS 被拒。归属未确认的资源只读对账并登记。

本次范围为本机 runner 接入既有非生产 RDS 和 OSS；沿用原请求、流量及临时数据用量范围。正式／开发库业务数据、部署及发布不在范围内。
