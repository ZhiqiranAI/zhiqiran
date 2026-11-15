# RV04 离线准入校验入口

候选 `fe8175e8043137eb98eb3361ddd6cf5291196f08` 已实现独立准入校验。仅接受 `--validate-only`，正式 runner 尚未注册。新候选以 `e98b0e1` 为父提交，原签发的本地 Gate 保持原范围。新候选的正式 F Gate 和 RV04 都为 `NOT_RUN`。[候选和本地回执](../../../execution/learn/L1-I02-02/attempt-24/report.md)

## 调用

在隔离候选的 `zhiqiranxyz/apps/learn` 目录调用。根包 `releaseScope` 须为 `L1-I02-02/RV04`。

```sh
LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 node --import=./scripts/fixture-guard.mjs \
  scripts/verify.mjs I --task L1-I02-02 --validate-only --admission /absolute/path/admission.json
```

此命令用于 `profile=SYNTHETIC_OFFLINE` 的合成材料。成功只输出 `ADMISSION_VALIDATED_NOT_RUN`，其中 `formalResult` 为 `NOT_RUN`。使用 `profile=FORMAL` 校验正式包时要求 `LEARN_ADAPTER_MODE=real`，同样只读本机文件。合成包或本地 F Gate 用于正式准入时失败。省略 `--validate-only` 时返回 `RV04_REAL_RUNNER_NOT_REGISTERED`。

## 包字段

除冻结 scope/plan 外，引用路径相对根 `admission.json` 所在目录，也可使用本地绝对路径。文件引用含 `file` 与原始字节 `sha256`。

| 记录 | 绑定字段 |
| --- | --- |
| 根 `admission.json` | `version=1`、`task=L1-I02-02`、`stage=I`、`releaseScope`、`profile`、`candidateSha`。`configDigest` 是 `i0202.manifest` 的文件摘要，`i0202.localBundleDigest` 是冻结包中 `l1-candidate.json` 的摘要。`receipts` 引用 F Gate 和本轮 L1-I01，逐条绑定结论、SHA 与原文件摘要。 |
| manifest | `version=1`、同 scope/profile/SHA、`planSha256`、`scopeSha256`、`startsAt/runnerStopsAt/cleanupEndsAt`、资源、`runtimeConfig`、`ossRoleBindings`、`ca`、`materials`、`approval`、`preflight` 与原前序回执路径。根 `environmentDigest` 为 `JSON.stringify({resources,runtimeConfigSha256,caSha256})` 的 SHA-256。运行配置声明预览已禁用。 |
| resources | 专用临时库、`verify-full`、测试 OSS 桶、三个独立 DB 登录、角色证据摘要、课程/开课 ID，两个在课班及一个结课班、两个固定 PDF 键、六个首代 ZIP 作业键。 |
| materials | `D02-INITIAL-LEARNER-GUIDE`、两版各自的固定 PDF 与实际导入的规范 UTF-8 源、课程/开课、学员初始用途和 `NON_PRODUCTION_RV04` 渠道。两个源和两个 PDF 分别使用不同摘要。 |
| 每版许可 | `status=SIGNED`，绑定 scope/profile/SHA、版本、文件及源摘要、用途、三班、下载及 ZIP、有效期。权利、教学、发布、独立审阅分别引用签认记录。每项须含签署人、签署时间、签认凭据和权限依据。`useDigest` 是移除 `signoffs` 后许可对象的 `JSON.stringify` SHA-256。独立审阅人须与其他签认人区分。 |
| F Gate、前序、批准 | 正式 Gate 需同 SHA、scope `L1-I02-02/RV04`、`READY` 及可重新校验的 F 冻结包。保留 L1-I02-01 通过和清理的原始文件。L1-I01、批准与预检摘要分别绑定本轮资源、配置、签认材料和时窗。 |

机器校验核对归档凭据、签认状态和绑定。签字真实性和授权资格由签认人与正式准入复核人核实。离线校验没有发起真实预检，也未读取运行时秘密。

正式候选及同 SHA F Gate、A/B 正式许可、批准的课程/开课/班级、实际库和登录、OSS 精确键与角色证明、CA、配置摘要、预检、时窗及清理责任仍待登记。A/B 历史签认包保留，新增读回记录仅确认现有技术证据。[D02 签认复核](./d02-guide/signoff-readback.json) · [正式 runner 登记方案](./formal-registration.md)
