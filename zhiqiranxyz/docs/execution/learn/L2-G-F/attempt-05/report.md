# L2-G-F 复审 · L2-I01 准入准备

2026-11-17（Asia/Shanghai），候选 `00ae01c427b250fb1481cb51d19f34f50384760e` 的 L2-G-F 为 **PASS / READY（仅 F）**。真实 L2-I01 准入为 `BLOCKED`，真实联调 `NOT_RUN`。审查由 Codex 本地执行，独立人工签认 `NOT_RUN`。 [本轮 Gate](./gate.json) · [26ce8d4 原 Gate](../attempt-04/gate.json)

## 变更范围与冻结复核

本地提交 `00ae01c` 从 `26ce8d4` 单独收录 L2-I01 runner、用例、交付策略、Tool Web/Worker 构建配方和准备文档。Learn/Tool 数据库 SQL 与父提交一致。原 Gate 回执目录的文件摘要复核一致。冻结时通过进程临时 Git 排除项，仅排除未跟踪的原 `attempt-04` 报告目录。冻结范围的源文件来自同一提交。

按新提交重跑完整 L2-F08，结论为 **PASS_F_CONTROLLED**。921 项通过，Learn 604、Tool 267、www 21、API 21、shared 8。其中准入、runner 与交付相关 F 用例 25 项通过，F 收集真实 I 用例数为 0。类型检查、构建和本机 HTTP/Chromium 冒烟通过。复核 1,055 项候选输入、679 项 runner 输入、295 个本机构建文件、8 份补充回执、562 条历史选择器映射和 L2-GF-001 的两项修复断言。交付静态检查为 `PASS_STATIC_ONLY`。 [证据校验](./f-evidence-check.json)

候选清单 SHA-256 为 `1eddf2361a817cc37d2ddadedc080be915f6082bb4819b12e6e608b484401c6f`，verificationId 为 `1b50987d-5cf7-4a05-b56e-2d050882e477`。 [候选清单](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-16T23-54-30.220Z-ee92b133-760b-4ee2-845b-253ed532ab2d/candidate.json) · [F 回执](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-16T23-54-30.220Z-ee92b133-760b-4ee2-845b-253ed532ab2d/receipt.json)

## 准入边界复审

- 整包和三个 I01 子任务共登记 7 条断言。相同 SHA 的 Gate 证据通过前置校验，`26ce8d4` 的 Gate 添入本候选时得到 `STALE_ADMISSION_RECEIPT:L2-G-F`。缺失目标或使用未授权草案仍被拒绝。未生成真实准入文件。 [本地准入核查](./i01-boundary-check.json)
- L2 策略核验空库或既有库的实际基线，L3 仍校验 L2-RELEASE。Tool Web/Worker 的独立构建目标与生产入口已登记，Flow 保持禁用。镜像构建、推送及实际交付未运行。
- 回放两份完整旧授权脚本均因退役 RPC 缺失返回 `42883`。24 项退役 RPC 均未恢复，线上下载、预览和转换权限仍有效。受控 F 回归继续覆盖首批受众、线上原件审批与 GET/HEAD/Range。L2-GF-002～004 在本候选复核通过。 [旧授权回放](./rollback-check.json)

## I01 仍待满足的条件

1. **经核实的隔离目标与授权。** 登记非生产环境、六个交付单元、中央 SSO、私有 OSS、Learn/Tool RDS、数据库空库或既有库基线、运行角色和 TLS。落实操作者、审批者和窗口，以及两名专用测试用户与已批准原件样本。八项操作继续为 `NOT_GRANTED`。 [隔离目标](../../../../admission/l2-i01/README.md) · [待授权清单](../../../../admission/l2-i01/authorization-request.json)
2. **受审目标记录及交付证据。** 用 `00ae01c` 的干净检出、同 SHA Gate 和审定隔离目标生成正式 `i01Target` 证据，再运行 prebuild 校验。获准后核对基础镜像和锁定安装，登记 Flow/ACR/ECS 及 www 适配，收集真实镜像及全单元产物、配置、迁移、权限和部署后探测证据。真实 I 启动要求绑定同一候选的 `i01Execution`。
3. **真实验收待执行。** 原生 RDS/SSO/OSS/RAM/STS、镜像、真实迁移与回退、Worker 实例和真实 I01 均为 `NOT_RUN`。本轮真实云调用 0，未读取生产凭据、推送或部署。

可用 [冻结证据校验脚本](../attempt-04/audit.py) 核对新 SHA 和 F 回执目录。用 [准入边界复核脚本](./recheck-i01.mjs) 读取 F 回执目录、本轮 Gate 文件和原 Gate 文件，执行纯本地核查。
