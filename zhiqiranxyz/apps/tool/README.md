# 知其然工具应用

L2-F09-01/02/03交付React/TanStack Start/Nitro Web/API和独立Worker公共框架。`/`为工具目录；`/prompt-optimizer`及runs/prompts、`/document-qa`及runs/assets绑定清单中的toolId。页面与API逐次核对当前SSO、本人/工具/资源与有效权益；匿名跳转登录，跨用户/工具统一拒绝。两个工具均为准备中，默认只有明确演示记录，不能优化提示词、执行问答或保存真实成果。

从仓库根执行：

```sh
node zhiqiranxyz/apps/tool/scripts/bootstrap-local.mjs
node zhiqiranxyz/apps/tool/scripts/run.mjs check
node zhiqiranxyz/apps/tool/scripts/run.mjs test
node zhiqiranxyz/apps/tool/scripts/run.mjs build
node zhiqiranxyz/apps/tool/scripts/run.mjs test:smoke
node zhiqiranxyz/apps/tool/scripts/run.mjs test:persistence
node zhiqiranxyz/apps/tool/scripts/run.mjs start
node zhiqiranxyz/apps/tool/scripts/run.mjs worker
node zhiqiranxyz/apps/tool/scripts/verify-local.mjs
```

默认fixture，工具Web只监听127.0.0.1:3040；`start`需先build。Worker使用`.output/worker/index.mjs`，独立进程完成一项受限契约探针后退出，Web停止时仍可运行。02已接同一PostgreSQL事务路径的持久定义/权益、运行/步骤/事件、委托与共享执行域，独立进程创建/执行/重启/SIGKILL恢复见[数据库边界](./db/README.md)；03已补齐阶段runner、职责管理、SSE续订及生命周期公共契约。`verify-local`现为完整F09阶段runner的整包兼容入口，不签发F09整包、I/P或RELEASE通过。

F启动器拒绝real/生产模式，白名单转发环境并重置NODE_OPTIONS，预加载TCP/TLS/fetch/DNS/UDP及Unix socket出站防护；所有真实账号/云/模型凭据均不进入F子进程。Vite/Nitro禁用dotenv。原生生产Web/Worker入口在导入产物前校验配置，Web在real模式接显式TOOL_DATABASE_URL/TLS正式驱动；缺数据库/预算/权益时拒绝，无自动DDL或seed。生产Worker因F10模型适配器未配置明确拒绝，不回退演示数据。不要直接用裸Nitro产物代替生产启动器。

SSO使用既有中央`/api/auth/session`、`/api/auth/logout`和`/login?returnTo=...`契约；浏览器Cookie仅转交固定认证Origin，无正向身份缓存，不信任全局admin标记。真实域名/Cookie/OIDC/注销中继尚未联调。登录回跳只允许本应用目录、已注册子路由或保留管理页；Origin与会话HMAC CSRF保护浏览器写入。`/auth/frontchannel-logout`只清理同源视图；受保护视图在pagehide、返回焦点或注销中继时先清内容，再核实当前身份。

委托签名绑定actor=owner、工具、资源种类/ID/版本、操作、接收方、随机ID与60秒期限；服务端记录可撤销并逐次重验当前账号/权益/删除/版本。注销撤销本次签发的委托；内部读取不接受Cookie。Worker只持有委托及限定资源引用，严禁Cookie/任意额外字段；领取和完成前都检查当前授权。导师跨域提交读取、持久委托撤销及权益/账号停用事务已接入02；实际中央身份投递和导师读取由I及后续F05验证，不把当前本人资源委托冒充导师能力。

`www/skills`现为普通导航，`/api/skills/launch`返回410；旧client、服务端helper均无模型代理或本地mock执行回退，不能通过旧Skill ID重新执行。

根锁文件在本任务允许目录外，因此应用使用独立固定清单及[本地锁](./pnpm-lock.yaml)。锁的依赖图取自现有learn精确版本，直接版本由bootstrap-local核对后复用已安装依赖，不改根锁/全仓Node，也不安装上游core。标准干净安装路径为本目录`pnpm install --ignore-workspace --frozen-lockfile`，需另行允许的包元数据/供应链检查条件；本轮未完成干净安装。一次离线lock-only调用仍触发pnpm11元数据政策检查，已被F出站防护阻断并保留日志，不通过关闭该检查或绕过防护取得PASS。根级统一安装导入器未添加；F09-03交付配置须使用本应用独立安装边界，不能把当前结果称为全仓安装/CI已通过。

[工具链登记](./toolchain.json)现固定tool构建/运行Node24.22.1，上游声明^24.22.1；F10-01已通过正式core构建与固定服务端产物加载。learn仍声明>=22.12.0、共享包/根锁不改；learn Node22实际运行、tool干净安装、镜像/CI、真实SSO/云、模型、性能、教学与发布均NOT_RUN。运行单元见[配置](./deploy/units.json)，deploymentEnabled=false。本轮验收见[执行证据](../../docs/execution/tool/L2-F09-01/attempt-01/review.md)。

L2-F09-02完成事务与故障注入后，[共享执行域](../../packages/ai-execution/README.md)说明额度、attempt/逻辑dispatch、费用/席位、重试及unknown发送窗口的区别。当前默认工具仍准备中；合成provider只在明确F测试内注入。真实执行/core/模板/质量留F10/F11/F04及I/P，不把SQL账本当实际工具已上线。最新验收见[02回执](../../docs/execution/tool/L2-F09-02/attempt-01/review.md)，旧01回执保留原源码范围。

F09整包的当前入口、精确子任务选择和I/P拒绝条件见[验证说明](./verification.md)。目录管理并非外部部署发布；生产适配器未接入前仍不能开放实际工具。新证据见[03及整包回执](../../docs/execution/tool/L2-F09-03/attempt-01/review.md)，01/02旧回执保持原源码范围；下一L2-F10-01。


## 当前：L2-F10-01固定core构建

L2-F10-01 DONE / PASS_F1001_CONTROLLED：保留66 refs/1,022提交的本地上游bundle，固定01170aaa/core tree/原始锁/两份最小补丁；Node24.22.1、pnpm10.6.1下正式core和server入口ESM/CJS/DTS构建及固定产物重建/加载通过。88测试/9文件（原80+新增8）、tool Web/独立Worker构建与交付静态检查通过；真实云/模型调用0。tool构建/运行固定24.22.1，learn及共享包/根锁/tool锁不变；本机nvm按追加要求升级并设默认。F10 IN_PROGRESS，01 DONE、02/03 NOT_STARTED，共9包/28子任务DONE，下一L2-F10-02（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/模型质量/性能/教学/发布均NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F10-01/attempt-01/review.md)。

使用 `nvm use 24.22.1` 后执行 `node scripts/verify.mjs F --task L2-F10-01`。固定来源、补丁与离线恢复见[适配包](../../packages/prompt-optimizer-adapter/README.md)。F10整包/02/03未完成；不据本项开放工具或实际模型调用。


## 当前：L2-F10-02请求级core桥接

L2-F10-02 DONE / PASS_F1002_CONTROLLED：请求独立ILLMService使正式core完成system/user优化、迭代和测试；冻结模型/模板/引擎，显式单次HTTP/SSE传输与AbortSignal，采集finish/usage/request/operation/结束及取消证据。schema/非空/变量/截断校验、格式修复与安全恢复共用一次追加上限并进入共享dispatch/attempt账本；未知结果uncertain，缺用量或未验证复杂计费保留费用预留。118测试/11文件（原88+新增30）、固定core重建/包装、tool Web/Worker构建及交付静态检查通过；独立已构建Worker经5次localhost HTTP完成3个持久run/4个attempt及1次直接core测试探针，两次成功、本地取消保留1个未知席位/100合成费用预留，客户端不含core或夹具密钥。真实云/模型调用0。F10 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，共9包/29子任务DONE，下一L2-F10-03（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate及真实云/镜像/CI/质量/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F10-02/attempt-01/review.md)。

使用Node24.22.1执行 `node scripts/verify.mjs F --task L2-F10-02`；core桥接/模型快照/Worker profile及零云边界见[适配包](../../packages/prompt-optimizer-adapter/README.md)。F10整包/03及F11业务未完成，不据本项开放工具或实际模型调用。


## 当前：L2-F10-03及F10整包受控验收

L2-F10-03及F10整包 DONE / PASS_F_CONTROLLED：冻结运行/资产V0/V1读取契约；A原固定字节保留，B同上游SHA加独立身份补丁并重新构建，登记模板、依赖、协议及许可审查。配置切换只影响新建，领取精确绑定build+adapter；不兼容历史持久暂停派发，旧队列/期限/已完成A不改。137测试/12文件（新增19、回归118）、A/B重建、check/test/Web与Worker构建、HTTP及交付静态检查共10命令通过。七阶段独立进程演练含2次SIGKILL、7次localhost合成模型HTTP及1次结束查询，旧A恢复、B排空和回退通过；unknown不重发，显式结束对账后仍uncertain，可执行排空与历史/备份reader保留独立。真实云/模型调用0。共10包/30子任务DONE，下一L2-F11-01仅F准入READY。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F10-03/attempt-01/review.md)。

使用Node24.22.1执行 `node scripts/verify.mjs F --task L2-F10`；固定双候选、只读契约、暂停/切换/排空/reader保留与未来真实准入要求见[适配包](../../packages/prompt-optimizer-adapter/README.md)。F11业务与真实I/P/发布仍待验，工具保持准备中。
