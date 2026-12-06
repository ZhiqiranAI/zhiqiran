# L2-I02-03 · f1d356a

候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d`，**`PASS_I` 1/1**。零派发准入退出 0，返回 `ADMISSION_VALIDATED_NOT_RUN`。同 SHA 正式验收退出 0，运行冻结断言 `L2-TARGET-RECOVERY`。本轮在原上海 G 区开发 ECS 和 `zhiqiranxyztest` 执行。阿里云基础服务沿用用户人工签收 PASS。

批准窗口从北京时间 12 月 06 日 10:37:12 至 12 月 6 日 24:00。本轮使用已登记的六个 `linux/amd64` 制品、中央 Auth `0.1.0`，整包 SHA-256 为 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be`。八个进程的镜像与挂载匹配同 SHA I01，七个非 Auth 进程的有效配置和环境摘要匹配。Auth 临时测试签名密钥造成有效摘要变化，实际摘要单独归档。适用前向 SQL 为 0。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I0203_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I0203_FORMAL"
```

[批准与范围](admission/i02-03-authorization.json) · [预检](preflight.log) · [正式回执](native-receipt.json) · [执行与运行摘要](execution-summary.json)

## 撤权与 Worker 恢复

- 合成 PDF 生效后 GET、HEAD、Range 分别为 200、200、206。完整原件 16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`，Range 字节与原件一致。主动撤权后三项均为 403，四个测试会话均关闭。首次观察器在登录前因证据 JSON 结构退出，修正观察器后完成全组观测。 [PDF 原始观测](pdf-observations.json)
- 历史引用在授权期内返回 200，主动撤销该课程席位后返回 403，未返回受限正文。旧委托在注销后同样返回 403。 [历史引用与委托](historical-reference-before.log) · [实际撤权读回](late-worker-and-reconciliation.log)
- QA 原容器发生实际重启，PID 和启动时刻变更。同一请求从 `running` 转为 `uncertain / LEASE_EXPIRED_WITH_PROVIDER`，重启前后只存在一次物理尝试。晚回包后保持 `uncertain`，结果未交付。两次重复对账均读回 5 条账本记录和同一份供应商回执。 [Worker 与晚回包原件](late-worker-and-reconciliation.log)

## A→B→A 与实际领取

B 仅入队一次。切回 A 后保留了请求 `84a6ca5d-6ce0-48bd-a3fa-17ec3d462aa4`、快照摘要 `3a42e9cf493e052b89c8178e54533f2a004a247df2c6354915bcebb5f03f329d` 和截止时间（Unix 毫秒）`1796525259776`。首个 B Worker 因挂载目录权限退出、零领取和零派发。修正本轮挂载权限后，同一请求在既有截止时间前由同制品 B Worker 领取。租约轮次 1，实际正常派发 1 次，终态 `succeeded`。A、B 的历史均可读取，兼容 Worker 已移除，A 配置摘要与切换前一致。 [首个取证](b-first-worker.log) · [原请求继续领取](b-same-parent-continuation.log) · [A/B 历史](a-b-final-history.json)

## 账本与恢复

百炼北京 `qwen4-max`，价版 `bailian-beijing-qwen4-max-2026-11-28`。实际 **4 次正常派发、0 次原生重试、0 次人工重试**，4 份供应商回执。输入 686、输出 174 Token，应用账本 **¥0.012080**，供应商结算单未核销。 [逐笔账本](dispatch-ledger.json) · [目标原件包](target-originals.json.gz) · [原件清单](target-originals-manifest.json)

临时评估配额、测试席位、课程原发布指针和草稿已恢复，17 张受控表通过读回。原开发运行回到 `001a9023ed4a5e9ff0bb0c98e7a3d1682f80001a`，八个进程与部署前一致，四个 HTTPS 入口均返回 200。临时安全引用与回退定时器已清理。 [恢复读回](restoration.log) · [归档校验](SHA256SUMS)
