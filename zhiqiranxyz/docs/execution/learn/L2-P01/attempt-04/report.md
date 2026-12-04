# L2-P01 准备与临时视频清理

2026-11-29。开发 ECS 和 `zhiqiranxyztest` 沿用 `68c1c79`，同一目标的三个摘要及 G-I 原始回执摘要见[状态记录](./status.json)。旧候选和 G-I 的历史证据可查。[G-I 签收](../../L2-G-I/attempt-01/gate.json)

| 项目 | 本轮实际结果 | 责任方与证据 |
| --- | --- | --- |
| 目标与账号 | 回读 20 个专用测试账号，40 条工具权益。未扩授第三节或原件权益。 | 目标与身份负责人。工作区 `.artifacts/i02-01-candidate-20261129/p01-admission-20261129/account-proof.json`。 |
| 隔离恢复资源 | 专用 PostgreSQL 库通过 TLS 空库检查，业务角色无法连接。新 OSS 桶为私有且为空。实际备份和恢复为 `NOT_RUN`。 | 数据库与存储负责人。同目录 `restore-db-created.json`、`restore-bucket-stat.log`、`restore-bucket-contents.log`。 |
| 百炼 | 本轮窗口批准 18 次正常派发，重试另行报批。已核对免费额度自动停止，实际派发 0 次。 | 模型与预算负责人。同目录 `scope.json`、本地受限 `bailian-free-raw.private.log`。 |
| 临时视频 | 停止 MP4 上传并取消分片。用 `aliyun oss rm` 删除本轮 10 份 VTT，按专用前缀回查 0 个对象、0 个未完成分片，桶版本控制未启用。本地删除 MP4、字幕、编码缓存及素材生成脚本。 | Codex。同目录 `video-cleanup-receipt.json`、`video-cleanup-objects-after.log`、`video-cleanup-multipart-after.json`、`video-cleanup-versioning.log`。 |
| P01 准入和实测 | 准入 `BLOCKED`。正式 `--validate-only` 为 `NOT_RUN`，退出码空置。负载和实际恢复为 `NOT_RUN`，执行 0/2。 | 发布负责人。冻结更新后的候选，取得同 SHA G-F、G-I 和有效 P 授权后，重新封存准入文件。 |

视频后续采用阿里云流媒体。P01 按 20 个活跃学习会话、15 个工具父请求、页面与同步样本及实际隔离恢复口径推进。[新版 P01 口径](../../../../admission/l2-p/first-batch-p-readiness.md)

## 更新候选的本地回归

基于 `68c1c79` 冻结候选 `22239a2`。从干净候选的 `apps/learn` 执行 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08`，再执行 `node scripts/review-first-batch.mjs <F08 回执目录>`。两条命令均退出 0。实际通过 **937/937** 断言和 **24/24** 条运行命令。26 条旧视频断言记为跳过。保留模拟支付浏览器和 Tool 本地依赖布置的早期失败回执，定向修正后完成整套复跑。附带清除本轮本地课程回归生成的 96 份媒体夹具副本。源码中的原夹具及历史回执可查。

发布清单、候选制品清单及 SQL 摘要由[状态记录](./status.json)引用原始 F08 回执和复核。新候选的 GitHub 校验、目标部署、联调和 P01 准入仍为 `NOT_RUN`。
