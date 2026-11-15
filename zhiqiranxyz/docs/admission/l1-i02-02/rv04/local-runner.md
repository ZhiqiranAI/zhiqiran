# RV04 独立本地 runner

候选 `bbb06edef34331b68ecae383e11c42379646760e` 基于 `fe8175e8043137eb98eb3361ddd6cf5291196f08`。独立入口只接受 `L1-I02-02/RV04` 准入范围、`SYNTHETIC_OFFLINE` 包和本地 fixture。PRE 校验干净候选、审批时窗、输入摘要、身份、班级和预留对象键。RV04 使用 PGlite、本地对象存储和应用现有发布、下载与 ZIP Worker。N-B/N-C 沿用原入口。[执行报告](../../../execution/learn/L1-I02-02/attempt-25/report.md)

## 本地重跑

在已安装工作区依赖的干净候选中执行。每次生成新合成准入包以绑定当前候选和有效时窗。

```bash
cd zhiqiranxyz/apps/learn
rv04_packet=$(mktemp -d)
rv04_admission=$(node acceptance/i0202-rv04/synthetic-packet.mjs "$rv04_packet")
env -i PATH="$PATH" TMPDIR=/private/tmp LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 \
  node --import=./scripts/fixture-guard.mjs scripts/verify.mjs I \
  --task L1-I02-02 --local-run --admission "$rv04_admission"
```

成功时输出 `PASS_RV04_LOCAL_SYNTHETIC`，正式结果为 `NOT_RUN`。命令输出的 `receiptDirectory` 包含本地回执、HTTP/ZIP 事件和测试报告。runner 自动清理 PGlite 和本地对象工作区。合成准入包由调用方管理。

## 正式准入缺项

| 类别 | 待补材料或登记 |
| --- | --- |
| D02 A/B 许可和审阅 | 两版各需权利人或授权代表、教学负责人、发布负责人和独立审阅者的凭据。绑定现有 PDF 与源摘要、渠道、课程与班级、原件及 ZIP 用途、授权有效期。A′ 仅在 A 确认无法获准时启用。 |
| 正式候选 | 登记真实获准的课程、课节、班级、A/B 资产与离线审核入口。冻结首批停用在线预览的运行配置。冻结正式 SHA 后在该提交复核 F 并签发同 SHA 正式 F Gate。 |
| 正式 runner | 注册独立真实 runner，接入 RDS、私有 OSS、Worker 和执行身份。正式 PRE 需读回 TLS `verify-full`、角色、对象键及运行配置。正式 RV04 还需取证教师材料隔离、待批原件与历史预览页拒绝。 |
| 资源和前序 | 绑定实际 RDS 实例、数据库、分权登录和 TLS CA，绑定 OSS 桶、权限、两个 PDF 键、六个 ZIP 键、作业 UUID、请求标识和代次。复核 L1-I02-01 前置回执及清理，登记本轮 L1-I01 准入摘要和只读预检。 |
| 授权和清理 | 登记独立批准、开始时间、停止写入时间、清理截止、执行人和清理复核人。确认写入账本、精确清理范围及短期凭据期限。 |

正式 RV04 与 L1-G-I 均为 `NOT_RUN`。[正式登记方案](./formal-registration.md) · [D02 A/B 待签包](./d02-guide/README.md)
