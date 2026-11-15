# L1-I02-02 RV07 登记超时复现、修复与 F Gate

上一轮真实 A 批已通过首份有效 PDF 的源校验和转换，登记预览页时返回 `57014`，只读回查为 0 页，租约已结束，失败状态已写入。真实回执没有数据库主错误消息，因此其取消原因仍未确认。[真实失败与清理回执](../attempt-06/report.md)

本机使用 PostgreSQL 18.6、原驱动、冻结 SQL、同一运行角色和 OSS SDK；对象请求仅发到回环模拟服务。保留基线的 10 秒 `statement_timeout`、4 秒 `lock_timeout` 和 12 秒空闲事务超时。第一个登记语句的 Parse 到达数据库后，把 110,668 字节的 Bind 延后 11.2 秒。基线 `d3737f0` 返回 `57014`，PostgreSQL 主消息明确为 `canceling statement due to statement timeout`，回查为 0 页。单独主动取消本机查询在 10 秒内返回同一 SQLSTATE，原因是 `user_request`。[基线复现](./evidence/baseline-delayed-bind.txt) · [主动取消对照](./evidence/explicit-cancel.json)

PostgreSQL 扩展协议的语句超时可从 Parse 到达时开始计时，涵盖随后等待 Bind 的时间。此复现验证了 10 秒超时如何在登记阶段触发，历史实测没有足够数据区分传输等待、执行耗时和外部取消。[PostgreSQL 参数说明](https://www.postgresql.org/docs/18/runtime-config-client.html) · [SQLSTATE 定义](https://www.postgresql.org/docs/18/errcodes-appendix.html)

候选 `cf96f17516611d195b20ba57b2d71fec9ac55e51` 仅在登记语句的事务内将超时设为不超过 30 秒，并取当前工作预算的剩余时间作为更紧上限。登记成功后恢复原值，再运行归档查询；失败由事务回滚还原设置。沿用原租约、锁超时、数据库权限和原子登记。取消原因仅输出 `statement_timeout`、`user_request` 或 `unknown`，登记失败时另记应用的超时和客户端观察耗时，不保留 SQL、参数或原始错误正文。

修复后在同样的 Bind 延迟下通过 RV01、RV02、RV07；有效 PDF 和 DOCX 共登记 4 页，两个登记事务均恢复为 10 秒，超页、加密和无效样例仍受控失败。29 项定向回归及类型检查通过，本机 PostgreSQL 已停机，临时数据已移除。[修复复跑](./evidence/fixed-delayed-bind.txt) · [本机汇总](./evidence/local-verification.json) · [定向回归](./evidence/targeted-tests.json)

完整 F 通过类型检查、测试、构建、HTTP／浏览器和 www，覆盖 Learn 369 项、www 21 项、HTTP／浏览器 58 组。冻结证据与同 SHA F Gate 已独立复核，A 批仅用合成清单验证准入入口，未加载真实凭据。[同 SHA F Gate](./f-gate.json) · [F runner](./evidence/f-runner.json) · [本机准入空跑](./evidence/offline-dry-run.json)

新候选 A 批真实联调 `NOT_RUN`，批准 `NOT_GRANTED`。本轮真实云调用为 0，B、C 待单独批准，L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。[A 批审批与时窗](../../../../admission/l1-i02-02/rv07-timeout-a-retry.md) · [归档回执](./receipt.json)
