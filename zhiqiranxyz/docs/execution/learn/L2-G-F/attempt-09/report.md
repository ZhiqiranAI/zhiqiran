# 首批线上 F08 候选冻结与 L2-G-F 复核

2026-11-25（Asia/Shanghai）。候选 `b80397520477bf18463015dc94f112c019faa431` 的 L2-F08 为 **PASS_F_CONTROLLED**，同 SHA L2-G-F 为 **PASS / READY**，F 开放阻断项为 0。第三轮 F08 与证据复核命令均退出 0。真实 I/P 和正式发布为 `NOT_RUN`。[同 SHA Gate](./gate.json) · [本次证据复核](./f-evidence-check.json)

## 候选和范围冻结

从 `9b1afc5946592681492201656ee962fa2f549305` 在独立本地检出建立 `codex/l2-f08-20261125`。唯一新增提交差异是首批发布清单。采用工作区版本，其中首发为获准非 ADP 范围，真实收款关闭，模拟支付禁用，ADP 保持服务端封闭，ADP 分批开放排在平台实发后。早先 HEAD 清单 SHA-256 为 `a330202895192a0b6a15f1da5525b0284bdc40095b0f44ed89d9e90d49c6c091`，候选清单 SHA-256 为 `692e6a90a6856f9df2db5b6811fe7bdce8b6a94167b155dec1f972ef396a93a9`，与采用的工作区文件逐字节相同。原主工作区的已有改动保留。冻结的 fixture 为 `FIXTURE_ONLY`，正式内容和受众各为 0。[冻结候选](./candidate.json) · [范围与逐文件 SQL 摘要](./scope-and-sql.json) · [本地候选 Git bundle](../../../../../../.artifacts/learn-f08-20261125/candidate.bundle)

| 执行顺序内的 SQL 集合 | 文件数 | 有序清单 SHA-256 |
| --- | ---: | --- |
| Learn 001–054 与 permissions | 55 | `03deccafd01d4519606b75942cb454fd852d1560a7187e307b04531e063fd8de` |
| 共享账本 001 与 Tool 001–008 | 9 | `e14d408ef80ea4d363ec146b7adef8c008c28e4b739e048d9ca0b6181210555a` |
| API Auth 审计 | 1 | `fffe1231f30388572077630f351bdc233ae7f02b4596f71608914ab8d2e2543a` |

## 本轮分母与覆盖

| 应用 | 本轮通过／分母 | 相对 `cfec82f` |
| --- | ---: | ---: |
| Learn | 637／637 | +5 |
| Tool | 267／267 | 0 |
| WWW | 22／22 | 0 |
| API | 21／21 | 0 |
| Shared | 8／8 | 0 |
| 合计 | **955／955** | **+5** |

与历史 950 项按应用、文件和完整测试名逐行比对，950 项全部保留。新增 5 项均为 I02/P01/P02 本地证据校验，覆盖套件和前置、失效或错配证据、质量与真实账本字段、压测样本与恢复计算、P02 的 G-I/P01 前置回执绑定。[逐行历史比较](./historical-comparison.json) · [原始断言矩阵](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-53-58.710Z-b84b0260-9c34-4fef-9f0b-a990d5c0a5cb/assertions.json)

- Tool 的 267 项通过。用当前 F09 注册表对同轮原始 Tool 报告逐条回读，267/267 完全对应，含已补齐登记的 20 个资料问答案例和 1 个工具发布顺序案例。工作坊固定版本链接、资料问答撤权后的引用清除、Worker 重启和资产历史均有同轮浏览器或进程回执。[登记复核](./f09-registry-readback.json) · [固定版本浏览器](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-53-58.710Z-b84b0260-9c34-4fef-9f0b-a990d5c0a5cb/assets-browser.json) · [跨应用与 Worker](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-53-58.710Z-b84b0260-9c34-4fef-9f0b-a990d5c0a5cb/cross-app-browser.json)
- 课程和模拟支付有 27 条登记断言及四组浏览器回执，覆盖 Markdown 编课、单节访问、发布修订及旧链接、原件审批、模拟下单开通、返回原课节、重启补偿、退款与对账。迁移及退役用例覆盖空库、既有库前向升级、旧 Grant/入口拒绝和 ADP 封闭。[课程及支付断言](./course-assertions.json) · [Learn 原始 Vitest](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-53-58.710Z-b84b0260-9c34-4fef-9f0b-a990d5c0a5cb/vitest.json)
- 通过 24 个子命令，复核 1,133 个候选输入、744 个 runner 输入、14 份辅助证据和 324 个归档构建文件。部署为 `PASS_STATIC_ONLY`，真实云调用为 0。[原始 F08 回执](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-53-58.710Z-b84b0260-9c34-4fef-9f0b-a990d5c0a5cb/receipt.json) · [构建归档](../../../../../../.artifacts/learn-f08-20261125/local-builds.tar.gz)

## 失败与未执行

| 轮次 | 结果 |
| --- | --- |
| 1 | 类型检查退出 2。独立检出的依赖链接缺少离线 PGlite 和组件 pnpm 缓存入口。补齐后以同一 SHA 重跑。[原始回执](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-48-34.899Z-a0e1f2d9-9045-49d0-9a42-9663160ccbaa/receipt.json) |
| 2 | 类型检查通过，Learn 测试退出 1。外层沙盒拒绝转换器监控的 `/bin/ps`，原始报告为 608 通过、3 失败、26 未执行。按批准在外层沙盒外同 SHA 复跑，应用内转换器仍走原生沙盒与资源限制。[原始回执](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-49-21.967Z-7011431e-5fa0-426a-88ce-8a0984631404/receipt.json) · [失败测试报告](../../../../../../.artifacts/learn-f08-20261125/repo/zhiqiranxyz/apps/learn/.artifacts/verify/L2-F08/2026-11-25T02-49-21.967Z-7011431e-5fa0-426a-88ce-8a0984631404/vitest.json) |
| 3 | F08 955/955，无失败和跳过。后续证据复核退出 0。两份生成路由在构建时发生变化，已保存差异并恢复候选检出的 Git 字节，独立检出干净。[整轮日志](../../../../../../.artifacts/learn-f08-20261125/f08-run-03.log) · [生成路由差异](../../../../../../.artifacts/learn-f08-20261125/generated-routes.diff) |

独立 F09 runner、独立人工签认、真实 I01/I02、G-I、P01/P02、G-P、正式收款渠道和 RELEASE 为 `NOT_RUN`。目标准入仍待本候选的隔离环境、制品、配置、操作授权和真实执行回执。仓库 Learn GitHub CI 的旧 L1 入口以及实际发布路径缺口沿用任务 3 登记。本轮 Gate 以实际运行的 F08 和同 SHA 证据复核为准。[I/P 与发布交接](./handoff.json) · [交付与取证缺口](../../../../admission/l2-p/first-batch-delivery-checklist.md)

在候选检出的 `apps/learn` 执行，复用锁文件未变的本机缓存依赖。

```sh
LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08
node scripts/review-first-batch.mjs '<本次 F08 回执目录>'
```
