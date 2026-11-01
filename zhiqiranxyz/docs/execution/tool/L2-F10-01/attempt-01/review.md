# L2-F10-01 固定 core 构建受控验收

日期：2026-11-01（Asia/Shanghai）。结果：**DONE / PASS_F1001_CONTROLLED**。F10 包为 **IN_PROGRESS**，02/03 未开始。执行与复核均由 Codex 完成，未取得独立人工 Gate 签署。**L2-G-F / I / P / RELEASE 均 NOT_RUN**。

源码：`bf1041a26845c181bb536f1cdcb49264d90494e0`；verificationId：`25259fef-b128-4450-91c1-e3dd78e497a7`；sourceDigest：`bbe388be4e2031730c133a478ad9c576069c9dd2a0c63b64bb7d71320d854003`。[正式回执](./receipt.json) `sourceBound=true`，全部执行输入逐文件匹配已提交源码。`dirty=true` 为既有并行规划文档；执行代码已提交。运行后自动生成的路由文件恢复原字节。

## 本项交付

| 项目 | 实测与证据 |
| --- | --- |
| 内部历史镜像 | 本地 bundle 保留66 refs/完整对象历史；固定 HEAD 01170aaa4bded3e17d259888552777099799f7a5、2.13.0，所选历史1,022提交。独立临时目录恢复、fsck、core tree与原始锁/package对照通过；不声称查验了远端当前版本。镜像来源与授权见[source-lock](./source-lock.json)，无私有远端创建或推送。 |
| 固定依赖与补丁 | 原始pnpm锁SHA256为031a27712843437dab8a9dde3081048c413c8b2143ad3401cb2b6fe04935fe49。两份有序补丁分别缩小core工作区、新增服务端入口；原core实现与锁不改。pnpm10.6.1安装包经registry SHA512和固定SHA256核对，禁用安装脚本，显式公开registry安装367包后，离线复用再次成功。不是tool干净安装通过证据。 |
| core构建和产物 | 正式根入口及新增server入口均ESM/CJS/DTS构建通过，再从server ESM打包自包含产物；只有Node builtin可作为外部导入。buildId为po-01170aaa4bde-c0e3934b3cea；压缩产物SHA256为257443ef26ebd693bb5d4fdeb6768a52cb83d91122b14c5dec63c3369d94ff0d。不同工作目录重建逐字节一致，包括代码、类型和许可声明。见[build](./build.json)、[构建回执](./build-receipt.json)。 |
| 服务端加载 | 实际加载正式PromptService、模板、独立内存存储；校验压缩及展开摘要，拒绝改字节/旧Node/浏览器调用。冷启动时禁止环境枚举/凭据读取仍成功；不导出上游根入口的配置扫描器或浏览器存储。请求桥接与Worker注册未实现，不开放工具。 |
| Node与影响边界 | 上游^24.22.1；tool构建/运行/package/.node-version/Docker静态声明固定24.22.1。learn仍>=22.12.0，共享包、tsconfig、根锁及tool锁保持原字节。Node22运行未验，未以声明推断兼容。tool及共享执行消费者在Node24.22.1下88条回归通过；镜像未构建。见[兼容基线](./compatibility-baseline.json)。 |
| 本机升级 | 用户追加明确授权后，经nvm安装24.22.1并设为默认，下载官方archive校验和匹配；清理继承PATH的新登录shell实际使用该版本。既有终端可能需nvm use default，旧24.12保留可回切。见[node-upgrade](./node-upgrade.json)。 |
| 许可与职责 | 已确认的当前/未来闭源授权作为依据；原上游版权/许可保留，mustache4.2.0与zod4.6.7的MIT文本独立保留于[声明](./THIRD_PARTY_NOTICES.json)。未泛化为对任意第三方代码的授权。 |

代码入口：[适配包](../../../../../packages/prompt-optimizer-adapter/README.md)、[来源镜像](../../../../../vendor/prompt-optimizer/README.md)、[tool服务端入口](../../../../../apps/tool/src/server/engine-build.server.ts)、[阶段runner](../../../../../apps/tool/scripts/verify.mjs)、[8条新增断言](../../../../../apps/tool/tests/engine-build.test.ts)。[88条当轮映射](./assertions.json)保留测试原名、任务、源码及verificationId。仅AC-TOOL-11/12的来源/构建子项受控通过，不标整个AC通过。

## 命令与结果

仓库根目录，先 `nvm use 24.22.1`：

```sh
node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F10-01
```

退出0，以下六个子命令均退出0（相对apps/tool，完整参数见正式回执，原始日志保存在[归档](./raw-logs.tar.gz)）：

| 子命令 | 结果 |
| --- | --- |
| `node --import ./scripts/fixture-guard.mjs ../../packages/prompt-optimizer-adapter/scripts/build.mjs --verify` | 完整core及server构建，冻结代码/类型/许可声明重现通过；零网络构建 |
| `node scripts/run.mjs check` | tool TypeScript及脚本语法通过，消费正式core类型 |
| `node scripts/run.mjs test --reporter=json --outputFile=<本轮目录>/vitest.json` | 88/88、9文件；原F09的80条加本项8条，无失败/跳过/todo；见[测试](./vitest.json) |
| `node scripts/run.mjs build` | Web与独立Worker构建通过 |
| `node --import ./scripts/fixture-guard.mjs ../../packages/prompt-optimizer-adapter/scripts/smoke.mjs` | 固定产物实际加载、模板处理、独立存储通过，无模型派发 |
| `node scripts/run.mjs check:deployment` | 静态配置通过，发布禁用；无镜像构建/推送/部署 |

依赖准备另执行 `node zhiqiranxyz/packages/prompt-optimizer-adapter/scripts/install.mjs`（默认offline），退出0；原始registry安装日志和后续离线日志分别保存。标准依赖准备访问公开npm，不计作真实云业务连接；F验证实际出站拒绝、真实云和模型调用均0。没有使用项目.env/生产凭据，未执行真实SSO/数据库/provider/外部发布。www、learn与共享包输入未改，不扩大重跑其全套或关闭其既有义务。

## 失败保留与后续义务

[开发轮](./prior-development/scope.md)保留SOURCE_CHANGED_DURING_RUN失败和sourceBound=false的原始回执，未重绑为本轮结果；包根临时日志进入输入清单的原因已查明，移至.artifacts后正式绑定通过。最初根CJS打包加载的Dexie互操作错误只保留为工具记录摘录，未冒充独立原始文件。正式新增server入口避开浏览器路径；根入口原构建照常通过。Node24.12实际启动拒绝与后续显式安装成功的原日志保留；初次空离线缓存失败只保留[工具记录摘录](./early-failures.json)。

[历史保留账](./preserved-inputs.json)记录1,440个既有执行证据文件的Git blob及SHA256，逐件不变。L1-G-F仍只绑定039cd733与原候选，旧FAIL/BLOCKED/NOT_RUN、94定义与49项未验没有修改、删除或重签。上游bundle新增约48MiB仓库体积，当前没有远端存储/推送验收。

[9项移交](./handoff.json)逐项NOT_RUN：F10-02请求桥接/取消/用量；F10-03双候选/历史及在途恢复；tool干净安装、learn Node22实测、真实镜像/PG/SSO/provider/质量与回退、性能、教学及实际发布。core加载不证明优化/迭代质量、请求级隔离或取消正确性，不代表F10整包可验收；生产适配器和工具发布仍拒绝开放。

实施计划工作区v2.4.12/技术v2.2.12已同步28 DONE、98 NOT_STARTED、F10 IN_PROGRESS；提交只纳入本任务相对Git基线的状态增量（计划v2.3.34/技术v2.1.30，28 DONE/86 NOT_STARTED），保留既有并行认证规划改动，PRD未修改/暂存。数量差来自既存12项认证子任务，未创建第二套执行账。下一可执行：**L2-F10-02，仅F**。

元数据与历史保留复核：`python3 zhiqiranxyz/docs/execution/tool/L2-F10-01/attempt-01/check-evidence.py`，结果见[meta-checks](./meta-checks.json)；不重复执行服务或提升Gate。完整变更路径见[清单](./changed-files.json)。
