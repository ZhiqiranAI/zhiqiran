# L2-F09-03 与 F09 整包受控验收

日期：2026-11-01。结果：**DONE / PASS_F_CONTROLLED**；F09 三个子任务与公共包完成；**L2-G-F / I / P / RELEASE 均 NOT_RUN**。这是本地执行与自复核，未取得独立人工 Gate 签署。

## 绑定与范围

- 正式源码：`b7f48ced589c996ac91e8372e2bb82a91c4cb46f`；前置记录基线：`18c13285b2bb6b3e918f49ae4f5f555c37060aee`。
- verificationId：`9cc0ac98-2304-4c3c-b2f2-479583f121e4`；sourceDigest：`b5023693592abed8c3d3235bc27433f2da798deb5fcd312be65a8b74061b0e3b`。
- [正式回执](./receipt.json)的 `sourceBound=true`：全部执行输入逐文件匹配已提交源码。`dirty=true` 来自既存并行规划文档，不代表未提交执行代码；自动路由生成文件排除在输入清单外，运行后恢复已提交字节。
- [冻结候选](./f09-candidate.json) SHA256：`86bb580235317457828ca62208294fe411bb12fdf5c1328e9504aacf18d25b2f`，范围仅 `F09_COMMON_PACKAGE_ONLY`，结果 `FROZEN_F09_CONTROLLED_CANDIDATE_ONLY`，不是完整 L2 候选或 Gate。
- [80 条当轮证据](./assertions.json)、[12 组验收映射](./acceptance-matrix.json)、[包级复核](./package-review.json)及[8 项后续义务](./handoff.json)分别记录适用范围、源码、测试原名和证明位置。

## 交付与验证结论

| 交付 | 实际实现与证据 |
| --- | --- |
| 分阶段 runner | 精确选择 F09/01/02/03，核对历史前置 SHA/文件散列；未知任务、错误阶段/模式、空/失败/跳过/todo/缺失/重复断言拒绝。I/P 缺真实套件与可信授权时在配置/凭据或任意准入路径读取前拒绝；纯准入政策模拟不视作 I/P 执行。 |
| 持久查询与 SSE | 同源、当前 SSO/owner/tool 校验；持久事件序号与 Last-Event-ID 续订；畸形/越界/缺口游标拒绝；每次 pull 重验会话、权益和资源/目录修订。断线仅终止连接，查询及重连不执行模型、不取消父作业。安全事件 DTO 不含原始输出或配置；终态仍监测授权变化。 |
| 页面清除 | 当前查询失败或流访问变化后遮蔽私有结果；异步请求代数阻止迟到响应恢复旧内容。详情展示当前持久结果与明确契约样本标识。 |
| 管理 | `/manage/tools` 使用独立目录职责、Origin/CSRF、修订 CAS 和事务审计；支持发布、停用、排序及空目录。全局管理员不自动取得职责。无实际适配器就绪证明默认拒绝发布；通过注入的合成适配器验证第三工具，不修改共享执行账本。 |
| 生命周期 | 前向 SQL 002、运行与提示词/附件的公共元数据端口、来源修订依赖、删除/30 天恢复/受限清理。旧 deleted 运行保持删除及未知恢复期限；恢复不复活旧委托、流、任务或来源边。清理须过保留期、解除依赖并获权威外部引用确认，默认拒绝未知引用；成本账本和墓碑保留。提示词/附件只验显式契约样本，实际业务载荷留后续。 |
| 01/02 回归 | 当前 19/36 条原功能断言全部重跑；同一 xyz_ai_* 共享事务/传输尝试/逻辑操作边界保留。停用/删除/撤权只释放父额度；未确认结束的供应商席位和费用不靠租约释放。独立进程证明实际重启及 SIGKILL 后 uncertain 持有席位，显式 fixture 结束回执才释放。 |
| 工程交付 | Web 与独立 Worker 构建；Docker/流水线静态配置，流水线禁用、不自动 DDL、不执行镜像构建/推送/部署。根锁和 tool 独立锁不改。 |

实现入口：[runner](../../../../../apps/tool/scripts/verify.mjs)、[阶段政策](../../../../../apps/tool/scripts/stage-policy.mjs)、[持久端口](../../../../../apps/tool/src/server/persistence.server.ts)、[SSE](../../../../../apps/tool/src/server/sse.server.ts)、[管理](../../../../../apps/tool/src/server/management.server.ts)、[生命周期](../../../../../apps/tool/src/server/lifecycle.server.ts)、[前向 SQL](../../../../../apps/tool/db/forward/002-control-lifecycle.sql)。详细操作见[验证说明](../../../../../apps/tool/verification.md)及[数据边界](../../../../../apps/tool/db/README.md)。

## 命令与结果

仓库根目录执行：

```sh
node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F09
```

整包退出 0，正式回执中的 8 个子命令全部退出 0。工作目录 `zhiqiranxyz/apps/tool`，实际子命令如下：

| 子命令 | 结果 |
| --- | --- |
| `node scripts/run.mjs check` | TypeScript 与全部脚本语法检查通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<本次目录>/vitest.json` | 80/80，8 文件；01/02/03 各 19/36/25，无失败、跳过、todo、遗漏 |
| `node scripts/run.mjs build` | Web 及独立 Worker 构建通过 |
| `node scripts/run.mjs test:smoke` | 原 7 组 HTTP/Chromium，独立 Worker probe=1 |
| `node ../www/scripts/verify-local.mjs` | www 21/21，11 文件及构建通过 |
| `node scripts/run.mjs test:persistence` | 6 个独立进程阶段；SIGKILL 为预期故障，恢复 uncertain 席位=1，明确结束证明后席位=0，父请求未复活 |
| `node scripts/run.mjs test:control` | 新 7 组实际 HTTP/SSE/Chromium；受控传输 2、成功 2、attempt 2；390/1366px 管理页与键盘排序/无角色拒绝 |
| `node scripts/run.mjs check:deployment` | PASS_STATIC_CONFIGURATION_ONLY；enabled=false、imageBuilt=false、automaticDDL=false |
| `python3 zhiqiranxyz/docs/execution/tool/L2-F09-03/attempt-01/check-evidence.py` | 元数据/文件散列/原回执/任务状态独立复核，详见 meta-checks.json；不重新执行或重绑旧运行 |

[工具测试](./vitest.json)、[www 测试](./www-vitest.json)、[原 HTTP](./http-receipt.json)、[新控制面 HTTP](./control-http-receipt.json)、[独立持久恢复](./persistence-receipt.json)、[交付静态检查](./deployment-receipt.json)均保留原 verificationId。实际远程浏览器请求、真实云和模型调用均 0；仅 localhost/127.0.0.1 fixture。传输计数是注入合成函数，不能充当供应商调用证明。

[99 项实际构建输出散列](./built-artifacts.json)、[工具链](./toolchain.json)和[依赖基线](./dependency-baseline.json)封存本机结果。没有进行本轮依赖安装；Node v24.12.0，不宣称 Node22 或干净安装通过。截图在 [screenshots](./screenshots/)。

## 历史保留、失败与状态同步

[原输入保留账](./preserved-inputs.json)覆盖 1711 个旧回执、材料及相关输入，Git blob 与 SHA256 均逐项不变；旧 FAIL/BLOCKED/NOT_RUN 保留。原 L1-G-F 仍只绑定 `039cd7331af6616e2c1eb9e3745164743489be14` 和原候选 `08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b`；原 94 定义、49 项未验义务未替换、未提升。

[早期开发运行](./prior-development/scope.txt)保留 sourceBound=false 的 79 条原始结果，不重绑到本轮 80 条或正式源码。完整原始日志归档含 59 个文件；可读日志仅去 ANSI/行末空白，原字节在 [归档](./raw-development-and-final-logs.tar.gz) 内保留。开发过程的语法/类型错误已修正；Headers 对末尾换行的标准化导致游标负例失真，改用内部换行真实拒绝。原队列 100 请求用例因新增生命周期 SQL 超过测试框架默认 5 秒，单例超时改 30 秒，业务边界不变；不据此宣称性能合格。

早期 control1 的 API/浏览器检查通过后包装进程留下本轮 Web 子进程；核对进程命令与目录后清理，改为直接启动/回收 Web 进程。后续 control2 及正式整包正常退出，无遗留本轮端口；control1 日志保留，不能当无人值守清理通过证据。

实施计划、技术方案、覆盖复核与两级 README 已同步 F09 DONE、F10-01 仅 F 准入 READY。仓库原有 5 份并行规划文档变更保留；对其中 4 份文档只提交本任务相对于原 Git 基线的状态增量，PRD 未改、未暂存。提交版本为原任务基线后继（计划 v2.3.33、技术 v2.1.29），工作区并行版本保留（计划 v2.4.11、技术 v2.2.11）；数量分别 114/126 子任务、27 DONE，其余 87/99 NOT_STARTED，并非两套执行账。精确任务文档散列见 [task-document-inputs.json](./task-document-inputs.json)。

## 未验、Gate 与下一任务

8 项 [handoff](./handoff.json)全部 NOT_RUN：实际 core/provider 桥及工具业务、原生 PostgreSQL/TLS/角色/多副本与真实 SSO 事件、供应商幂等/取消/用量、提示词/附件载荷与跨域引用权威、Node/干净安装/供应链与镜像/CI、真实数据库前向兼容与生产策略、性能/质量/教学/外部发布，以及原 L1 隔离候选核验。Purge 缺权威引用证明默认拒绝；当前生产入口与发布仍因实际适配器未就绪而关闭。

F09 公共包受控完成不代表两工具实际业务可用；界面仍明确准备中。**L2-G-F / G-I / G-P / RELEASE 均 NOT_RUN**，未使用生产凭据、未连接真实云、未推送或外部发布。

下一可执行任务：**L2-F10-01**，按实施计划核对已授权本地上游历史镜像，固定 SHA/锁/补丁并验证 core 构建和 Node 条件；仅 F，后续仍须独立回执与准入。
