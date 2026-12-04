# L2-I01 开发目标整包验收

候选 `b0e5a054197ebe8ea67e697155d1380febe3adf1` 在上海开发 ECS `i-uf6i1vsrq19akrpa10el` 受限运行。PostgreSQL 实例为 `pgm-uf6hs61s4ln82yw1`，Learn 和 Tool 使用 `zhiqiranxyztest` 和独立低权限角色。授权窗口从 2026-11-30 14:07:55 至 2026-12-01 14:07:55，均为北京时间。正式验收为 `DONE`，退出码 `0`，`PASS_I`，7/7。 [I02 可引用前置回执](./predecessor.json)

| 项目 | 实际结果 | 责任方与证据 |
| --- | --- | --- |
| 候选与交付 | F08 936/936，命令 24/24。`main` 同 SHA 构建完成，开发冒烟 13/13，6 个私有 OCI 制品与目标实际镜像配置一致，匿名读取均被拒绝。 | 发布执行人。[F08](./same-sha-g-f.json) · [main 构建与部署](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46364849328) · [私有镜像登记](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46365765275) |
| PostgreSQL 与迁移 | 先通过构建前准入，然后在既有库单事务执行 SQL057。7 个既有函数更新，试用名单表启用 RLS，Web 角色直接访问被拒绝。复测采集角色的两个指定入口已授权。计算并绑定前后结构及实际 SQL 组合摘要。 | 数据库负责人、发布执行人。[部署和迁移摘要](./development-delivery.json) |
| 目标探测 | 四个开发域名在回环入口 TLS 通过，Learn 和 Tool 真实健康检查通过，四个 Worker 停启均退出 0 并恢复原容器。 | 开发目标负责人。[执行证据索引](./execution-summary.json) |
| 原件及注销 | 独立角色完成两页 PDF 预览审核。学员 GET、HEAD、Range 为 200、200、206，撤权后均为 403，有效审批为 0。隔离 runner 的两个会话均已注销。 | 原件审核负责人、验收执行人。[执行证据索引](./execution-summary.json) |
| 正式整包 | 从目标上的干净候选运行，准入退出 0，正式退出 0，断言 7/7。 | 验收执行人。[正式回执](./native-receipt.json) · [原始测试结果](./native-vitest.json) |

实际命令在干净候选的 `apps/learn` 执行，`I01_ADMISSION` 指向绑定同 SHA、镜像、配置和环境摘要的准入文件。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION"
```

开发 HTTPS 入口仅监听回环地址，正式结果覆盖该开发隔离路径。第三节改用原合成材料中的 Markdown 正文与 PDF，仅原两名冒烟账号可见，访客 404。P01 两节 Markdown 仅 20 名专用学员可见。视频和 DOCX 为 `NOT_RUN`。模拟收款入口拒绝、ADP 封闭。生产发布及公网延迟为 `NOT_RUN`。
