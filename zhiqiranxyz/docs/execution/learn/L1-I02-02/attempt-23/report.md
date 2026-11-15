# RV04 本地 F Gate 签发与 D02 A/B 签认准备

2026-11-12（Asia/Shanghai）。对干净候选 `e98b0e1d2f65397a961787b672ff5483ef4d7da8` 重新执行 `verifyFrozen`，复核 attempt-22 的 34 份归档摘要、五个改造文件及五组 RV04 本地用例。原同 SHA F 证据含 383 项 Learn 测试、21 项 WWW 测试及 58 组 HTTP/浏览器检查。本轮签发 `PASS / LOCAL_ONLY`，精确范围 `L1-I02-02/RV04/LOCAL_SYNTHETIC_ONLY`。正式准入继续要求正式候选的同 SHA Gate。[签发回执](./f-gate-e98b0e1-local.json) · [本轮核验](./evidence/f-review.json)

选定 D02 初始学员指导。A 为现有 102,272 字节 PDF，B 为本轮新写源稿生成的 88,692 字节预制 PDF。A/B 的文件和课程源摘要均不同，阶段、学员用途及 G-V0 后发边界相同。两版各一页，本机读回源、SHA-256 和 PDF 文本，并完成渲染检查。B 已具备送审字节。A 权利不足时需另编获准 A′ 并重新冻结两版。目前 A/B 的权利、内容、发布和独立审阅签字均待登记。[A/B 签认包](../../../../admission/l1-i02-02/rv04/d02-guide/README.md) · [源摘要读回](./evidence/d02-source-readback.json)

正式登记方案已固定切片 scope、拟注册的唯一正式测试文件和 PRE/RV04 断言、许可与候选校验、六个 ZIP 作业固定键的确定方法、三班验证及清理条件。实际正式 SHA、已签许可、runner、资源、时窗和批准尚未绑定。本轮正式 RV04 与 `L1-G-I` 保持 `NOT_RUN`，未连接 RDS/OSS。ECS、A 批和 D1-0 跳过，N-B 和 RV06 原回执保留。[正式登记方案](../../../../admission/l1-i02-02/rv04/formal-registration.md)
