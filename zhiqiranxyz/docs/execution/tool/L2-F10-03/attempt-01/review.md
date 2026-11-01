# L2-F10-03：固定双候选兼容、恢复与F10包级验收

结果：**L2-F10-03及L2-F10整包 DONE / PASS_F_CONTROLLED**，范围仅引擎/适配包受控F。源码提交 `f05f79ecb223630851c7defe6ae8d5dd370a0767`；verificationId `97ccb098-c89b-44d3-a553-53ec593bcd75`；Node `v24.22.1`；sourceBound=true。全局dirty=true来自既有并行规划文档，执行源逐项与该提交相等。实现/自审为Codex BE/AI角色，独立人工QA未分配，不代签阶段Gate。

## 实现与范围

- 保留A原upstream bundle、锁、补丁、固定core及许可字节。B从同一01170aaa上游SHA独立恢复源码，加identity导出补丁并重新编译真实PromptService；产物/导出/adapter/profile及fixture模板版本可区分，不是A对象别名，也不代表采纳新上游版本或算法质量提升。
- 冻结运行和提示词资产V0/V1只读契约与样本；按原始schema归一化、校验步骤/输出hash/身份/版本链，读取不依赖可执行引擎。现行owner、tool、生命周期和来源权限仍必须满足。资产仅为contract sample，实际资产存储/重开交F11-03。
- 增量且可重复前向SQL003；可信内部控制通过双revision CAS与共享事务锁切换新建profile。旧队列/输入digest/快照/期限不重写；新建重新核对当前配置，claim精确匹配engineBuild+adapterVersion。未知schema或已知schema内容损坏时提交暂停/审计，修复后显式检查才恢复。
- 重启从A已提交/B未发送处继续B，保留父期限及追加尝试上限。回滚A后B Worker继续排空旧B；供应商在途未知不重发，费用/席位保持到明确结束对账，结束不把uncertain改成功。
- 可执行版本停用需新建已切走、队列/在途/provider席位排空；历史reader另受存量历史、资产/备份TTL及完整外部引用约束。当前只逻辑停用，不删除A/B二进制或reader；回退到停用候选须显式恢复固定二进制。
- B的未来real启动要求独立批准的精确source/profile/artifact/read-contract准入与对应I/P/RELEASE Gate。这里只测试纯策略及拒绝路径，未生成真实准入、未启动real进程。工具仍准备中，部署/普通CI开关关闭。

[升级审查记录](./upgrade-record.json)逐项登记内部补丁、无待移植上游bug、未合入功能、fixture模板、锁/协议兼容及第三方许可。[读取契约](./read-contracts.json)登记四种schema与样本hash；真实候选质量变更必须在I重跑受影响完整质量集，性能留P。

## 验证命令与结果

在仓库根目录执行：

```sh
/Users/anray/.nvm/versions/node/v24.22.1/bin/node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F10
python3 zhiqiranxyz/docs/execution/tool/L2-F10-03/attempt-01/check-evidence.py
git diff --check
```

全包runner的10条命令均exit0：

| 命令标签 | 内容 | 结果 |
| --- | --- | --- |
| core-build | A正式core/server ESM/CJS/DTS及固定产物逐字节重现 | PASS |
| core-embed | A服务端固定包装核对 | PASS |
| candidate-b-build | 独立B构建、类型、许可、固定包装重现 | PASS |
| check | tool TypeScript与路由类型检查 | PASS |
| test | 137测试/12文件，无失败、跳过、todo；19项F1003+118回归 | PASS |
| build | tool Web与独立Worker构建 | PASS |
| core-load | 固定真实core无云服务加载/调用探针 | PASS |
| prompt-http-worker | 回归F1002，已构建Worker，5次localhost HTTP | PASS |
| upgrade-restart-rollback | 七阶段独立进程、两次预期SIGKILL、持久升级/回退 | PASS |
| deployment | 静态Docker/交付单元/禁发布边界 | PASS；镜像未构建 |

[正式回执](./receipt.json)、[原始测试报告](./vitest.json)、[137项断言绑定](./assertions.json)、[执行源清单](./source-inputs.json)、[局部冻结候选](./f10-candidate.json)。候选scope为 `F10_ENGINE_ADAPTER_PACKAGE_ONLY`，不是完整L2候选或Gate；[原始日志包](./raw-logs.tar.gz)包含10命令日志、七阶段进程日志、构建日志及开发失败。

A：`po-01170aaa4bde-c0e3934b3cea / prompt-adapter-v1`；B：`po-controlled-b-70f3791b2c1f5af7 / prompt-adapter-v2-controlled`。A压缩SHA256 `257443ef26ebd693bb5d4fdeb6768a52cb83d91122b14c5dec63c3369d94ff0d`；B为 `d4a16a463830a7e162433df6ee6500e2a1e391c3c2c5420666e7cd61efc9411f`。详见[A构建回执](./build-receipt.json)、[B构建回执](./candidate-b-receipt.json)。两候选使用同一Node/pnpm/上游锁，根/tool锁不改。

## 关键验收矩阵

| 断言 | 受控实证 | 实际结果与边界 |
| --- | --- | --- |
| 历史读取/权限 | READERS/READ-AUTH/CORRUPT-KNOWN-SCHEMA | V0/V1不变；跨owner/tool、删除、来源撤权、摘要损坏拒绝；实际资产页面留F11 |
| 固定旧队列 | QUEUED/CAS + upgrade phase | B不能领取A；旧A Worker可继续；幂等旧请求保持原快照 |
| A完成/B未发送 | PARTIAL/INTEGRITY/DEADLINES + partial-crash/upgrade | A真实core结果提交后SIGKILL，重启只发B，lease epoch递增，原期限/输出/dispatch不变 |
| 回退 | ROLLBACK + rollback phase | 新A与旧B队列共存；B排空；B历史及旧V0可读，不回滚数据 |
| 不兼容数据 | HALT/CORRUPT-KNOWN-SCHEMA/COMPATIBILITY-RESUME | 升级和回退均阻断；暂停事务提交，显式恢复，不清用户历史 |
| 未知在途 | unknown-crash/recover/reconcile | 持久发送意图后SIGKILL；恢复不重发；1席位/100合成费用预留；单独fixture结束查询后席位0，父仍uncertain |
| 分离清理 | RETENTION/BACKUPS + reconcile | 排空前拒绝停用；排空后逻辑停用但历史reader保留；未知外部引用保守拒绝删除；显式restore后才能回退 |
| 前向扩展/真实准入 | FORWARD/REAL-GUARD/ADMISSION/RUNNER | SQL重复不重置暂停/数据；无精确批准不能把B当真实Worker；未知任务/空集合/未过Gate拒绝 |

[进程实测回执](./upgrade-process.json)七阶段顺序独立进程使用同一PGlite目录，并实际监听127.0.0.1 SSE：seed→partial-crash→upgrade→rollback→unknown-crash→recover→reconcile。两次SIGKILL为预期检查点。7次合成模型HTTP与1次独立结束查询分开计数；最终7次attempt、5次成功、140合成记账成本。unknown父在结束对账后不增加成功次数。客户端7个产物检查未含A/B core，生产凭据/真实云/真实模型调用均0。[过程快照](./upgrade-state.json)保留原队列/期限/A步骤；不打包可变数据库目录。

另行回归的[F1002 HTTP回执](./prompt-http-worker.json)是5次HTTP（4次持久attempt+1次直接core探针），与上述7次升级请求分开。其取消样本仍保留1个未知席位/100合成预留，不能将两组独立数据库账本合并为零风险。

## 保留、状态与后续

[保留清单](./preserved-inputs.json)按任务前 `6af34aa` Git blob及SHA256核对所有既有execution、原upstream/A构建与许可文件，含原94定义/49项未验、失败与Gate回执；不改旧回执来匹配新注册测试标题。开发初期类型/fixture设置失败、格式化生成DTS导致的一次B重现失败、未提交源码试跑保留在 [开发证据](./prior-development) 及日志包；修复后才提交和正式验收，不能用试跑的sourceBound=false替代正式回执。

实施计划、技术方案、复核记录、文档导航和应用说明已同步：F10三个子任务及包DONE；共10包/30子任务DONE；下一 **L2-F11-01** READY，仅F。已有并行认证规划保留在工作区，本任务提交只含对应状态增量；[文档输入摘要](./task-document-inputs.json)分别记录工作区与任务提交候选。[变更文件清单](./changed-files.json)覆盖源码提交和本次证据/文档。

**Gate：NOT_RUN。** L1-G-F仍绑定原039cd733及原候选；L2-G-F/I/P及其余未验Gate、三次RELEASE没有提升。[9项未决移交](./handoff.json)：原创UI/输入上下文和业务A/B/实际资产重开交F11；原生PG角色/TLS/多实例/前向SQL、SSO、干净tool安装、镜像、真实供应商协议/计费/取消/质量及真实部署升级回退交I；性能、真实试用/教学/运维交P；发布仍需独立准入授权。本轮没有生产凭据、真实云连接、push、外部发布或真实服务探测。
