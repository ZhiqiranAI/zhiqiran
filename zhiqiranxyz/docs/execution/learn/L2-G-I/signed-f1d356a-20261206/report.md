# L2-G-I 开发集成签收

候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d`，**PASS**。签收原上海 G 区开发 ECS 上的首批 Markdown、审批 PDF、个人学习链路、提示词工作坊和资料问答。阿里云基础服务沿用用户人工签收 PASS。 [签收回执](L2-G-I.json) · [证据索引](evidence-index.json)

| 前置证据 | 实际分母 | 结果 | 原始回执 |
| --- | ---: | --- | --- |
| G-F | 941/941 | PASS | [Gate](../../L2-G-F/signed-f1d356a-20261205/gate.json) · [验收原件](../../L2-G-F/signed-f1d356a-20261205/native-receipt.json) |
| I01 | 7/7 | DONE | [验收原件](../../L2-I01/formal-f1d356a-20261205/native-receipt.json) · [签收](../../L2-I01/formal-f1d356a-20261205/predecessor.json) |
| I02-01 | 1/1 | PASS_I | [课程原件](../../L2-I02/course-f1d356a-20261206/native-receipt.json) |
| I02-02 | 1/1 | PASS_I | [质量原件](../../L2-I02/quality-f1d356a-20261206/native-receipt.json) |
| I02-03 | 1/1 | PASS_I | [恢复原件](../../L2-I02/recovery-f1d356a-20261206/native-receipt.json) |

同 SHA 六制品整包 SHA-256 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be`，架构 `linux/amd64`，中央 Auth `0.1.0`。配置摘要 `6bf1d766f278b742c32aaf3300243d822b36d83663be498c4efd5ab71edfc0d2`，环境摘要 `1561a014072eae2a8f8e41838491a27ded67083fdccf37e82f09ab417f572f71`。各次八个进程的镜像和挂载匹配，七个非 Auth 进程有效配置和环境摘要匹配。每次隔离演练的 Auth 临时签名密钥差异均在证据索引中引用原始读回。 [六制品原件](../../L2-G-P/fleet-f1d356a-20261205/image-readback.json) · [本轮运行读回](../../L2-I02/recovery-f1d356a-20261206/startup.json)

I01 的首次游客 API 503 和资料问答冒烟未确认记录保留。I02-01 的首次发布后公开 API 读取为 200，I02-02 已完成同 SHA 两工具质量评测。 [I01 原记录](../../L2-I01/formal-f1d356a-20261205/execution-summary.json) · [首个公开响应](../../L2-I02/course-f1d356a-20261206/guest/first-guest-after-publish/what-is-a-prompt.json) · [两工具质量](../../L2-I02/quality-f1d356a-20261206/quality-summary.json)

I02-03 已回退原开发部署并恢复 A、试读、测试席位及配额，八个进程和四个入口已读回。P01、P02 沿用人工签收。 [恢复读回](../../L2-I02/recovery-f1d356a-20261206/restoration.log)
