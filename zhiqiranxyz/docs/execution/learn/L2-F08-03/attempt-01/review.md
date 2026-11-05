# L2-F08-03 首批候选冻结及整包验收

- `L2-F08-03` 与 `L2-F08` 为 `DONE / PASS_F_CONTROLLED`。源码 `3158131e2a17d20a6677cbabf398239418545dcd`，验收 ID `42de4256-faa3-435b-8c9d-901b133913a1`，Node `v24.22.1`，候选摘要 `29df4cfa55e5372d628e3231267baed641ea8cf8b391fc3391340fcf90c7e918`。冻结范围摘要沿用 01/02，历史回执的源码与结论保持原样。
- 本轮命令 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F08`。`--task L2-F08-03` 登记为同一受控入口。本轮 learn 701/701、tool 267/267、www 21/21、api 21/21、shared 8/8，共 1018 项，失败、跳过和待办均为 0。类型、受影响应用本机构建和回环冒烟均通过。实际生产凭据、真实云和真实模型调用为 0。
- [适用断言与完整测试列表](./assertions.json) 将首批十包的 11 份历史回执和 587 条适用选择器映射到本次测试结果。旧回执只提供来源和断言定义。认证业务测试作为本机兼容回归，认证业务开通及 F07 保持在后续范围。
- 两个工具均有独立使用回归，覆盖无课运行、共享限额、跨域引用及撤权。Learn 的双身份、双班、双模式串通自学前置、导师反馈、复测及成果。迟到回调保留核账但不能提交已取消、撤销或过期的结果。提示词 A/B、引擎及成果历史兼容回退另有重启和浏览器证据。
- ADP FDE 继续关闭。匿名、普通用户、课程编辑及旧授权的直达和写入、蓝图/题库、模考及 Worker、下载导出均受服务端围栏约束。原作答及成绩继续保留。客户端静态扫描和旧路由约束由浏览器/SSR 回归补充。
- [冻结候选](./candidate.json) 含本机构建文件清单（learn 203、tool 40、www 60、api 59），Learn 包含 Web/Worker，Tool 包含 Web/Worker。目标转换器镜像与目标 API/SSO 联调待验。兼容 SQL 文件清单为 learn 46、tool 8、api 1、execution 1，包括 Learn SQL044/045 与运行角色权限，Tool 及共享账本迁移，和 API 认证基线。锁文件、源代码及只读共享依赖见[输入清单](./candidate-inputs.json)。
- [引擎与模板记录](./profiles.json) 来自本次构建的 Worker，包含工作坊模板 ID 和摘要、A/B 装配版本及问答执行版本。两个注册核心核验固定压缩包和解压后摘要，候选 B 仍限受控兼容。I 阶段另行冻结真实提供方、价格和配置，合成质量数据仅验证结构。
- [移交清单](./handoff.json) 保留正式课程及受众待核对、L1 素材权利、真实身份/SQL/对象权限及模型质量、负载恢复和试点等未验事项。实际 `L1-RELEASE`、独立授权和当前 `L2-G-F` 仍是 L2 实际联调前置。本轮无目标部署、镜像推广或外部发布。
- `L2-G-F` 下一步正式评审，仍为 `NOT_RUN / NOT_ASSESSED`。其他未验 Gate、I/P 及 RELEASE 保持 `NOT_RUN`。`L1-G-F` 仅保留原 `039cd733` 候选结论。首批范围不包含 ADP FDE 开放，`L2-F07-01` 继续暂缓。

## 变更文件

- `apps/api/vite.config.ts`
- `apps/learn/acceptance/first-batch-handoff.json`
- `apps/learn/acceptance/first-batch-predecessors.json`
- `apps/learn/docs/first-batch-admission.md`
- `apps/learn/scripts/first-batch-freeze.mjs`
- `apps/learn/scripts/first-batch-local.mjs`
- `apps/learn/scripts/first-batch-profiles.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/tool/src/server/document-qa-worker.server.ts`
- `apps/tool/src/server/worker-entry.ts`
- `apps/www/scripts/verify-local.mjs`
- 更新文档导航、开发实施计划、学习应用技术方案和覆盖与阶段复核记录，并封存本目录证据。

[主回执](./receipt.json) · [回环问答](./cross-app-browser.json) · [引擎回退](./upgrade-process.json) · [提示词 A/B 重启](./prompt-comparison-process.json) · [原始报告与日志](./raw-results.tar.gz)
