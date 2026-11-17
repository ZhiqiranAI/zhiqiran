# L2-I01 开发阶段本地验证

从 Learn 包目录运行：

```sh
node scripts/verify.mjs I --task L2-I01 --development --admission /absolute/path/admission.json
```

加 `--validate-only` 只核对准入材料。运行使用本地 fixture、内嵌 PGlite、注入的 SSO/对象传输和受控 Worker。子进程使用网络限制及独立环境，只执行登记的业务用例。

- 线上 PDF 原件使用注入的预览数据走完审批，核对获准学员的 GET、HEAD、Range 和返回字节，并验证跨账号拒绝、撤销、换源及失权。
- Learn 与 Tool 核对中央会话、注销及旧会话拒绝。Learn 和 Tool 的 Worker 用例覆盖租约、撤权重查和停止取新任务。
- RDS 实例、TLS、白名单、ACL、双库角色，以及真实迁移和部署证明均退出本地范围。

## 准入材料

使用干净的候选 checkout。将准入 JSON、Gate 回执及获批目标文件放在工作树外。准入 JSON 沿用 `version: 1`、`task: "L2-I01"`、`stage: "I"`、`candidateSha`、`configDigest` 和 `environmentDigest`。设置 `releaseScope: "L2-I01-development"`，在 `receipts["L2-G-F"]` 附同 SHA 的 `result: "PASS"`、`sha`、证据路径 `evidence` 及文件摘要 `evidenceDigest`。在 `i01Target` 附目标文件的 `file` 和 `sha256`。路径相对于准入 JSON 所在目录。

目标文件使用 `version: 1`、`id: "L2-I01-development-target"`、`result: "APPROVED"`、与准入一致的 `candidateSha` 和 `configDigest`。由 `delivery-policy.mjs` 的 `fingerprint(target)` 计算 `environmentDigest`。 `target` 包含本地环境标识 `environment` 和 `isolation: "local-fixture"`。`authorization` 登记实际 `operator`、`approvedBy`、有效 `startsAt/endsAt` 及以下 `scopes`。

- `original-approval`
- `target-probe`
- `test-session-logout`
- `worker-health`

成功结果为 `PASS_I01_DEVELOPMENT_LOCAL`，`realIntegration` 和 `rdsChecks` 均为 `NOT_RUN`。正式 I01 入口及准入回执契约维持现行规则。
