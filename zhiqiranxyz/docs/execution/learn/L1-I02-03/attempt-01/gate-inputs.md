# L1-G-I 输入核对

候选 `c9ea5a6eda888821c0d81233e736142817e97f4d`。L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。

| 输入 | 已有证据 | 仍需补齐 |
| --- | --- | --- |
| 前置与候选绑定 | L1-I01 在 `884a85b` 为 `PASS_I`，L1-I02-01 在 `23f1dfd` 为 `PASS_I`。本轮重新校验 `c9ea5a6` 冻结 F 包。RV04、RV07 各自有同 SHA 范围签发。 | Gate 汇总时按最终候选和适用配置复核 I01/I02 的承接范围、同 SHA F 签发、前向 SQL 和目标证据。 |
| L1-I02-02 首批业务 | 保留 A 批整体 `FAIL_I` 与 RV01/RV02 已通过的历史子项。N-B 的 RV03/RV05、N-C 的 RV08/RV09、RV06 补证及 RV04/RV07 正式回执均保留原覆盖。 | 真实 SSO、目标浏览器 hydration／缓存及目标 Worker 重启、真实 GitHub/Flow 签名触发与失败闭锁、镜像 SHA/tag/digest 绑定、目标探测及兼容回退。只补适用缺口。 |
| D02/D06/D16 首批内容 | 本轮校验原始文件、交付物、手稿及阶段／教师边界。RV04/RV07 使用获准非生产测试件。 | 首批实际交付清单和逐件许可、审批和受众绑定。三样章原来源发布状态仍是 `NOT_AUTHORIZED`，D16 四件原生 PDF/DOCX 正式交付为 `NOT_RUN`。走获准预制交付或补齐合规替代件。原 B 成品与字体分发凭据仍缺。 |
| 恢复与持久性 | 本机恢复回归及本轮真实 RDS/OSS 记录停用、旧委托拒绝、本人导出、到期物理清理和擦除墓碑。安全归档使用本机独立目录。 | 在独立源／目标资源上执行匹配 PostgreSQL 主版本的原生快照导出、TOC/SQL 复核和事务恢复，验证真实备份对象、停用／删除重放、历史权限保持关闭。验证目标持久卷跨进程／实例协调、故障和未知提交人工核对。 |
| ECS 首次目标部署 | 目标与首轮范围已登记，按购置安排执行。 | 私网 RDS TLS、私有 OSS、真实 SSO/HTTPS、Web/Worker/回收及独立运维／备份／恢复身份、独立 Worker 重启、镜像部署与回滚。 |

[首批验收范围](../../../../release/first-batch.md#l1-document-scope) · [L1-I01 回执](../../L1-I01-03/attempt-01/report.md) · [L1-I02-01 回执](../../L1-I02-01/attempt-10/report.md) · [RV01–RV09 断言范围](../../../../admission/l1-i02-02/assertions.md) · [ECS 联调范围](../../../../admission/l1-i02-02/ecs-integration-plan.md)
