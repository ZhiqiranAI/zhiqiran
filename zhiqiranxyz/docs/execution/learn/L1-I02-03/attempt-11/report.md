# L1-I02-03 本机安全归档跨进程故障实测

2026-11-15（北京时间）。候选 `c9ea5a6eda888821c0d81233e736142817e97f4d`，结果 `PASS_LOCAL_CROSS_PROCESS_SECURITY_ARCHIVE`，五组断言和清理通过。执行器从 Git 提交提取精确源码，使用 Node `v24.22.1` 和候选 Worker 配置构建管理入口，通过候选数据库工厂与运维服务运行。两个独立 Node 进程共享本机临时目录。SQL 端口返回合成归档记录，归档目录、原子锁、文件写入及进程中断均实际执行。[机器回执](./receipt.json) · [执行器](./verify-archive-crash.mjs)

| 断言 | 实测 |
| --- | --- |
| 写入互斥 | PID `22007` 持锁时，PID `22008` 的变更返回 `DATABASE_UNAVAILABLE`，事务入口和变更回调调用均为 0。此时尚未创建 `pending.json`。 |
| 正常提交后再获锁 | 首个进程确认序号 1 后，`pending.json` 和 `writer.lock` 消失。另一进程取得同一锁并确认序号 2，随后释放锁。 |
| 确认前中断 | 序号 3 的 `pending.json` 写入并同步后，在合成事务端口返回前用 `SIGKILL` 结束写入进程。新进程 PID `22009` 启动后，`pending.json` 和 `writer.lock` 仍在，归档 `head` 保持序号 2。 |
| 继续拒绝 | 新进程变更返回 `DATABASE_UNAVAILABLE`。读取权威归档及运维服务恢复均返回 `SECURITY_ARCHIVE_UNCERTAIN`。SQL、对象及 PostgreSQL 工具调用均为 0，目标归档目录未创建。 |
| `inspect` 只读 | 候选运维服务返回 `queryOnly=true`、`pending=true`、`writerLocked=true` 及 `UNCERTAIN_OR_QUARANTINED`。目录清单与文件 SHA-256 前后一致，`head` 无变化。 |

已回收全部子进程并删除临时目录，回查目录不存在。测试覆盖本机跨进程及进程重启。目标共享卷、跨实例及真实数据库未知提交均保持 `NOT_RUN`。RV01/RV02 继续暂停，`L1-G-I` 和首批发放保持 `NOT_RUN`。既有生命周期、原生恢复及 D16 回执照原范围引用。

回执 SHA-256 为 `89801cde25feb71905f49d8992041eb2038d0de1ffc322718c2e097cef0c4887`。执行器 SHA-256 为 `65e118c62ef1666a2cc32c9c45024c18430504268a9a304992311fd92424a5fe`。
