# 固定 Prompt Optimizer core、请求桥接与升级契约（F10）

私有内部包，不依赖公共 `@prompt-optimizer/core` npm 发布。`src/core.server.mjs` 只允许服务端读取经 SHA256 校验的固定压缩产物，Node 必须为 **24.22.1**。`releases/server.d.ts` 是该服务端入口的完整类型，包含正式 ILLMService/PromptService 接口。**F10-02** 已实现请求独立的正式 ILLMService 桥接、流式 HTTP 传输及取消/用量证据；工具页面、A/B业务与资产闭环仍由F11实现，不因桥接通过对用户开放。

`releases/build.json` 固定引擎 buildId、上游提交/core tree、锁、补丁、构建脚本摘要、Node/pnpm/tsup/esbuild、压缩及展开代码、类型和第三方声明摘要。运行产物自包含，只有 Node builtin 外部导入；无需加载 SDK、全局模型环境或浏览器 IndexedDB。代码来源为[内部镜像](../../vendor/prompt-optimizer/README.md)，正式 core 根入口和新增服务端入口均构建 ESM/CJS/DTS，再打包服务端产物。

在仓库根目录使用已经安装的固定 Node：

```sh
nvm use 24.22.1
node zhiqiranxyz/packages/prompt-optimizer-adapter/scripts/source.mjs
node --import ./zhiqiranxyz/apps/tool/scripts/fixture-guard.mjs zhiqiranxyz/packages/prompt-optimizer-adapter/scripts/build.mjs --verify
node --import ./zhiqiranxyz/apps/tool/scripts/fixture-guard.mjs zhiqiranxyz/packages/prompt-optimizer-adapter/scripts/smoke.mjs
node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F10-01
```

`source.mjs` 核对 bundle 后恢复 `.artifacts/mirror.git` 和固定 detached HEAD 的 `.artifacts/source`，按顺序应用最小补丁，拒绝未登记源修改。`build.mjs --verify` 重新执行 core 构建并逐字节比较已冻结产物、类型和许可声明；普通 `build.mjs` 只用于明确制作待审的新固定产物，不自动发布。F 构建和加载子进程均清空继承凭据并拒绝出站。

新机器先显式准备公开依赖；以下 curl 只访问 npm registry，不能在带 F 出站防护的构建命令中自动执行：

```sh
node zhiqiranxyz/packages/prompt-optimizer-adapter/scripts/source.mjs
mkdir -p zhiqiranxyz/packages/prompt-optimizer-adapter/.artifacts/tooling
curl --fail --location https://registry.npmjs.org/pnpm/-/pnpm-10.6.1.tgz --output zhiqiranxyz/packages/prompt-optimizer-adapter/.artifacts/tooling/pnpm-10.6.1.tgz
node zhiqiranxyz/packages/prompt-optimizer-adapter/scripts/install.mjs --registry
```

安装器先核对 pnpm 安装包固定 SHA256（另登记 registry SHA512），从已核对 archive 解包，然后使用原始上游锁 `--frozen-lockfile --ignore-scripts`；不读取 `.env` 或 npm 用户配置。只有显式 `--registry` 才联网，默认 `install.mjs` 为离线复用本包缓存。安装不改上游、tool 或根锁。此处已完成 core 隔离干净安装，不能代替 tool 的干净安装与供应链检查。

tool 构建/运行/.node-version/镜像静态声明均固定 24.22.1；learn 仍声明 `>=22.12.0`，共享包、根锁和 tool 锁保持原字节，影响基线见[兼容清单](../../vendor/prompt-optimizer/compatibility-baseline.json)。本轮未在 Node22 下运行 learn，不据静态未改声明推断已验证。nvm 默认版本随用户追加要求升级，但既有终端若继承旧 PATH 可执行 `nvm use default`。

只允许服务端引入 `./server`；tool 的服务端转接位于 `apps/tool/src/server/engine-build.server.ts`，Worker仅按冻结profile领取；工具目录仍准备中。Node24.12/22 及产物篡改明确拒绝；浏览器入口也拒绝。Docker 仅改固定 Node 标签及必需脚本 COPY，未构建镜像、未配置 CI 或发布；镜像 digest、原生 PG/SSO/provider、真实质量与全部 I/P/RELEASE 保持 NOT_RUN。


## F10-02 请求、传输与持久执行

`src/request.server.ts` 为每次尝试创建独立 PromptService、只读模型/模板端口、ILLMService、缓冲、回调与 AbortSignal。仅复用固定core代码，不复用会话/服务实例；配置深复制并冻结，核对engineBuild/adapterVersion/templateVersion/modelConfigDigest等版本。`prompt-adapter-v1` 与原core构建版本分别登记，原upstream bundle、锁、补丁及core发布字节不修改。

`src/contracts.server.ts` 定义首期文本模式：optimize/iterate的结果须为且仅为 `{"prompt":"非空正文"}`；保留原始 `{{变量}}` 集合，不增加/丢失变量。完整正常结束但JSON结构无效才允许一次格式修复；空白、截断、变量不符和未知结果不自动修复。测试通过真实core的testPromptStream，变量单次字面替换、缺值拒绝。事实与硬约束忠实度不在F按JSON判断，留I质量集。

`src/openai-transport.server.ts` 实现明确配置的OpenAI兼容Chat Completions SSE协议。只接服务端固定endpoint/凭据回调；无env发现、SDK、模型列表探测、自动切换或内部重试。一次send只调用一次fetch；重定向拒绝。每次发送/finish/usage/requestId/operationId/[DONE]分别采集，文本或core onComplete不单独判成功。当前正式HTTP传输 `safeIdempotency=false`；明确429未受理可由共享账本恢复一次，503/断流/缺终止证据不能静默重发。未来可注入具有已证实安全幂等保证的传输，但必须显式登记；声称SDK内部重试的配置拒绝，重复发送事件被视为不确定。

缺失/无效用量，或缓存/音频/推理等计费明细尚未被本价格契约验证时，cost为null，保守预留保留；原数值明细/usageUnknown进入账本。确认完成的有效正文可成功保存，但不能据此声称费用为零或完整价格已验证。只有显式完整用量与冻结价格适用时才计算整数记账成本；迟到用量通过原有特权reconcile幂等对账，不再次派发、不再次收成功次数。

`apps/tool/src/server/prompt-executor.server.ts` 从权威run/snapshot读取输入，经现有sendOnce/共享账本执行优化或迭代。传输恢复复用dispatch/provider key，新增attempt；格式修复新dispatch关联原输出摘要。两者共用父请求的一次追加额度，最多2次尝试，并重新核对权限、预算和原120秒期限。一次恢复后再次发生传输未知即uncertain，供应商实际席位/未知费用继续保留。不能把未归属的provider操作回执用于第二个逻辑dispatch。取消先于保存时只接受迟到成本/结束对账，不交付迟到正文。

core压缩产物由 `scripts/embed.mjs` 包装为服务器源码中的固定字节，`--verify`逐字节核对原发布物；避免构建后在服务器临时目录寻找源码。运行仍校验压缩/展开摘要，不依赖可写解压文件；客户端构建禁止含有core字节或凭据。包内原`build.mjs --verify`保持F10-01产物重现检查。

## Worker配置与验证边界

`createPromptWorker`只处理一个明确固定profile的持久优化/迭代请求及引擎层冻结测试对契约；未知profile不领取。`production-worker.mjs`要求显式real、原生产配置契约、TOOL_ENGINE_PROFILE和模型凭据；全部版本/endpoint/worker字段校验后才创建数据库驱动。profile JSON仅包含 `workerId / endpoint / configuration`，configuration由 `createPromptConfiguration(approvedModel, frozenTemplates, maxCost)`生成；模型密钥仅由运行身份经 `TOOL_MODEL_API_KEY` 提供，不写入profile、快照、日志或镜像。启动无自动DDL、种子、健康探测、fixture回退。本轮未执行任何real启动/凭据/数据库/provider动作。

在仓库根目录使用Node24.22.1：

```sh
node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F10-02
node zhiqiranxyz/apps/tool/scripts/run.mjs test:prompt
```

第二条需要已完成tool build；只监听127.0.0.1、使用虚构HTTP/SSE供应商及独立已构建Worker。三个持久run产生4个attempt（两次成功、一次本地取消），另有一次直接core测试探针，合计5次localhost HTTP。后者不是用户run，不计持久成功或真实模型调用。取消后保留一个未获供应商结束证据的实际席位及费用预留，不能把HTTP断开当取消确认。脚本另扫描客户端产物，确认core仅在Worker内。

F10-03已验证两个可区分候选、历史schema、队列与在途升级/回退，见下文。F11接页面、Unicode码点及完整展开上下文/模型token预算校验、A/B组装与资产；本项不宣称其完成。原生PG/真实供应商协议和幂等/取消/usage/价格、真实质量与部署回退交I；性能和真实使用交P。工具目录仍准备中、普通CI/发布开关保持关闭；F1002不等于可发布。


## F10-03 固定双候选、读取与回退

A保持F10-01原始发布字节：`po-01170aaa4bde-c0e3934b3cea / prompt-adapter-v1`。B为 `po-controlled-b-70f3791b2c1f5af7 / prompt-adapter-v2-controlled`：同一个01170aaa上游提交，加独立identity导出补丁并重新编译真实PromptService，生成不同压缩产物和冻结包装；两个候选不是同一对象的别名。B只用于受控兼容演练，不代表采纳了新上游版本或算法修复。模板标记与版本也在独立fixture中明确区分。选择性bug/功能/模板、依赖、协议及第三方许可审查在 [upgrade-record.json](./contracts/upgrade-record.json)；本轮没有待采纳的上游bug提交，无新依赖或许可证变化。

```sh
node --import ./zhiqiranxyz/apps/tool/scripts/fixture-guard.mjs zhiqiranxyz/packages/prompt-optimizer-adapter/scripts/build-candidate.mjs --verify
node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F10
node zhiqiranxyz/apps/tool/scripts/run.mjs test:upgrade
```

候选B构建只复用A的已核对锁依赖，本地bundle恢复独立源码，不安装、不出站。`build-candidate.mjs`及生成产物参与配方/字节摘要，不能用格式化器改写冻结DTS/包装；制作新候选须显式重建并更新审查记录。全包runner回归01/02/03、重建A/B、执行独立Worker HTTP测试和七阶段持久升级演练；只运行03会得到子任务回执，不能替代全包回执。

[read-contracts.json](./contracts/read-contracts.json)冻结 `tool-run-v0/v1`、`prompt-asset-v0/v1` 的样本及摘要。`history.server.ts` 只读归一化，校验身份、schema、期限、步骤/输出摘要及资产版本链；不迁移原文、不要求旧可执行core仍在。读取先通过现行owner/tool/生命周期授权，资产契约另要求来源当前可读，旧快照不能授予权限。V0资产版本hash为派生值且明确标记；F11-03须据此实现实际资产存储/重开，当前样本不代表已有资产页面。

可信内部 `engines.switchProfile` 用配置/策略双revision CAS核对历史schema及真实run内容；不兼容时持久暂停新建/领取/发送并审计，保持原选择和数据。修复数据/补齐reader后显式重新检查并切换才恢复。切换只影响新run，旧run的完整配置、输入摘要、engineBuild、adapterVersion与原始queue/execution期限不改。claim同时精确匹配build+adapter；旧A Worker继续A队列，回滚后B Worker继续排空B队列。A完成/B未发送的冻结测试对从B恢复，不重放A，也不重置父请求120秒期限；实际业务A/B消息组装和UI仍由F11-02交付。

七阶段脚本使用顺序独立进程打开同一PGlite目录和127.0.0.1 SSE：持久A后SIGKILL→升级B/旧A恢复→回退A/B排空→供应商在途SIGKILL→unknown恢复→显式fixture结束对账。合计7次合成模型HTTP及1次独立结束查询，5次成功、7次attempt；unknown窗口保留席位和费用、不重发，结束对账后仍为uncertain，不补交正文或成功次数。此结果不证明原生PG多实例锁或真实供应商结束协议。

`retireExecution`要求不再用于新建且旧队列/在途/provider席位均排空；这是逻辑停用，当前服务器包仍包含A/B字节。历史reader另按历史/资产/备份TTL和外部权威引用检查，缺外部完整性证据继续保留，函数只提出审查建议、从不删除reader。回退到已停用候选须显式校验并restore原固定二进制，不能因队列排空删除历史读取代码。

生产候选B启动额外要求可信 `TOOL_ENGINE_ADMISSION_FILE`、其独立批准SHA256、`TOOL_SOURCE_SHA`、`TOOL_RUNTIME_STAGE`，精确绑定source/profile/build/adapter/artifact/read contract及阶段Gate和外部授权。I要求L2-G-F/L1-RELEASE，P要求L2-G-I，RELEASE要求L2-G-P/L1-RELEASE；本轮仅验证纯策略反例，不生成真实准入或启动real进程。A原有显式生产配置契约不变，未执行任何生产动作。F10包完成只表示受控引擎/桥接/兼容范围完成；工具发布关闭，L2各Gate、原生PG/镜像/真实质量/部署回退/性能/教学/发布仍NOT_RUN。

## F11-01 输入与完整消息预算

`input-policy.ts`是可供浏览器复用的无Node依赖文本策略；原文/上一版20,000、迭代4,000、测试8,000及变量值合计20,000均按Unicode码点计数，最多20项变量，拒绝不成对surrogate。旧schema和引擎A/B固定发布字节不改。`request.server.ts`抽出同一真实core组装路径，预检捕获正式模板展开后的消息，不调用传输；派发前再次检查，格式修复的assistant正文和修复指令也计入预算。有效输出正文也改按码点检查。

工作坊profile必须显式配置模型的 `contextWindowTokens`、`maxOutputTokens` 和 `tokenBudgetVersion: "utf8-bytes-v1"`；首期受控profile输出默认4,096。模型配置进入原 `modelConfigDigest`/完整run快照，页面只接收可用性和上下文/输出额度，不接收内部配置、endpoint或凭据。旧F10无context字段的快照保持原执行契约，不能通过工作坊入口发起新请求。

`budget.server.ts`的策略为消息role/content的UTF8字节数，加每条32和固定256的保守框架额度，再预留maxOutputTokens；它是显式准入规则，不是通用模型的精确tokenizer，也不保证任意供应商包装开销。可能提前拒绝仍能被真实模型接收的长输入。未知策略/缺配置拒绝；上线前必须在I针对批准provider/tokenizer/包装核验该上界，不能据F测试宣称真实模型上下文适配通过。超限不截断、不换模型，队列创建前拒绝；修复超限在新attempt预留前终结，不浪费第二次发送。

完整工作页、API、来源绑定与受控浏览器演练见 [tool说明](../../apps/tool/README.md)。实际业务A/B组装和资产保存仍留F11-02/03；不把引擎test接口及资产契约样本称为业务闭环。

## F11-02 同条件业务A/B

`comparison-contract.ts`锁定 `prompt-workshop-ab-v1`、固定system和user案例分隔说明；新工作坊profile显式绑定该messageAssemblyVersion，旧 `prompt-core-stream-v1` 快照及F10引擎对照样本仍可读取/排空，但不能经工作坊入口发起新业务compare。core A/B原发布字节、Node/依赖/锁/第三方许可均不改。

`comparison.server.ts`从本人已完成来源构建冻结spec：system模式只换system正文，user案例两侧原样一致且必须非空白；user模式固定system，user为各自展开正文+固定分隔说明+同一 `JSON.stringify(testInput)`，允许显式空字符串。调用必须含testInput，不能省略或自动生成。两个被测展开正文均非空、变量集合一致且缺值拒绝。变量单次字面替换，值中的 `{{...}}`、`$&`、换行和尖括号不递归求值；先计算展开字节上界以拒绝放大，再创建正文，完整消息仍按F11-01保守上下文/输出预留检查。

引擎内部 `literalMessages:true` 只在该组装版本与必配上下文下接收已组装消息，仍调用真实core的testPromptStream，但不再做第二次变量替换，也不应用优化JSON包装或格式修复。两侧的实际消息经真实core预检逐字比较，并冻结messagesDigest；每份完成证据需匹配对应消息、模型配置、引擎/适配器和组装版本，才能保存该步。模型、采样参数和输出上限来自同一快照，当前模型契约不支持seed，未假称供应商支持。

父run顺序A→B，正常2次发送，共用开始执行后的120秒与最多一次追加机会。已确认未受理，或经过显式证明安全幂等的传输恢复才可追加；沿用该步dispatch/provider key、新attempt，父运行最多3次尝试。实际HTTP传输仍safeIdempotency=false；compare没有格式修复或“语义不满意”重试。A成功后永不在原run重发，B失败/未知保留A及实际费用，完整比较成功次数不结算。只有两份有效回答及比较记录原子保存才结算1次成功，回答优劣为NOT_ASSESSED，真实质量留I。
