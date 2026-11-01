# 固定 Prompt Optimizer core（F10-01）

私有内部包，不依赖公共 `@prompt-optimizer/core` npm 发布。`src/core.server.mjs` 只允许服务端读取经 SHA256 校验的固定压缩产物，Node 必须为 **24.22.1**。`releases/server.d.ts` 是该服务端入口的完整类型，包含正式 ILLMService/PromptService 接口。正式请求桥接、取消与用量采集尚由 **F10-02** 实现；本包加载成功不代表工具可对用户开放。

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
