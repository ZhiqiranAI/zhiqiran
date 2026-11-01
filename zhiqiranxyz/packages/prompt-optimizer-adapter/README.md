# 固定 Prompt Optimizer core 与请求桥接（F10-01/02）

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

只允许服务端引入 `./server`；tool 的服务端转接位于 `apps/tool/src/server/engine-build.server.ts`，当前不注册可执行 Worker 适配器。Node24.12/22 及产物篡改明确拒绝；浏览器入口也拒绝。Docker 仅改固定 Node 标签及必需脚本 COPY，未构建镜像、未配置 CI 或发布；镜像 digest、原生 PG/SSO/provider、真实质量与全部 I/P/RELEASE 保持 NOT_RUN。


## F10-02 请求、传输与持久执行

`src/request.server.ts` 为每次尝试创建独立 PromptService、只读模型/模板端口、ILLMService、缓冲、回调与 AbortSignal。仅复用固定core代码，不复用会话/服务实例；配置深复制并冻结，核对engineBuild/adapterVersion/templateVersion/modelConfigDigest等版本。`prompt-adapter-v1` 与原core构建版本分别登记，原upstream bundle、锁、补丁及core发布字节不修改。

`src/contracts.server.ts` 定义首期文本模式：optimize/iterate的结果须为且仅为 `{"prompt":"非空正文"}`；保留原始 `{{变量}}` 集合，不增加/丢失变量。完整正常结束但JSON结构无效才允许一次格式修复；空白、截断、变量不符和未知结果不自动修复。测试通过真实core的testPromptStream，变量单次字面替换、缺值拒绝。事实与硬约束忠实度不在F按JSON判断，留I质量集。

`src/openai-transport.server.ts` 实现明确配置的OpenAI兼容Chat Completions SSE协议。只接服务端固定endpoint/凭据回调；无env发现、SDK、模型列表探测、自动切换或内部重试。一次send只调用一次fetch；重定向拒绝。每次发送/finish/usage/requestId/operationId/[DONE]分别采集，文本或core onComplete不单独判成功。当前正式HTTP传输 `safeIdempotency=false`；明确429未受理可由共享账本恢复一次，503/断流/缺终止证据不能静默重发。未来可注入具有已证实安全幂等保证的传输，但必须显式登记；声称SDK内部重试的配置拒绝，重复发送事件被视为不确定。

缺失/无效用量，或缓存/音频/推理等计费明细尚未被本价格契约验证时，cost为null，保守预留保留；原数值明细/usageUnknown进入账本。确认完成的有效正文可成功保存，但不能据此声称费用为零或完整价格已验证。只有显式完整用量与冻结价格适用时才计算整数记账成本；迟到用量通过原有特权reconcile幂等对账，不再次派发、不再次收成功次数。

`apps/tool/src/server/prompt-executor.server.ts` 从权威run/snapshot读取输入，经现有sendOnce/共享账本执行优化或迭代。传输恢复复用dispatch/provider key，新增attempt；格式修复新dispatch关联原输出摘要。两者共用父请求的一次追加额度，最多2次尝试，并重新核对权限、预算和原120秒期限。一次恢复后再次发生传输未知即uncertain，供应商实际席位/未知费用继续保留。不能把未归属的provider操作回执用于第二个逻辑dispatch。取消先于保存时只接受迟到成本/结束对账，不交付迟到正文。

core压缩产物由 `scripts/embed.mjs` 包装为服务器源码中的固定字节，`--verify`逐字节核对原发布物；避免构建后在服务器临时目录寻找源码。运行仍校验压缩/展开摘要，不依赖可写解压文件；客户端构建禁止含有core字节或凭据。包内原`build.mjs --verify`保持F10-01产物重现检查。

## Worker配置与验证边界

`createPromptWorker`只处理一个明确固定profile的持久优化/迭代请求；未知profile不领取。`production-worker.mjs`要求显式real、原生产配置契约、TOOL_ENGINE_PROFILE和模型凭据；全部版本/endpoint/worker字段校验后才创建数据库驱动。profile JSON仅包含 `workerId / endpoint / configuration`，configuration由 `createPromptConfiguration(approvedModel, frozenTemplates, maxCost)`生成；模型密钥仅由运行身份经 `TOOL_MODEL_API_KEY` 提供，不写入profile、快照、日志或镜像。启动无自动DDL、种子、健康探测、fixture回退。本轮未执行任何real启动/凭据/数据库/provider动作。

在仓库根目录使用Node24.22.1：

```sh
node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F10-02
node zhiqiranxyz/apps/tool/scripts/run.mjs test:prompt
```

第二条需要已完成tool build；只监听127.0.0.1、使用虚构HTTP/SSE供应商及独立已构建Worker。三个持久run产生4个attempt（两次成功、一次本地取消），另有一次直接core测试探针，合计5次localhost HTTP。后者不是用户run，不计持久成功或真实模型调用。取消后保留一个未获供应商结束证据的实际席位及费用预留，不能把HTTP断开当取消确认。脚本另扫描客户端产物，确认core仅在Worker内。

F10-03仍须验证两个可区分候选、历史schema、队列与在途升级/回退。F11接页面、Unicode码点及完整展开上下文/模型token预算校验、A/B组装与资产；本项不宣称其完成。原生PG/真实供应商协议和幂等/取消/usage/价格、真实质量与部署回退交I；性能和真实使用交P。工具目录仍准备中、普通CI/发布开关保持关闭；F1002不等于可发布。
