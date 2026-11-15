# RV04 同 SHA 本地 F Gate 与材料送签

2026-11-13（Asia/Shanghai）。已为干净候选 `189f3ebcb7a4ef3d2c6bd952a201c97eda454559` 签发 `L1-G-F PASS / LOCAL_ONLY`，范围 `L1-I02-02/RV04/LOCAL_SYNTHETIC_ONLY`。复核同 SHA 的 attempt-27 完整 F 回执、35 份归档摘要、24 个变更文件及本地 RV04 回执，重新执行冻结包校验。F 回执记录 383 项 Learn 测试、21 项 WWW 测试、58 组 HTTP／浏览器检查、类型检查和构建通过。用新 Gate 试走正式 profile 离线校验，返回 `RV04_F_GATE`。[F Gate](./f-gate-189f3eb-local.json) · [复核证据](./evidence/f-review.json) · [正式准入拒绝](./evidence/formal-local-gate-denial.json)

D02 A/B 及教师专用探针的签认包已齐备待签。分别记录 PDF、送审源文件和规范源 SHA-256，列明权利、教学、发布和独立审阅四类待签人及缺项。教师探针采用 `189f3eb` 本地用例的固定合成字节，单页已本地渲染读回。A/B 继续待签，B 送审 PDF 字节与原回执一致，A′ 保留为条件替代。[送签清单](../../../../admission/l1-i02-02/rv04/material-signing-package.md) · [字节读回](./evidence/material-readback.json)

正式材料签字、正式同 SHA F Gate、实际资源身份、运行时窗与清理批准仍待补。N-B/N-C 原回执及 RV06 专项回执保留。正式 RV04 和 L1-G-I 保持 `NOT_RUN`。本轮未连接 RDS/OSS，ECS、A 批和 D1-0 继续跳过。[归档回执](./receipt.json)
