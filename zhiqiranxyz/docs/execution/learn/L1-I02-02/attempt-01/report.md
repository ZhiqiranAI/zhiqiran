# L1-I02-02 本机验证与准入准备

2026-11-11，北京时间。复用候选 `23f1dfda29704bf5a89cd76768cad8b00b356fe0`。候选的同 SHA F Gate 已通过源码、输入和证据复核，原 Gate 仍绑定 L1-I02-01。前序实测 `bc14354b-10bb-4e6d-8adf-767efabe273c` 的两项正式断言与清理结果均通过，本机重算了其 21 份归档证据的 SHA-256。[前序回执](../../L1-I02-01/attempt-10/report.md) · [本机准入核对](./evidence/local-admission.json)

本机 fixture 重跑覆盖 Learn 360 项、www 21 项、HTTP／浏览器 58 组，以及类型检查和构建。RV01–RV09 的本机证明覆盖权限、阶段内容、发布代次、派生件、冲突、回收、转换、委托和交付门禁。首次默认沙箱运行在 `/bin/ps` 上遭宿主沙箱拒绝，相关转换与预览套件失败或未完成。受控重跑清空继承环境中的凭据，保留 fixture 出站限制和转换子进程沙箱。详细运行状态见本机回执。[本机执行记录](./evidence/local-f-runs.json) · [逐项断言](../../../../admission/l1-i02-02/assertions.md)

本机直接调用正式入口使用的注册及准入校验，确认三项拒绝行为。`selectSuite("I", "L1-I02-02")` 返回 `MISSING_STAGE_ASSERTIONS:L1-I02-02`，原 `-01` 准入回执返回 `CANDIDATE_NOT_ADMITTED`，仅改回执任务名后通用入口仍返回 `MISSING_IMAGE_DIGEST`。后者是该入口的当前约束。要使用本机隔离运行方式，需为 `-02` 注册正式测试并实现对应的独立准入校验，再冻结执行候选和绑定同 SHA F Gate。[本机准入核对](./evidence/local-admission.json)

已列出三个数据批次的精确数据库、角色与对象键权限草案，每批拟用 60 分钟并预留至少 20 分钟清理。真实测试 SSO、Linux 转换及 RV09 的 Flow/目标验证单独列项。RDS、OSS、RAM、SSO、Flow 和目标环境本轮均未操作。[审批草案](../../../../admission/l1-i02-02/README.md) · [资源范围](../../../../admission/l1-i02-02/scope-draft.json)

`L1-I02-02` 为 `IN_PROGRESS`，真实准入 `BLOCKED`，真实断言 `NOT_RUN`。`L1-G-I` 为 `NOT_RUN / NOT_ASSESSED`。
