# Learn 本地支付补偿与分渠道对账

F16-03 在 F16-02 上增加持久查单。测试订单和模拟流水写入时进入查单队列，启动测试收银台时扫描到期记录。待支付和已取消订单每 30 秒复查，新的渠道结果会让对应订单立即到期。单订单的入账、查单结果和授权更新同事务提交。结算出错时保留队列项和 SQLSTATE，下次可重试。

买家可在本人订单查询支付结果或取消待支付订单。查单读取已保存的渠道结果。运营通过 `/manage/operations` 查看各渠道与币种的实收、已退、净收、入账净额与差额，并从同一订单核对渠道流水、订单状态、订单来源和当前学习权限。运营可以手动查单、登记差异跟进和记录已确认的退款回执。退款先由运营在原渠道处理。回执按渠道和退款号防重，核对原流水、币种及累计金额。

## AC-PAY-01 与 AC-PAY-02 本地证据

| 场景 | 渠道记录 | 订单和授权结果 |
| --- | --- | --- |
| AC-PAY-01 从公开节进入第 2 节 | 两名原未购买账号分别使用任务 4 的支付宝模拟接口与微信支付测试流水 | 原第 2 节地址保留，到账后本人视频可读，其他账号及其他付费课程仍锁定。游客仍可读公开第 3 节。Chromium 实播覆盖支付宝路径。 |
| AC-PAY-02 单纯回跳、取消、晚到与重放 | 两渠道独立演练关闭后迟到成功。买家先从原地址读回订单 | 待支付和取消期间保持锁定。晚到实收核验后入账，取消后到账差异记为已解决。再次查单保持同一订单来源。 |
| AC-PAY-02 通知丢失、事务中断 | 模拟 API 先单独提交支付宝的 1990 分渠道回执。测试在补开事务结束前以 SIGKILL 终止进程 | 重开 PGlite 后渠道已到账、本地仍待支付、零授权。两个查单调用只补开一次。重启 Web 后后台自动扫描也完成补开。 |
| AC-PAY-02 跨渠道重复扣款 | 同一订单支付宝入账 1990 分，微信测试账单再收 1990 分。运营登记跟进，再登记微信原流水全额退款 | 微信入账净额 0、差额由 1990 分降为 0，差异已解决。支付宝订单保持已支付，只有一份订单来源，原节可学。 |
| AC-PAY-02 金额不符 | 两渠道各自对 1990 分订单记录实收 1800 分，随后登记各自原渠道 1800 分退款 | 退款前差额为 1800 分，退款后归零。订单始终待支付，没有订单授权，第 2 节仍锁定。 |
| AC-PAY-02 购课款全额退回 | 原支付宝流水先退 500 分，再退 1490 分。另以 SQL 052 已结算订单覆盖一次全额退款 | 部分退款仍可学。全退后订单来源撤销，仅有订单授权的账号恢复锁定。已获赠课账号保有独立授权、原 enrollment ID 和原始进度。 |

专项命令为每个场景复制隔离的持久测试库，起始库含一笔由 SQL 052 完成的 1990 分支付宝历史订单。渠道汇总包含该基线，差额与订单明细对应本次场景。输出 `simulated-evidence.json` 记录比对结果。Chromium 命令输出 `payment-handoff.json`，包含已恢复的订单、渠道流水、学习授权、收银台地址和测试数据库目录。

## 复跑

从 `zhiqiranxyz/` 执行以下命令。

```sh
node apps/learn/scripts/run.mjs test:payment-reconciliation
node apps/learn/scripts/run.mjs check
node apps/learn/scripts/run.mjs build
node apps/learn/scripts/run.mjs test:payment-reconciliation:browser
node apps/learn/scripts/run.mjs test:course-payments:browser
```

复用 Chromium 交接文件的 `dbDirectory` 可启动本地测试台。

```sh
LEARN_TEST_CHECKOUT=1 LEARN_FIXTURE_DIRECTORY='<dbDirectory>' node apps/learn/scripts/run.mjs start
```

学员使用 `fixture-other` 打开交接文件中的收银台地址。运营使用 `fixture-reviewer` 查看 `/manage/operations`。课程大纲为 `/courses/prompt-basics`，原课节为 `/courses/prompt-basics/lessons/prompt-basics.model-demo`，课程权益键为 `prompt-basics.online`。

2026-11-24 本地专项 7 项、相关回归 67 项、类型检查、Web 与 Worker 构建及两条 Chromium 演练均通过。浏览器中完成重启补开、原节实播、重复扣款跟进和微信退款回执登记。任务 4 已结算数据库的副本应用 SQL 053 后，保留原订单状态、模拟流水和学习授权 ID。

## 未验事项

本次证据限本地 F 阶段。微信流水由测试账单注入。原生 PostgreSQL 多实例、支付宝与微信支付正式商户的交易、签名、渠道查单及退款回执均为 `NOT_RUN`。正式渠道证据待各渠道获批后补齐。I、P 和正式发布均为 `NOT_RUN`。
