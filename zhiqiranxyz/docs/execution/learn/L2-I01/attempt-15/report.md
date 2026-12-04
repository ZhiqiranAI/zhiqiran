# L2-I01 开发目标整包验收

候选 `147c6756ce52d46f196f0fa7d725b0968405debc` 已快进至 `main`，并在上海开发 ECS `i-uf6i1vsrq19akrpa10el` 签收。数据库为 `pgm-uf6hs61s4ln82yw1` 上的 `zhiqiranxyztest`。受限范围为 Markdown 与 PDF。视频和 DOCX 为 `NOT_RUN`。

| 项目 | 实际结果 | 责任方与证据 |
| --- | --- | --- |
| 候选功能与构建 | `main` 同 SHA F08 935/935，命令 24/24，六个镜像构建通过。 | 发布执行人。 [main 工作流](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46274430162) · [同 SHA G-F](./same-sha-g-f.json) |
| 不可变镜像和配置 | 私有仓 6/6 个 OCI 制品摘要与目标实际运行镜像配置匹配，匿名访问被拒绝。 | 发布执行人。 [登记工作流](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46274942387) · [部署摘要](./development-delivery.json) |
| 受限部署冒烟 | 首次 9/10，Tool 请求被 `SUCCESS_QUOTA` 拒绝，物理派发 0。使用另一名既有冒烟账号复验，13/13，两个 Tool 各派发一次。 | 开发目标负责人、发布执行人。 [部署摘要](./development-delivery.json) |
| PostgreSQL 与 SQL | 核对 Learn、Tool 低权限和 TLS。发布 SQL 输入与已登记 SQL 摘要一致，前后数据库结构、作业及权限摘要一致。本轮前向 SQL 执行为 `NOT_RUN`。 | 数据库负责人、发布执行人。 [执行证据索引](./execution-summary.json) |
| I01 整包 | `--validate-only` 通过。正式 runner 退出 `0`，`PASS_I`，7/7。验证交付及目标绑定、数据库、HTTPS、原件取流和 SSO 注销。 | 验收执行人。 [正式回执](./native-receipt.json) · [测试原始结果](./native-vitest.json) |
| PDF 与停切 | 逐页预览 2/2，原件 GET/HEAD/Range 复验完成。撤权后 403/403/403，有效审批 0。四个空闲 Worker 均正常停启并回到原容器。 | 开发目标、课程及原件审核负责人。 [执行证据索引](./execution-summary.json) |

从干净候选的 `apps/learn` 执行，`$I01_ADMISSION` 指向绑定同候选、开发目标与三个摘要的准入文件。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION"
```

第三节继续限制在两个获准冒烟账号。收款和 ADP 关闭。I02 引用此 [L2-I01 / DONE 前置回执](./predecessor.json)。
