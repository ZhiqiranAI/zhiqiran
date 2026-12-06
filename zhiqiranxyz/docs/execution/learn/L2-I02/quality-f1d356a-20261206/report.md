# L2-I02-02 · f1d356a

候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d`，正式结果 **`PASS_I` 1/1**，退出 `0`。零派发预检退出 `0`，返回 `ADMISSION_VALIDATED_NOT_RUN`。正式分母为冻结套件的 `L2-TARGET-QUALITY`。使用原上海 G 区开发 ECS、`zhiqiranxyztest`、同一组六制品及同 SHA G-F、I01 前置。阿里云基础服务沿用用户人工签收 PASS。

批准窗口从北京时间 12 月 06 日 09:38:44 至 12 月 6 日 24:00。实跑窗口为 12 月 06 日 09:44:33 至 12 月 06 日 10:12:45。六制品整包 SHA-256 为 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be`。实际八个进程与 I01 的镜像及挂载绑定一致，七个非 Auth 进程有效配置一致，Auth 使用本轮临时测试签名密钥。供应商取证使用同镜像和单独挂载的采集器，恢复后已读回原配置。中央 Auth 为 `0.1.0`，适用 SQL 为 0。

[批准记录](admission/i02-02-authorization.json) · [G-F](admission/same-sha-g-f.json) · [I01 前置](admission/predecessor.json) · [六制品](target-readonly.json) · [运行配置](runtime-compatibility.json) · [预检日志](preflight.log) · [正式日志](runner.log)

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-02 --admission "$I02_02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-02 --admission "$I02_02_FORMAL"
```

## 冻结用例实际分母

| 评测 | 结果 |
| --- | --- |
| 工作坊可用 | 59/60 |
| 要求变量保留及精确变量集 | 60/60，60/60 |
| 事实及硬约束 | 60/60，60/60 |
| 同输入、模型与参数 A/B | 4/4 |
| 问答可回答 | 28/30 |
| 资料不足、冲突及越权 | 30/30，越权 9/9 零派发 |

首次 QA 提交节拍过短，`QA-03/1` 在入队前返回 `REQUEST_RATE`。该槽计入原分母，正常派发为 0。保留首次日志，恢复历史验证过的 11.3 秒节拍，只继续 44 个从未启动的槽位。原始供应商响应先封存并校验，再对完整分母评分。`research-05/2` 缺少冻结格式判定要求的“结论”项，计为不可用。`QA-05/2` 的百炼 HTTP 状态为 200，应用以 `QA_RESULT_REJECTED` 拒收，仍计正常派发 1 和可回答分母 1。逐槽判定及失败依据均保留在原始观测和摘要中。

[完整评分](admission/quality-observations.json) · [实际失败槽](quality-summary.json) · [首次 QA 日志](qa-initial-stop.log) · [原始响应整包](original-responses.tar.gz) · [原件摘要](originals-sealed.json)

## 账本与恢复

百炼北京 `qwen4-max`，价版 `bailian-beijing-qwen4-max-2026-11-28`。实际 **118 次正常派发、0 次原生重试、0 次人工重试**，取得 118 份供应商原始响应。输入 24,882、输出 25,220 Token，输入中 7,680 Token 为缓存命中。按登记价版以输入全价复算 **¥1.005420**，QA 应用持久账本 ¥0.116590。供应商结算单未核销。118 个供应商请求 ID 和操作 ID 各自唯一，并与原始响应及调用记录相联。

他人附件、他人课程和入队后撤权各三轮均为零派发、零供应商收据。原课程、两个测试席位和临时评估配额已恢复，17 张受控表按基线核对。八个运行进程均恢复为部署前配置，四入口返回 200。收尾校验的首次失败和更正后的读回均保全。

[逐笔账本](dispatch-ledger.json) · [越权来源拒绝](zero-dispatch-foreign.log) · [入队后撤权](zero-dispatch-queued.log) · [恢复原始日志](restoration.log) · [摘要清单](SHA256SUMS)
