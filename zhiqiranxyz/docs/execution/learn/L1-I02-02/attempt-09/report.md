# L1-I02-02 RV07 管理端回读复现、修复与 F Gate

上一轮候选 `cf96f17` 在首份 PDF 的预览请求提交后回读管理端列表时返回 `DATABASE_UNAVAILABLE`。独立回查只见一条 `prepared` 记录、0 页、无转换租约。真实 runner 未取得底层错误码，实际原因仍待确认。[上一轮实测及清理](../attempt-08/report.md) · [上一轮阶段诊断](../attempt-08/evidence/rv07-stage-diagnostics.json)

本机在旧候选的第二个事务中模拟连接重置 `ECONNRESET`，并用 PostgreSQL 引擎分别产生事务回滚 `40001` 和 SQL 错误 `22012`。三种路径均复现对外 `DATABASE_UNAVAILABLE`，数据库均留下 `prepared` 请求、0 页和无租约。[基线复现](./evidence/baseline-reproduction.json)

候选 `0f8698f6f4db504e36d25faa10751deb1c2098e8` 把写入、列表回读和已渲染请求的元数据读取放进同一带身份的事务。回读错误发生在提交前时，回归确认请求、幂等命令和审计事件一起回滚。提交响应丢失时，同请求 ID 的手动重放仍读取同一记录。事务内继续使用原授权检查和安全归档，故障时不会自动重放写入。新的内部事件包含操作、事务阶段和错误类别，只保留受控驱动码、SQLSTATE 及取消原因。正式 runner 将它写入 `file-review-diagnostics.jsonl`，与 worker 的页登记诊断分别留存。[定向回归](./evidence/targeted-tests.json)

本机原生 PostgreSQL 18.6 和回环 OSS 通过 RV01、RV02、RV07。有效 PDF 和 DOCX 共登记 4 页，三个负例按预期拒绝。11.2 秒 Bind 延迟条件下登记通过，语句超时恢复为 10 秒。另一次本机连接中断检查记录了 `CONNECTION_CLOSED`，独立回查确认请求、命令、审计、租约均为 0。该检查的驱动在随后抛出未捕获异常并使进程测试退出码为 1。这项进程稳定性问题仍开放，真实 A 批运行若提前退出，保留诊断和临时库状态后清理。[原生正常链路回执](./evidence/native-a-rehearsal.txt) · [断连检查回执](./evidence/native-disconnect.json) · [驱动上游记录](https://github.com/porsager/postgres/issues/1248)

43 项定向回归和类型检查通过。完整 F 包含 Learn 373 项、www 21 项、HTTP／浏览器 58 组，已核验冻结树和同 SHA Gate。A 批离线准入校验只加载合成清单。本机 PostgreSQL 已停机，临时库已移除。本轮真实 RDS、OSS 和 RAM 调用为 0。[同 SHA F Gate](./f-gate.json) · [F runner](./evidence/f-runner.json) · [本机准入空跑](./evidence/offline-dry-run.json)

新候选真实 A 批为 `NOT_RUN`，批准为 `NOT_GRANTED`。B、C 待单独批准，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[A 批审批与时窗](../../../../admission/l1-i02-02/rv07-readback-a-retry.md) · [归档回执](./receipt.json)
