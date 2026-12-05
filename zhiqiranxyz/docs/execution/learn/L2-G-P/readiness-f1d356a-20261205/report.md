# L2-G-P 签发核对

**BLOCKED，待签。** 2026-12-05（北京时间），核对候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d`。L2-G-F 同 SHA **PASS**，F08 为 941/941，命令 24/24，封存摘要校验通过。[G-F](../../L2-G-F/signed-f1d356a-20261205/gate.json) · [机器可读核对记录](readiness.json)

P01、P02 按用户决定引用人工签收，两项均为 **PASS**，无需补跑。P01 原签收绑定 `5e90486`，本轮引用其人工结项决定。P02 人工签收记录关联 `f1d356a`。阿里云基础服务沿用用户人工签收 PASS。[P01 签收](../../L2-P01/manual-pass-5e90486-20261205/receipt.json) · [P02 签收](../../L2-P02/manual-pass-f1d356a-20261205/receipt.json) · [基础服务签收](../../../../admission/aliyun-foundation-acceptance.md)

## 实际缺项

| 缺项 | 核对结果 |
| --- | --- |
| 同 SHA G-I | 现有最近一次签收绑定 `5e90486`，`f1d356a` 缺少集成通过和与实际目标绑定的 G-I 回执。[既有 G-I](../../L2-G-I/signed-5e90486-20261205/L2-G-I.json) |
| 六制品和整包 | Learn、WWW、中央 Auth、Converter、Tool Web、Tool Worker 均缺少可核验的 `f1d356a` `linux/amd64` 镜像 ID 和不可变摘要，整包 SHA-256 也缺失。私有制品前缀列举退出 0，返回 0 个对象。构建曾启动，本轮云助手探针在执行前返回 `ClientNotRunning`，构建终态待回读。[构建启动及历史进度](../../L2-P02/prompt-targeted-f1d356a-20261205/report.md) · [云助手原回执](ecs-build-read.json) · [OSS 原输出](oss-list.stdout) |
| 同 SHA 配置与环境 | 需要六制品对应的目标实例运行组合、`configDigest` 与 `environmentDigest`，并与 G-I 回执逐项一致。共享 `compose.yaml`、`runtime.env` 的历史文件摘要已记录，候选启动与运行摘要未取得。[共享基线记录](../../L2-P02/prompt-targeted-f1d356a-20261205/build-last-progress.stdout) |

本轮操作限于本地证据和目标只读核对。G-P 未签发，P01、P02 未重跑，模型派发 0，未推送或发布。
