# D1-0 构建前置与 N-B/N-C 首次真实验证

2026-11-12（Asia/Shanghai）。独立候选 `1822acc71a5d195ca374c0531c3b7bac1fff5639` 的两组分别建立实际时窗，执行窗口内 RDS、OSS、RAM 前置并通过正式准入。两组首轮均未通过。D1-0 镜像和 SAE 执行为 `NOT_RUN`。

| 切片 | 窗口（北京时间） | 正式结果 | 清理 |
| --- | --- | --- | --- |
| N-B | 05:41:44–06:41:44，runner 截止 06:21:44 | PRE 通过。RV03 在批准步骤返回 `DATABASE_UNAVAILABLE`。RV05 被前序断言拒绝，业务用例未执行 | RDS、OSS 复核通过。RAM 在原窗口内未收口，07:00–07:01 单独补完并复核旧 STS 拒绝。秘密目录已删除 |
| N-C | 06:43:53–07:43:53，runner 截止 07:23:53 | PRE、RV08、RV09 通过。RV06 未观察到预期的 PostgreSQL 阻塞关系，断言失败 | RDS、OSS、RAM、旧 STS 和本机临时文件均在 07:04:35 前清理并复核 |

N-B 约 05:46 启动 runner。主机电源事件显示 05:48 进入空闲休眠，之后多次暗唤醒和休眠，跨过 runner 及清理截止。RAM 的首轮删除请求收到 `InvalidTimeStamp.Expired`。原 runner 的外层数据库错误没有足够的底层信息确定原因。临时角色和策略已按所有权标记删除，并验证旧身份拒绝。随后在临时防休眠措施下启动同候选对照。[N-B 断言与诊断](./evidence/N-B/runner-summary.json) · [主机电源证据](./evidence/host-power.json) · [补充清理回执](./evidence/N-B/cleanup-recovery.json) · [N-B 对照记录](../attempt-15/report.md)

N-C 的 RV06 使用 `pg_blocking_pids` 轮询观察两个连接的阻塞关系。在约 2.5 秒的观察区间内，结果未达到用例的预期。该结果只能定位到争用观测断言。阻塞是否发生在观测之外，以及 collector 的事务结果，需要单独取证。已通过的 RV08 和 RV09 对应本 runner 注册的数据库连接重建、范围及 SSR 子项。[N-C 断言结果](./evidence/N-C/runner-summary.json) · [N-C 清理](./evidence/N-C/execution-summary.json)

D1-0 的五份固定输入已复核，Debian bookworm-slim 的 Linux AMD64 基础清单摘要已固定，已生成单独的构建包。上海 SAE 的 `ListJobs` 只读调用通过。已打开上海 Cloud Shell 并连接到 Linux AMD64 终端。现有 Docker CLI 无可用 daemon，当前身份无法非交互 sudo，临时用户命名空间内的 daemon 启动在挂载 `/proc` 时被拒绝。上海 ACR 企业版列表为空，当前没有确认可写并供 SAE 拉取的私有仓库。宿主机 Apple Container 的发行包已核验，自动审批拒绝包含内核安装选项的启动命令。[D1-0 构建环境回执](./evidence/d1-0-environment.json) · [构建输入与摘要](./evidence/d1-0-context.json)

L1-I02-02 保持 `IN_PROGRESS`，L1-G-I 为 `NOT_RUN`。首轮执行范围为 N-B、N-C。
