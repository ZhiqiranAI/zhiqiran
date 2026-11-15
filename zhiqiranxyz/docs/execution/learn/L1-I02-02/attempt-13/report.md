# D1-0 探针与 N-B/N-C 独立准入准备

2026-11-12（Asia/Shanghai）。D1-0 已准备固定样本和 SAE 一次性 Job 镜像构建上下文。N-B、N-C 的正式入口已冻结在独立候选 `1822acc71a5d195ca374c0531c3b7bac1fff5639`，真实切片结果均为 `NOT_RUN`。

D1-0 采用非 root 的专用 Job，使用 libseccomp 约束转换子进程网络，固定样本覆盖 PDF、DOCX、超页、加密、无效内容。构建上下文从 c89cd5f 取五份样本并校验摘要。已验证 Python 语法及上下文生成。当前本机缺少 Linux 容器构建运行环境，镜像构建和 SAE 实测尚未发生。目标内核是否支持过滤器、转换器在过滤条件下是否可运行、任务是否按界限退出，留给实际 Job 回执。[方案与退出条件](../../../../admission/l1-i02-02/d1-0/README.md) · [输入摘要](./evidence/d1-0-fixtures.json)

独立候选仅注册 N-B 与 N-C。两组使用不同的临时库、登录、RAM 角色和固定对象键。N-B 收窄到 owner 和 web 两个 DB 登录及两个只读业务对象。N-C 保留 Worker 与 Collector 所需的精确读、写和删除动作。计划中 67 个文件摘要、输入大小和策略动作与范围一致。[候选补丁](./independent-runner.patch) · [计划校验](./evidence/packet-check.json) · [准入材料](../../../../admission/l1-i02-02/independent-slices.md)

同 SHA 的 Learn 378 项、WWW 21 项、HTTP/浏览器 58 组通过，候选树和冻结回执已核验。首次默认外层沙箱拦截进程监控，8 项原生转换相关测试失败。随后获准在本机运行相同 F 验证并通过。两组离线准入均拒绝缺授权的输入，使用合成批准时仅报告 `ADMISSION_VALIDATED_NOT_RUN`。[F Gate](./f-gate.json) · [离线准入](./evidence/offline-dry-run.json)

两组建库、初始化、校验、审计、清理与复核共 14 步在本机原生 PostgreSQL 和回环 TLS 通过，临时数据库已移除。此回执的角色、证书与数据均为合成材料。[本机 SQL 回执](./evidence/local-sql.json)

下一步构建 D1-0 镜像并核对 SAE Job、网络与身份实际配置。两组真实验证可分别确认时窗和真实前置，使用相同候选和各自的最小权限运行。L1-I02-02 为 `IN_PROGRESS`。真实云调用为 0，L1-G-I 为 `NOT_RUN`，历史 RV07 原因仍为 `UNCONFIRMED`。
