# L2-I01 复验交接

候选 `68c1c79e1dbc94f64c6365cd76e07e246e44bfa5` 基于 `806971b`，交付目标为开发 ECS `i-uf6i1vsrq19akrpa10el` 和 RDS `pgm-uf6hs61s4ln82yw1` 的 `zhiqiranxyztest`。批准人在工作区对话授权开发范围，执行人为 Codex。本次样课和原件操作按既有角色的有效窗执行，最晚到北京时间 2026-11-30 09:48:09。

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 同 SHA L2-G-F | `PASS`，962/962 项断言、24/24 个执行入口。950 仅作历史比较，首批清单为 `FIXTURE_ONLY`。 | [Gate 回执](./same-sha-g-f.json) · [独立复核](./g-f-validation.json) · [GitHub 原始运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46245638582) |
| I01 构建前校验 | `ADMISSION_VALIDATED_NOT_RUN`，退出 0。 | [Runner 输出](./i01-prebuild-output.log) · [入参](./prebuild-admission.json) |
| SQL056 | 已在指定既有库以 TLS 提交，数据库回读确认安全边界、历史试用和退役路径。开发试用表初始化为空。 | [迁移回读](./migration-sql056.json) |
| 六个私有镜像 | 已从同 SHA `main` 镜像作业登记，逐项核对不可变摘要。 | [交付清单摘要](./manifest-review.json) · [私仓描述符](./registry-descriptors.json) |
| `main` 自动部署尝试 | `NOT_RUN`。首次 F08 浏览器用例失败，第二、三次 LibreOffice 校验和错误，部署作业均跳过。 | [脱敏记录](./main-fixture-attempts.json) · [GitHub 原始运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46246945582) |

目标 Tool 回放的第一次使用了旧请求 ID，已重绑本候选冒烟的真实请求并复验通过。[两次回放记录](./tool-replay-retry.json)

首次原件审批探测沿用旧审批指纹，返回 409。通过审核接口重读现行指纹并核对获准 PDF 字节摘要后，重新审批、取流和撤销均通过。[原件两次探测](./sample-review-retry.json)

正式整包首轮为 `FAIL_CLOSED`、6/7。隔离 runner 的原件 Range 断言失败，审批已撤销，旧 GET、HEAD 和 Range 为 403。[首轮摘要](./formal-first-attempt-summary.json) · [原始断言](./native-formal-attempt-1-vitest.json)

正式整包第二轮为 `FAIL_CLOSED`、6/7，原件断言在跨账号拒绝环节失败。获准身份的普通 HTTPS 和隔离后续探测均返回 Range 206，审批随后撤销。[第二轮摘要](./formal-second-attempt-summary.json) · [原始断言](./native-formal-attempt-2-vitest.json)

## 开发部署与正式 I01

通过同 SHA G-F 后，以已登记的 `main` 镜像制品 `15304417239` 走私有交付前缀和固定 Cloud Assistant 命令。`main` 自动部署的历史失败保留在上表。私有归档 SHA-256 和 ECS 当前发布状态已回读。 [归档校验](./private-archive-verification.json) · [部署回读](./current-deployment.json) · [受限冒烟](./new-deployment-smoke.json)

实际命令从干净候选的 `apps/learn` 执行。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION"
```

正式 runner `PASS_I`，退出 0，实际 7/7，失败 0，未执行 0。覆盖目标准入、已运行交付组合、Learn PostgreSQL、Tool PostgreSQL、目标 HTTPS、获准原件流及 SSO 注销。复验后原件审批已撤销，旧 GET、HEAD 与 Range 均返回 403，匿名访问第三节返回 404。 [I02 前置回执](./predecessor.json) · [原始 runner 回执](./native-receipt.json) · [原始断言](./native-vitest.json) · [目标证据索引](./execution-summary.json) · [原件 HTTP 状态](./formal-http-trace.json)

| 摘要 | 值 |
| --- | --- |
| `imageDigest` | `sha256:243c1e527990125318e951024f140c9f26838605f7c66e6fe1e5b36b4d9f1292` |
| `configDigest` | `1c87a2c19a2195af29ab08bbf08f7b934f56f32f7f328b7be62a6ace6d1911e0` |
| `environmentDigest` | `c20ae3837e15d67512c69c03402d4eca918d5de007128b95a1689f94b8f26dfb` |
| SQL056 | `3a8d403d8489c1ae5743558975c7a6099d2477e1baf4e16ea32942e7e3243fff` |
| SQL 交付集合 | `8c59836f6bf2d7ce654b9bdf542254e76d34c2da4094f3a22d2b7f0a30af929a` |
