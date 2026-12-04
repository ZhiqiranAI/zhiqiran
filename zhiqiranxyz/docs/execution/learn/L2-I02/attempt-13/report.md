# L2-I02-03 恢复、共享账本与兼容回退

候选 `147c6756ce52d46f196f0fa7d725b0968405debc`，上海开发 ECS `i-uf6i1vsrq19akrpa10el` 与 `zhiqiranxyztest`。正式 runner 退出 `0`，`PASS_I`，1/1。执行人为 Codex。[同 SHA 回执及原始证据](./receipt.json)

| 验收项 | 实际结果 |
| --- | --- |
| 引用与旧授权 | 先读取有效引用，再定向撤销学员权益。原引用读取为 403，授权代际已变化，随后恢复学员权益。旧委托在注销后拒绝。 |
| Worker、晚回包与重复凭证 | QA Worker 重启后进程发生变化。原请求维持 `uncertain / LEASE_EXPIRED_WITH_PROVIDER`，未产生可读结果。真实迟到响应在共享账本保留一条供应商凭证，两次重复对账没有新增凭证或账本行。新请求成功且引用读取为 200。 |
| 历史与兼容控制 | 127/127 条历史预检可读。切到 B 后排入 B 请求，回退到 A，核对 B 原 ID、快照摘要和队列截止一致，仍排队、零派发。A、B 后续各一次派发成功，各自历史可读。临时 B Worker 已移除，原引擎配置摘要恢复。 |
| 用量与费用 | 实际正常派发 5 次，重试 0，应用共享账本 ¥0.01367。已取得 Token 明细的三条合计输入 543、输出 140，另两条没有可核算的 Token 明细。 |
| 收尾 | 临时 evaluation 配额恢复。收款、模拟支付及 ADP 接口返回 404。P01 账号无会话、请求和派发。 |

原晚回包归档脚本缺少可选追踪文件，从原执行回收了运输和账本记录，未重复派发。兼容控制先遇到公网历史传输停滞及证书名称不匹配。最终在现有开发 Worker 的独立子进程中用内网地址及原证书主机名完成 TLS 控制，普通 Tool 连接配置仍使用公网主机名。本轮历史记录只复查可读性，旧快照数据修复为 `NOT_RUN`。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I0203_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I0203_ADMISSION"
```

[实际调用和只读回查的原始证据索引](./execution-index.json)
