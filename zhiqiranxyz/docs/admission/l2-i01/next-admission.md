# 首批 L2 放行依赖与 I01 最少交接

2026-11-27（Asia/Shanghai）。当前候选 `b80397520477bf18463015dc94f112c019faa431`，同 SHA G-F 已通过 955/955 项。用户已取消 I01 新建专用双测试库及其隔离要求，确认采用现有开发 RDS 和已迁移的 ECS，进入开发部署准备。历史 W2 双空库流程停止作为准入项。I01 真实执行仍为 `NOT_RUN`，生产结论 `NO-GO`。 [同 SHA G-F](../../execution/learn/L2-G-F/attempt-09/gate.json) · [当前部署准备](../../execution/learn/L2-I01/attempt-04/report.md) · [发布放行结论](../../execution/learn/L2-RELEASE/attempt-01/go-no-go.md)

## 按依赖顺序处理

| 顺序 | 阻断及需要取得的下一份证据 |
| --- | --- |
| 1 · 开发部署准备及 I01 构建前准入 | 核对 ECS 交付入口、Learn/Tool 实际连接和既有库基线。登记目标映射、应用配置、四个 HTTPS Origin、两名专用测试身份及批准窗口，组装同 SHA 准入资料。 |
| 2 · I01 目标执行 | 预检通过后按批准动作构建登记、应用适用 SQL、隔离部署并取证。绑定六单元的实际制品、配置与环境，归档 I01 实测并签出 `DONE`。 |
| 3 · I02 → G-I | 以同环境、同制品取得课程、两工具质量和实际费用、撤权和恢复证据，再签出 G-I。 |
| 4 · P01 | 同候选 G-I 与获准的负载、模型预算和隔离恢复窗口齐备后执行性能及恢复，签出 P01 `DONE`。 |
| 5 · P02 → G-P | 复用同目标合格证据，按实际交付路径演练，完成角色回归、迁移回退及值守，签出 G-P。 |
| 6 · RELEASE | 确认已验制品、正式变更授权、生产入口和窗口、备份回退、开放范围及值守。GO 后受限启动、冒烟并按序开放。生产入口可并行核实。 |

正式 Learn 课程和原件按实际许可逐条登记，待签收条目保持关闭。真实支付、ADP 开放和 L3 按各自后续安排。[生产发布单](../../execution/learn/L2-RELEASE/attempt-01/production-release-order.md)

## 现在最少提供三项

1. **交付入口。** ECS `i-uf6i1vsrq19akrpa10el` 和 RDS `pgm-uf6hs61s4ln82yw1` 已指定。登记实际构建服务、不可变制品位置，以及 ECS 的受控拉取与启动方式。
2. **连接和测试身份的安全引用。** 提供现有目标配置或秘密注入位置，覆盖 Learn 和 Tool 的实际连接、运行角色、TLS CA、HTTPS/SSO 及测试身份。允许两项连接使用同一既有库。两名专用测试身份区分获准下载学员与指定可注销会话。
3. **这一轮允许的动作与窗口。** 给出操作者、批准人、开始和截止时间，或引用已有批准记录。先收集目标资料时只需授予对应的只读范围。正式 I01 构建前校验要求 `target-probe`、`readonly-sql`、`test-session-logout` 在有效窗口内同时获准。注销范围限指定测试会话。

你也可以直接给一份已经批准、覆盖上述信息的目标记录或工单引用。请用安全配置引用交接连接与会话。实际目标映射、库指纹、基线、范围与配置摘要由执行方从受信来源收集和计算。构建推送、SQL 写入、部署、OSS 写入及恢复的相应批准留到实际目标和动作清单明确时。当前无需提供生产发布批准或 I02/P 的模型预算。

## 已复用与已完成的准备

| 已有资料 | 本轮处理 |
| --- | --- |
| 同 SHA G-F、候选、原始回执、首批范围和 65 个冻结 SQL 文件 | 已核对候选、范围与 Gate 引用摘要。源 SQL 清单可直接用于选取适用迁移，实际子集由目标基线决定。[冻结清单](../../execution/learn/L2-G-F/attempt-09/scope-and-sql.json) |
| 已指定的开发 ECS 与 RDS | ECS 已在 RDS 所在 VPC。现有公网连接保留，私网 TLS 以证书覆盖名称校验通过。实际应用连接、两项数据库角色及配置摘要待绑定。 [现有目标实测](../../execution/learn/L2-I01/attempt-03/report.md) |
| 八项历史人工测试确认及 W1/W2 | 历史原始结果按实际环境、候选、操作及覆盖匹配引用。W2 SQL 包保留旧审批边界，当次专用双库设计退出当前准入。 [人工确认](./manual-test-confirmation.md) · [历史 W2 SQL](./w2-sql/README.md) |
| 原件和运行单元 | 复用本地合成 PDF 16,301 字节和六单元注册。原件的目标用途、对象绑定和账号权限在目标阶段登记。[测试资产清单](../../release/first-batch-content-checklist.md) · [运行单元](../../../apps/learn/deploy/units.json) |
| I01 预检文件 | 已预填当前候选与冻结摘要，实测目标及授权保留空值。新增本地组装器复用冻结候选的验证函数。未授权草稿实测被拒，未生成准入。隔离临时合成输入验证组装器可被冻结 runner 接受，仅作本地格式验证。临时测试文件已移除。[预填目标](./prebuild-target.pending.json) · [组装器](./prepare-i01-prebuild.mjs) |

## 收到已批准资料后的本地组装

从仓库根运行，`I01_TARGET_APPROVED` 指向取得的已批准目标文件，`I01_PACKET` 为新证据目录。组装器按原字节封存目标及同 SHA Gate，核对候选和首批范围，计算摘要并写出预检文件。生成文件本身仅供预检，实际云端操作随各自批准和窗口执行。

```sh
node zhiqiranxyz/docs/admission/l2-i01/prepare-i01-prebuild.mjs \
  "$I01_CANDIDATE_CHECKOUT" "$I01_TARGET_APPROVED" "$I01_PACKET"
```

从同 SHA 候选的 `apps/learn` 执行以下检查。预检通过后按有效动作授权推进，归档真实执行原始证据再进入 I02。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 \
  --admission "$I01_PACKET/prebuild-admission.json" --validate-only
```
