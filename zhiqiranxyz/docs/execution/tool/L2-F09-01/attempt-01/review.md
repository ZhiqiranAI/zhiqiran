# L2-F09-01 本地受控验收

2026-10-31（Asia/Shanghai）。结论：**DONE / PASS_F0901_CONTROLLED**。F09包仍IN_PROGRESS，02/03未开始；下一可执行 **L2-F09-02**。执行与代码复核为本轮Codex本地检查，没有独立人员签收。正式L2-G-F/I/P/RELEASE均NOT_RUN。

依据实施计划第3.2节、L2-F09-01任务卡；覆盖AC-TOOL-01/02/07/11及AC-OPS-03的公共框架F切片，不能将完整组合AC记PASS。前置L1-G-F在`039cd7331af6616e2c1eb9e3745164743489be14`及候选`08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b`上PASS/READY，未重签或扩大。

本轮正式运行源码为`28104f40990c48c9fb8f86d9adea7fb35530056b`，verificationId=`4ffa84fa-c81d-4a7c-b516-4d625acfa355`；Node v24.12.0、pnpm11.17.0。运行时dirty=true，对应预存的5份并行规划文档；所有可执行输入逐文件与该源码提交、当轮source-inputs摘要核对。生成的routeTree因CLI/构建器排序差异不作为手写输入，测试/构建每次重新生成；其路由源文件均绑定摘要。文档、证据提交不重绑源码回执。

## 交付与适用性

- `apps/tool`：React/Start/Nitro同源Web/API；`/`目录，`/prompt-optimizer`的runs/prompts、`/document-qa`的runs/assets及详情；固定清单、唯一前缀和保留路径冲突拒绝。两工具“准备中”，仅显式演示记录，没有优化、问答、创建或保存真实成果功能。
- SSO：固定中央session/logout/login协议，逐请求当前身份，无正向认证缓存；忽略全局admin。回跳只允许已注册路由，页面与API绑定本人、工具、资源种类/ID、有效权益与删除状态。Origin/会话HMAC CSRF先于写入，异常返回安全错误码/私密no-store，provider多余字段不进入DTO或浏览器。
- 委托：actor=owner，限定tool/kind/id/revision/operation/audience、60秒有效期；签名与服务端记录同时验证，注销撤销本次签发记录；内部请求拒绝Cookie，逐次资源鉴权。导师跨域读取不在本次交付范围。
- 独立Worker：单独构建、启动，不导入Web入口；队列/作业/委托为明确契约样本。领取和完成前重验当前授权与代次，异常/撤权/停止不记成功；只执行contract:probe，模型调用必须0。Web停进程后独立产物仍实际运行。
- `packages/tool-contracts`：纯类型、显式注册清单、资源/端口与路径校验；没有云/数据库/前端运行时依赖。生产Web/Worker在导入产物前校验real配置，并因02持久端口尚未实现明确拒绝，绝不回退fixture。
- `www/skills`普通链接；旧client、server helper及`/api/skills/launch`停止执行，GET/POST等返回410，无模型代理/本地mock降级。既有公开课程独立数据保持回归。

[15项逐条定义与当轮具名证据](./assertions.json)绑定源码/测试分支、实现摘要、HTTP检查；注册/资源/队列样本不声称生产持久化、作业账本或实际工具能力。Web/Worker单元见[运行配置](../../../../../apps/tool/deploy/units.json)。

## 实测命令与结果

从仓库根执行；`run.mjs`自动切换到tool目录并清理环境、重置NODE_OPTIONS/加载出站防护。check/test/build串行以避免路由生成竞争。

| 命令 | 预期与实测 | 退出码 |
| --- | --- | --- |
| `node zhiqiranxyz/apps/tool/scripts/bootstrap-local.mjs` | 核对全部直接依赖精确版本、复用本机缓存，无下载；PASS_PINNED_LOCAL_DEPENDENCY_LINKS，非干净安装 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs check` | 生成路由并TypeScript检查，无错误 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs test` | 4文件/19测试全通过，无失败、跳过或TODO；具名反例见vitest.json | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs build` | Web SSR/API及独立Worker产物均成功 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs test:smoke` | 7组实际HTTP/Chromium检查；390px/1366px、登录回跳、嵌套页面、本人/工具隔离、Origin/CSRF、委托/注销重放、私密视图清理、client扫描；Web退出后Worker探针1项 | 0 |
| `node zhiqiranxyz/apps/www/scripts/verify-local.mjs` | 11文件/21测试、构建、3课程SSR/私有ID404、普通工具链接、旧API GET/POST410及client扫描 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/verify-local.mjs` | 上述check/test/build/http/www同轮串行，验证非空/无跳过/同verificationId和输入未变；PASS_F0901_CONTROLLED | 0 |

[回执](./receipt.json)、[tool测试](./vitest.json)、[www测试](./www-vitest.json)、[HTTP/浏览器/Worker](./http-receipt.json)、[输入摘要](./source-inputs.json)、[96项实际构建产物摘要](./built-artifacts.json)、[可读日志](./logs/)、[390px](./screenshots/tool-390.png)/[1366px](./screenshots/tool-1366.png)。浏览器实际版本151.0.7922.34，外部请求/真实云/模型调用均0；截图已本地视检，非性能或真实师生验收。

负例包括重复/保留/编码/嵌套路径、跨用户/工具/资源/种类、撤权/删除/过期/存储故障、伪管理员/畸形中央身份、恶意回跳、无Origin/伪CSRF、签名/期限/接收方/操作/版本错误、旧Cookie与委托重放、额外provider私有字段、Worker携Cookie/迟到撤权/取消/模型返回、远程TCP/TLS/fetch/DNS/UDP/Unix socket及真实凭据环境污染。real模式测试仅注入本地传输和端口，不访问真实SSO。

## 保留的失败与限制

初次测试17项中3项失败（jest-dom setup与DNS同步拒绝断言写法），修正测试装配后全通过；初期类型/本地依赖定位/锁生成及错误工作目录尝试保留。一次最小校验初稿在5个底层命令均0后，因HTTP回执遗漏verificationId正确报FAIL；已补字段并在新源码提交完整重跑，旧[FAIL回执](./prior-attempt/receipt.json)不改。原始日志41份以[归档](./raw-development-and-final-logs.tar.gz)保留字节，可读副本只移除ANSI/行尾空白。

根`pnpm-lock.yaml`在允许修改目录外，保持SHA256=`5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14`。tool独立锁取现有learn固定依赖图、直接版本核对后本机复用，使用`file:../../packages/tool-contracts`，未来安装路径为tool目录`pnpm install --ignore-workspace --frozen-lockfile`。本轮离线lock-only仍触发pnpm11供应链元数据请求，已被F网络防护拒绝后中断，**干净安装/元数据检查未完成**，没有关闭供应链检查。应用锁摘要与工具链见[依赖登记](./dependency-baseline.json)、[工具链](./toolchain.json)。本轮并非全仓安装或CI结果。

构建保留锁定Start版本的inputValidator弃用警告；未升级全仓。Node22、上游core要求^24.22.1的实际兼容、镜像/CI、真实Cookie/SSO、持久端口/多实例撤销、数据库/存储/模型、性能与教学均未验，移交见[未验清单](./unverified.json)。这些是后续职责和验证风险，不以本地fixture通过消除。F09-02的共享账本/事务/租约/未知结果尚未实现；F09-03才完成阶段runner/管理/SSE。

[旧输入保全台账](./preserved-inputs.json)逐文件核对1640份历史回执与原素材的Git blob及SHA256，未修改旧Gate、原94条定义、49项未验清单、下载批准或来源权利。五份并行规划文档初始改动不混入本任务提交；任务提交从8b226c30版本提取窄增量，工作区保留ADP规划及本轮状态增量，PRD原字节未改。L2变更不把当前HEAD冒充L1冻结候选；L1-I须在已批准039cd733源码隔离准备。

本轮无真实云连接、生产凭据加载、模型调用、外部发布或推送。L1-G-F保持原精确范围PASS/READY；**L2-G-F及其余I/P/RELEASE均NOT_RUN**，本回执不能放行F10或真实联调。下一任务L2-F09-02沿用本地防护，实现持久注册/权益、tool运行与共享xyz_ai_*事务账本及派发/撤权故障反例。
