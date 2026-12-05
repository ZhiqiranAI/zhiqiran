# L2-P02 正式业务回归与发布演练

**正式结果 `FAIL_P` 1/2，退出 1。** 候选 `5e904861de4bd8c4c7a5cb76c0167ad01f16bea8`。同候选 G-I 和 P01 人工签收前置均通过绑定校验。预检退出 0，返回 `ADMISSION_VALIDATED_NOT_RUN`。L2-G-P 待通过的演练回执。[预检](raw/preflight.stdout) · [原生裁决](native/verdict.json) · [原生报告](native/native-vitest.json)

## 正式断言

| 断言 | 结果 | 实际观察 |
| --- | --- | --- |
| `L2-TARGET-COURSE` | PASS | 游客公开 Markdown 200。游客及登录无权益账号访问私有节均为 404，获权账号 200。同一学员独立会话续学，完成提交、导师反馈、实际到期复测与本人 ZIP，跨账号 403。初次迁移因同一课节条件返回 409，改用同目标的独立个人实践后，迁移关联与成果对照通过。到期复测获得实际 API 待办与本人提交关联，collector 独立投递记录为 0。 |
| `L2-TARGET-REHEARSAL` | FAIL | 私有备份、旧 Worker 停切、SQL 基线与空计划、同制品受限启动、兼容回退完成。启动和回退两轮的工作坊均返回 `variables_missing`，资料问答均成功。发布开放与值守接收未启动。回退轮复核了 SSO、课程角色、撤权、Worker、两工具及关闭边界，个人 ZIP 独立回退复跑未采集，课程组保留实际 ZIP 证据。 |

合成 PDF 初始及换源重批后 GET/HEAD/Range 均为 200/200/206，分别核对 16,301 与 732 字节及相应 SHA-256。换源使旧审批失效，撤权与原件恢复后 GET/HEAD/Range 均为 403。启动与回退后 Learn 和 Tool SSO 响应均为 200，注销成功。两轮收款入口、模拟支付管理路由、ADP 及退役路径均拒绝。[课程原件与观测](admission/course.json) · [演练步骤与原件](admission/rehearsal.json)

## 实际模型账本

百炼北京 `qwen4-max`，价版 `bailian-beijing-qwen4-max-2026-11-28`。工作坊两份原始响应均保留 `{{name}}`，同时加入请求中没有的 `{{variable}}`。候选的变量集校验因额外占位符将两次标记为 `variables_missing`。两笔失败计入原分母，费用按实际回执列账。[逐笔账本及原始响应](admission/dispatch-ledger.json)

| 轮次及工具 | 实际结果 | 输入／输出 Token | 费用 |
| --- | --- | --- | --- |
| 启动 · 提示词工作坊 | 失败 | 150／169 | ¥0.006570 |
| 启动 · 资料问答 | 通过 | 172／32 | ¥0.002680 |
| 回退 · 提示词工作坊 | 失败 | 151／137 | ¥0.005620 |
| 回退 · 资料问答 | 通过 | 173／32 | ¥0.002690 |

正常派发 **4/4**，原生重试 **0**，人工重试 **0**，供应商回执 **4**，待对账 **0**，合计 **¥0.017560**。历史两条仍占应用席位的终态尝试已比对既有供应商回执，本轮没有改动其账本，也没有旧 Worker 有效租约。[账本核对](admission/dispatch-ledger.json) · [历史终态引用](raw/held-provider-seats-r2.json)

## 恢复结果

开发 ECS 已回退至 `001a9023ed4a5e9ff0bb0c98e7a3d1682f80001a`，八个运行进程匹配演练前摘要，四入口在开发机 TLS 代理上的健康检查均为 200。已回读课程原发布指针、草稿、试读和权益，撤权 UUID 保留数据库生成的新代数。37 条测试会话中活动会话为 0，合成原件有效审批为 0，短期输入材料已清理。私有 PostgreSQL 备份与合成原件备份均已封存。阿里云基础服务沿用用户人工签收 PASS。[恢复汇总](restore-summary.json) · [备份与空计划](raw/prestart.json) · [云助手取证](invocations.json) · [基础服务签收](../../../../admission/aliyun-foundation-acceptance.md)
