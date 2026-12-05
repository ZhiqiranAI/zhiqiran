# L2-I02-01 · f1d356a

## 准入与判定

候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d` 在原上海 G 区开发 ECS 和 `zhiqiranxyztest` 完成零派发课程验收。用户批准从 12 月 5 日 23:41 起至 12 月 6 日 24:00，在原开发目标使用已登记身份和合成原件。阿里云基础服务沿用用户人工签收 **PASS**。

同 SHA G-F 和 I01 `DONE` 已核对。六个 `linux/amd64` 制品整包 SHA-256 为 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be`，中央 Auth `0.1.0`。实际八个进程的镜像 ID 与挂载摘要匹配，七个非 Auth 进程有效配置一致。Auth 为本轮独立测试会话重新生成签名密钥，实际配置和环境指纹单独归档。SQL 清单与批准目标基线一致，前向迁移为 0。 [授权](admission/i02-01-authorization.json)

从 ECS 上的干净候选 `zhiqiranxyz/apps/learn` 执行下列命令。预检退出 `0`，返回 `ADMISSION_VALIDATED_NOT_RUN`。正式回执为 **`PASS_I` 1/1**，进程退出 `0`。正式分母为冻结套件的 `L2-TARGET-COURSE` 断言组，该组校验本次开发目标产生的原始业务观测。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission /run/zhiqiran-i02-01-f1d356a/preflight/i02-01-preflight.json --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission /support/admission/i02-01-formal.json
```

[同 SHA G-F](admission/same-sha-g-f.json) · [I01 前置](admission/predecessor.json) · [运行读回](runtime-compatibility.json) · [正式回执](native-receipt.json) · [Vitest 原件](native-vitest.json)

## 课程与个人学习

| 范围 | 实测 |
| --- | --- |
| 首次游客 API | 续权后、发布前公开节与私有节均为 404 `not_found`。发布后首个公开节为 200 `ready`，请求 ID `85e1b8f12cc12231`。首个私有节为 404 `not_found`，请求 ID `2ba4e9b709d1e29e`。 |
| 公共试读与权限 | 游客可读 `what-is-a-prompt` 的 Markdown。游客和已登录无权益账号对同一私有节 `rewrite-a-prompt` 的 HTML 和 API 均为 404。 |
| 获权学员与导师 | 学员可读私有节，续学版本由 10 升至 11，第二会话读回同一报名记录。实践提交为 `submitted`，独立导师反馈 `mentor_confirmed`，跨账号请求 403。 |
| 到期复测 | 北京时间 12 月 5 日 23:59:49 到期，状态 `inactive → due → recorded`，保留独立复测尝试。 |
| ZIP 导出 | 本人 200，`personal-evidence.zip` 为 1,454 字节，SHA-256 `ba0e8ea996b06f906c8416265bf0ee8f3684bbd10ce458a3edd8bb81841b6914`。独立导师直接请求本人导出为 403。 |

原无权益账号兼任限时 PDF 审核人。课节及下载权限仍拒绝该账号。第二节仅保留锁定目录，视频播放权限保持关闭。

[首次公开响应](guest/first-guest-after-publish/what-is-a-prompt.body) · [首次私有响应](guest/first-guest-after-publish/rewrite-a-prompt.body) · [请求和关键角色](request-checkpoints.json) · [五阶段原始观测](admission/course-observed.ndjson)

## PDF、恢复与账本

| 阶段 | GET / HEAD / Range | 字节证据 |
| --- | --- | --- |
| 原件获批 | 200 / 200 / 206 | 16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02` |
| 换源后沿用旧审批 | 403 / 403 / 403 | 有效审批从 1 降至 0 |
| 替换件复批 | 200 / 200 / 206 | 732 字节，SHA-256 `3db7d84e2868e3b20aa539f1d8d800e7ec041c03a87e8388d1aa542e8463a339` |
| 替换件撤权及恢复旧源 | 两组均为 403 / 403 / 403 | 读回原件摘要，有效审批为 0 |

五个业务阶段采集 172 条 HTTP 记录，专项首次游客 API 四条另计。业务观测关闭 19 个会话，课程发布阶段另关闭 3 个。原课程发布指针、草稿、试读及导师权益恢复，17 张受控表的既有行均按快照读回。开发部署回退后八个进程逐一匹配，四入口均返回 200。测试实践和审计记录保留。

批准窗口内读回 0 条新正常派发、0 条修复派发、0 条实际尝试、0 条供应商收据。回退前后对比，正常派发、原生重试、人工重试和费用均为 **0**。

首次启动的宿主时间解析、试读发布探针的 Node 参数和恢复探针的目录校验分别保留失败日志。恢复时核实发布器自动登记的锁定旧视频目录项，按精确条目校验后完成清理。冻结代码、SQL 和验收套件均沿用原候选。

[原件换源](switch-pdf.json) · [恢复回执](restore-controlled.log) · [模型窗口账本](ledger-window.json) · [原始失败记录](attempts/) · [证据摘要清单](SHA256SUMS)
