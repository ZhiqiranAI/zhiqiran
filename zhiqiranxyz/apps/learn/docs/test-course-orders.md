# Learn 课程定价与待支付订单

L2-F16-01 使用《提示词基础》的合成样课。购课入口在课程大纲和锁定课节。登录后显示课程售价和付费课节清单，点击“模拟支付宝（测试）”进入待支付收银台。原节作为站内回跳地址保存。本人登录后可在 `/workspace/orders` 找回订单。已有有效权益时，购课页直接回到请求的大纲或课节。

在 `/manage/courses` 读取工作稿后，拥有该课程编辑权限的测试账号可设置人民币分售价和上架状态。销售配置独立于 Markdown。服务端用当前正式快照、付费目录和销售配置生成报价标识，重新核对后保存订单。调价和下架均可使旧报价失效。重复提交同一账号、offering、原节和报价时复用已存在的待支付订单。已生成的订单保留原售价与解锁范围。

[SQL 051](../db/initialization/051-course-test-orders.sql)定义 `learn_course_sales` 和 `learn_course_orders`。订单使用数据库生成的 UUID，记录 `user_id`、`subject_id`、`offering_id`、`amount_minor`、`currency`、`return_path`、`status`、`environment` 及 `channel`。本人详情 `GET /api/orders/{orderNo}` 通过服务端登录身份查找。其他账号请求该订单时返回 404。首期测试态为 `pending_payment / test / alipay_mock`。创建订单只新增订单和审计记录，权益仍由现有课程授权判定。

## 本地复跑与下一任务

从 `zhiqiranxyz/` 运行：

```sh
node apps/learn/scripts/run.mjs test:course-orders
node apps/learn/scripts/run.mjs build
node apps/learn/scripts/run.mjs test:course-orders:browser
```

浏览器命令执行后输出 `handoff.json` 路径，里面包含可重新打开的 PGlite 目录、本人收银台地址和实际订单。使用其中的 `dbDirectory` 重开同一测试环境：

```sh
LEARN_TEST_CHECKOUT=1 LEARN_FIXTURE_DIRECTORY='<dbDirectory>' \
  node apps/learn/scripts/run.mjs start
```

在本地登录页选择“另一合成账号”（`fixture-other`），从本人订单进入待支付收银台。该合成数据使用课程 `prompt-basics`、权益键 `prompt-basics.online`、价格 1,990 分 CNY，回跳 `/courses/prompt-basics/lessons/prompt-basics.model-demo`。购课演示库仍有第 3 节的练习关联，第 2 节不设演示前置，便于下阶段到账后直接验证播放。

051 的初始状态为 `pending_payment`。F16-02 在同一数据库使用已保存的 `order_no` 和订单金额快照接续模拟支付，见[模拟付款与课程开通](./test-course-payments.md)。生产配置拒绝测试标志，数据库也独立约束测试 RPC 只能在本地 fixture 使用。

2026-11-24 本地 F 专项及相关回归通过，共 7 个测试文件、62 项。Chromium 验证了从大纲和锁定节登录购课、订单刷新与重启回读、其他账号隔离，以及编辑者调价和上下架。SQL 051 在本地应用，并通过 Web 运行角色验证了订单边界。

F16-01 回执中的正式商户、模拟到账与自动开通、对账与退款、目标数据库联调、I、P 和正式发布均为 `NOT_RUN`。F16-02 的验证结果另见模拟付款说明。
