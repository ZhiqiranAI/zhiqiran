# L2-I01 · f1d356a

## 正式结论

2026-12-05 在原上海 G 区开发 ECS 上完成候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d` 的正式 L2-I01。冻结 runner 退出 `0`，七项通过，任务状态 `DONE`。阿里云基础服务沿用用户人工签收 `PASS`。[正式回执](native-receipt.json) · [Vitest 原始回执](native-vitest.json) · [前置回执](predecessor.json) · [同 SHA G-F](same-sha-g-f.json)

在 ECS 的干净候选 `zhiqiranxyz/apps/learn` 执行。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission /run/zhiqiran-i01-f1d356a/preflight/prebuild-admission.json --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission /support/admission/l2-i01-admission.json
```

| 执行 | 退出码 | 结果 |
| --- | --- | --- |
| 准入预检 | 0 | `ADMISSION_VALIDATED_NOT_RUN`。 |
| 正式首次启动 | 1 | Vitest 在只读依赖挂载下无法写入 `.vite-temp`，断言未启动。 |
| 正式复跑 | 0 | 仅为 `.vite-temp` 增加临时内存挂载。同 SHA、同制品、同准入包，冻结断言 7/7。 |

[预检](preflight.log) · [首次启动](runner-first-attempt.log) · [正式日志](runner.log) · [准入包](admission/l2-i01-admission.json)

## 运行绑定与实际检查

| 项目 | 读回 |
| --- | --- |
| 制品 | 六个 `linux/amd64` 镜像，与实际八个进程的镜像 ID 匹配。Converter 另以同镜像做两项运行探测，2/2。整包 SHA-256 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be`。中央 Auth `0.1.0`。 |
| 正式配置摘要 | `6bf1d766f278b742c32aaf3300243d822b36d83663be498c4efd5ab71edfc0d2` |
| 环境摘要 | `1561a014072eae2a8f8e41838491a27ded67083fdccf37e82f09ab417f572f71` |
| 开发数据库 | `zhiqiranxyztest`。Learn 和 Tool 的低权限运行角色以 TLS 只读通过。候选 SQL 清单 SHA-256 为 `217c82732b9cf2370732938b974700299a614dd8dc7b839b71e49b6d02846e1a`，与目标已批准基线一致。本轮适用前向 SQL 为 0。 |
| HTTPS 与 SSO | WWW、Learn、Tool、Auth 4/4 返回 200。冻结断言覆盖跨应用 SSO、外来来源拒绝和指定会话注销。 |
| Worker 与 PDF | 四个 Worker 的停启检查通过。两页合成 PDF SHA-256 为 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`，16,301 字节。正式读取 GET、HEAD、Range 依次为 200、200、206。另一测试身份遭拒。撤权后 GET、HEAD、Range 均为 403。 |

[六制品](../../L2-G-P/fleet-f1d356a-20261205/image-readback.json) · [实际配置和镜像](admission/runtime-config-binding.json) · [数据库角色](runtime-db-roles.jsonl) · [入口、Worker 和 Converter](app-probes.log) · [PDF 证据](pdf-observations.json)

首次 PDF 探针在审批成功后因漏装探针所需的样本前置图而提前退出。补齐同一已发布草稿的前置图后，沿用该审批完成读回。两个结果均归档。

## 首次游客观测

首次续权后游客 HTML 为 404。原 API 探针误用 `/api/learner/courses/…/lessons/…`，收到路由层的 HTML 404。其原始响应和摘要已保留。发布后正确的 `/api/courses/…/lessons/…` 返回 JSON 404，状态为 `not_found`。

恢复原发布后，零派发定向重做一次临时续权。首个游客 HTML 为 404，首个正确的课节 API 为 **503 `DATABASE_UNAVAILABLE`**，请求 ID `0202cee7340f0477`。该响应保留在专项原始分母中，课节 API 的瞬时可用性仍待查。专项结果单独于冻结 runner 的 7/7 记录。专项后再次读回试读权益及课程基线已恢复。[原始响应摘要](execution-summary.json) · [专项 503 原文](first-guest-repeat-api.json) · [专项现场日志](first-guest-repeat.log) · [发布后 404 原文](canonical-guest-after-publish.json)

## 模型账本与收尾

| 工具 | 父请求 | 实际状态 | 正常派发 | 原生 / 人工重试 | 已入账费用 |
| --- | --- | --- | ---: | ---: | ---: |
| 提示词工作坊 | `99b07652-2865-4150-bb85-1e4ccc0f60df` | 成功，百炼北京 `qwen4-max` 回执 `3a7a867a-9af1-90d9-90da-ea5da18210fc`，输入 165、输出 126 Token。原始 SSE 9,467 字节。 | 1 | 0 / 0 | ¥0.005430 |
| 资料问答 | `c39afa9b-7b86-47bf-8a15-d4057b235ff6` | `uncertain / PROVIDER_UNKNOWN`。有派发意图，探针实际外发为 0，供应商原始响应缺失。 | 0 | 0 / 0 | ¥0.000000 账面入账 |

价版 `bailian-beijing-qwen4-max-2026-11-28`。合计 1 次实际正常派发、原生和人工重试各 0、应用账本 ¥0.005430。资料问答冒烟留待独立定向复核。本轮未重排或重试该父请求。[原始账本](tool-ledger-raw.json) · [供应商原件摘要](execution-summary.json)

安全归档空锁经事务、归档 head 和 OSS 摘要核对后按单独批准移存，三个原写入进程已恢复。PDF 已撤权，原课程发布指针、草稿、试读与 Tool 权益已恢复，八个运行进程镜像、配置、环境及挂载摘要与部署前逐一相同。本轮临时私有副本已清除。[空锁处置](archive-lock.log) · [课程与 PDF 恢复](recovery.jsonl) · [Tool 权益恢复](tool-rights-restoration.log) · [部署回退](rollback.log) · [私有副本清理](cleanup.log)

本次签发范围为冻结 L2-I01。当前同 SHA 的 I02-01、I02-02、I02-03 和 G-I 仍待正式证据。P01、P02 沿用人工签收。
