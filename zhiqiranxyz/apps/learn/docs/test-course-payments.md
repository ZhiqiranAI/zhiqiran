# Learn 本地模拟付款与课程开通

F16-02 续接 051 的待支付订单。在本人收银台点击“确认模拟支付”后，浏览器只向 Learn 提交确认请求。订单服务先按当前账号读取本人订单，再调用进程内的模拟支付宝 API。模拟 API 保存渠道回执并返回商户订单号、模拟流水、商户标识、金额、币种及渠道状态。该接口未注册到浏览器路由，调用不经过网络。

订单服务核对回执和原订单快照。[SQL 052](../db/initialization/052-course-test-payments.sql)在写事务中再次核对持久化回执，同时更新订单为 `paid`、写入结算记录并开通现有的自学 enrollment。重复确认返回同一笔订单，已有 enrollment 保留原 ID。结算记录保存订单来源、模拟流水、开通时间和原授权快照。测试权益无固定到期日，适用于隔离演示库。

- `learn_alipay_mock_results` 保存模拟渠道结果。渠道尚未确认时，订单仍待支付，确认入口返回 202。
- `learn_course_payments` 保存通过核对的结算和开通来源。金额不符返回 409。其他账号查单或确认均返回 404。
- 测试运行由 `LEARN_TEST_CHECKOUT=1` 和 fixture 模式启用。生产配置拒绝测试标志，数据库拒绝在真实运行模式执行测试 RPC。[渠道适配契约](../src/server/course-payment-channel.server.ts)保留支付宝与微信支付类型，并拒绝两种正式适配器返回模拟标记或模拟流水。

## 复跑

从 `zhiqiranxyz/` 运行：

```sh
node apps/learn/scripts/run.mjs test:course-orders
node apps/learn/scripts/run.mjs build
node apps/learn/scripts/run.mjs test:course-payments:browser
```

Chromium 演示从《提示词基础》第 2 节锁定页登录、下单、确认模拟支付，在同一地址实播。脚本还验证另一门课保持锁定、本人订单显示已支付，并输出 `payment-handoff.json`，含持久化数据库、已结算订单、模拟流水及 enrollment ID。

已有任务 3 的待支付订单可在其本机数据库直接接续。以 `LEARN_TEST_CHECKOUT=1 LEARN_FIXTURE_DIRECTORY='<dbDirectory>' node apps/learn/scripts/run.mjs start` 打开该数据库，选择原下单账号，再访问交接文件中的收银台地址。新增迁移 052 在本地 fixture 启动时补齐。

## 阶段边界

2026-11-24 本地专项与相关回归通过，共 7 个测试文件、67 项。类型检查、Web 和 Worker 构建及 Chromium 验证通过。未确认、金额不符、他人拒绝、重复确认、同事务回滚及重用已保存模拟回执均有覆盖。另在任务 3 持久化数据库的副本上应用 052，原待支付订单可确认并读到原课节。

F16-03 续接[补偿、分渠道对账和退款证据](./test-course-payment-reconciliation.md)。真实渠道、目标 PostgreSQL、I、P 和正式发布为 `NOT_RUN`。
