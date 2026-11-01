# L2-F10-02 请求级 core 桥接受控验收

2026-11-01（Asia/Shanghai）。结论：**DONE / PASS_F1002_CONTROLLED**。F10包仍为 **IN_PROGRESS**，01/02 DONE，03 NOT_STARTED。执行/复核为Codex（BE/AI角色）与自复核，未取得独立人工QA/Gate签署。**L2-G-F / G-I / G-P / RELEASE均NOT_RUN**。

正式源码：`4d986a7fbf02e9993d7c8e0ede12f2bf961ca048`；verificationId：`b96da62c-ec0c-4640-9627-7c5f426c7021`；sourceDigest：`797dabe8ee8bc7665a2675d44f006b19a2d8c944f36ced54205b7ba4f3952db9`。[正式回执](./receipt.json)的sourceBound=true：每个执行输入匹配已提交源码。dirty=true来自既存并行规划文档，运行代码已提交；生成路由文件运行后恢复原字节。此处是F10-02局部工程验收，不是整个AC-TOOL-05/08/11或F10包通过。

## 交付与实际行为

| 交付 | 证据与边界 |
| --- | --- |
| 正式core/ILLMService | system/user优化、迭代和测试均调用冻结core的PromptService流式方法；每次尝试独立创建模型/模板只读端口、ILLMService、buffer/callback/AbortSignal。无根入口配置扫描器、模型SDK或全局会话。模型、采样参数、输出上限、模板、引擎及适配器快照校验/深冻结；不静默换模型。 |
| 流式传输 | 显式endpoint和凭据回调的单次fetch/OpenAI兼容SSE；无SDK重试、模型探测或重定向跟随。发送意图、实际调用事件、provider请求ID/操作ID、finish、usage及DONE分别采集；文本/core onComplete不能单独宣告成功。缺终止或异常协议为unknown→uncertain，保留供应商席位和费用。见[协议依据](./protocol-baseline.json)，这是固定已安装SDK类型依据，不是连接真实供应商的证据。 |
| schema/变量 | 优化/迭代须为只有prompt字段的JSON对象，正文非空；变量原token集合保持，缺失/新增拒绝；测试变量只做一次字面替换、缺值拒绝。空白、截断、变量失效不自动修复。复杂JSON转义导致持久载荷超限时按截断拒绝，不留下无法结算的成功。事实/硬约束语义留I质量集。 |
| 一次追加上限 | 优化/迭代经sendOnce及xyz_ai_*共享事务。安全恢复：原dispatch/provider key加新attempt；格式修复：新dispatch绑定原输出摘要。两者共用父retry_used，最多2次；重验权限、预算、剩余期限。恢复后再结构错误不再修复，修复后再传输不明为uncertain；已成功父请求重放不再次派发。 |
| 费用和回执 | 完整且价格适用的实际token回执按冻结价计算整数成本。缺usage/无效总量、缓存/音频/推理等未验证计费明细均cost=null、保守预留继续保持，不计零账单；数值明细及usageUnknown入账。迟到usage/end可幂等对账，不能复活父请求或再次收成功次数。同一个provider操作不能归属两个逻辑dispatch；冲突回执无法归属时转unknown，不能交付第二份正文。 |
| 取消/期限/撤权 | AbortSignal在等待下一chunk时也能结束本地等待；本地abort、连接断开、超时或租约并不证明provider停止。无停止证明保留实际席位及最大费用；仅可信provider结束/取消回执回收。取消先于保存则迟到结果不交付，只对账。假时钟原120秒期限不重置，过期回执先sweep再只对账；撤权不保存结果。 |
| 正式Worker装配 | createPromptExecutor、固定profile的createPromptWorker、明确real生产入口与HTTP传输已实现。profile/凭据缺失在数据库连接前拒绝，启动不自动DDL/种子/fixture回退。真实profile/运行身份、原生数据库和供应商接入均未执行。普通公开工具仍准备中，management默认无就绪证明，发布开关禁用。 |
| 固定产物/客户端边界 | 原F10-01上游bundle、锁、补丁、core发布物及许可不改；新增服务器固定字节包装，运行仍验压缩及展开摘要。独立已构建Worker从其产物加载正式core，不依赖源码目录；7个客户端JS逐件扫描，不含core压缩字节/桥接哨兵/夹具密钥。Docker仅增加适配包COPY，未构建镜像。 |

入口：[请求桥接](../../../../../packages/prompt-optimizer-adapter/src/request.server.ts)、[契约](../../../../../packages/prompt-optimizer-adapter/src/contracts.server.ts)、[HTTP传输](../../../../../packages/prompt-optimizer-adapter/src/openai-transport.server.ts)、[执行器](../../../../../apps/tool/src/server/prompt-executor.server.ts)、[Worker](../../../../../apps/tool/src/server/prompt-worker.server.ts)、[共享账本](../../../../../packages/ai-execution/src/index.ts)及[运行说明](../../../../../packages/prompt-optimizer-adapter/README.md)。[118条断言映射](./assertions.json)保留原测试名、归属、源码及verificationId，其中本项30条、F09/F1001回归88条。原F1001准入测试的现行标题随已实现任务更新，旧回执字节和旧标题不重写。

## 命令与结果

仓库根目录，Node24.22.1：

```sh
node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F10-02
```

退出0，8个子命令全部成功。以下命令相对apps/tool；完整参数在正式回执，原始日志见[归档](./raw-logs.tar.gz)。

| 子命令 | 实测结果 |
| --- | --- |
| `node --import ./scripts/fixture-guard.mjs ../../packages/prompt-optimizer-adapter/scripts/build.mjs --verify` | 完整core/server的ESM/CJS/DTS重建及F1001冻结产物比较通过 |
| `node ../../packages/prompt-optimizer-adapter/scripts/embed.mjs --verify` | 服务器包装逐字节匹配原core发布物 |
| `node scripts/run.mjs check` | TypeScript及脚本语法通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<本轮目录>/vitest.json` | 118/118，11文件，30新增+88回归，无失败/跳过/todo；见[测试](./vitest.json) |
| `node scripts/run.mjs build` | Web及独立Worker构建通过 |
| `node --import ./scripts/fixture-guard.mjs ../../packages/prompt-optimizer-adapter/scripts/smoke.mjs` | 固定core加载/模板/存储通过，无provider调用 |
| `node scripts/run.mjs test:prompt` | 实际localhost HTTP/SSE +独立已构建Worker，子进程退出0，无未处理取消拒绝或遗留监听 |
| `node scripts/run.mjs check:deployment` | 静态配置通过，enabled=false；无镜像构建/推送/部署 |

[独立进程回执](./prompt-http-worker.json)：3个持久run（优化成功、迭代经一次格式修复成功、本地取消），4个dispatch/attempt；另一次直接正式core测试探针，共5次localhost HTTP。直接探针不是用户run，不计持久成功或用户额度。合成价格下已确认成本60、未知费用预留100；取消后有1个未获provider结束证明的席位保持占用。结果为两次成功；不将HTTP断开当provider取消确认。无实际付费模型或真实费用评测。

本轮未安装/升级依赖，原core安装回执只是固定构建的既有准备依据。根锁、tool独立锁及F1001发布物保持原字节；ai-execution新增可选transportEvidence写入既有JSON账本，无DDL。当前实际消费方仅tool（含其共享教练类别契约回归），learn/www/api未引入该包，不扩大重跑未变的全部应用。真实云、真实provider、生产凭据、远端CI、推送和发布均未执行。

## 失败、保留与未决风险

[开发轮](./prior-development/)保留早期109/113、后续113/113与118/118测试、sourceBound=false阶段回执。初次类型检查暴露联合类型收窄问题，已修正；早期夹具复用了provider操作ID，真实唯一约束拒绝，本轮改为按dispatch区分并增加冲突负例，未放宽约束。适配器期限路径补齐sweep，晚回包不交付。首次监听被本机sandbox拒绝；获准后只对127.0.0.1演练，出站防护始终开启。

独立HTTP演练发现首段文本回调立即abort后，下一轮iterator.next被提前求值，造成未处理AbortError。现先检查signal再延迟调用next，并对待处理fetch/iterator清理加拒绝接收；同一实际HTTP/独立Worker案例正式复跑通过。失败原日志和成功回执分别保留，不把早期失败改为通过。

[保留账](./preserved-inputs.json)逐件核对既有执行回执与F1001原始镜像/锁/补丁/core产物，保持Git blob和SHA256。旧FAIL/BLOCKED/NOT_RUN、原94定义/49项义务保留；L1-G-F只绑定039cd733及原候选，不重绑到本轮L2源码。

[9项移交](./handoff.json)全部NOT_RUN：F10-03双候选/历史与在途升级回退；F11原创页面、Unicode码点和完整展开上下文/模型token预算、A/B与资产闭环；I的真实provider协议/价格/usage/幂等/取消和质量、原生PG/SSO/镜像/供应链；P性能、真实试点与交接。当前HTTP传输要求明确x-request-id/operation ID、finish及DONE；真实供应商差异尚未验证。默认传输不声称安全幂等，也不声称abort已停止provider。复杂计费明细保持未知费用，不能以F的合成价格当真实账单。当前没有F10整包或任何新Gate放行。

实施计划工作区v2.4.13、技术v2.2.13同步29 DONE/97 NOT_STARTED，F10包IN_PROGRESS；本任务只提交相对Git基线的状态增量（计划v2.3.35/技术v2.1.31、29 DONE/85 NOT_STARTED），已有12项认证规划增量保留在工作区，PRD未修改或暂存。下一可执行：**L2-F10-03，仅F**。

元数据复核：`python3 zhiqiranxyz/docs/execution/tool/L2-F10-02/attempt-01/check-evidence.py`；结果见[meta-checks](./meta-checks.json)，完整变更见[文件清单](./changed-files.json)。此复核不执行真实服务或重新签署历史Gate。
