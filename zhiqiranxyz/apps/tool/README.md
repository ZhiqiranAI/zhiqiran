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


## 当前：L2-F11-01原创优化与迭代页面

L2-F11-01 DONE / PASS_F1101_CONTROLLED：原创四步页面接通system/user优化、本人已完成上一版的来源绑定迭代、正文/字符差异与纯正文复制；高级设置默认收起，A/B和资产保存明确待接入。Unicode码点20,000/4,000/8,000、变量20项/值合计20,000及完整core模板/修复消息与maxOutputTokens预留检查通过；模型上下文按显式版本化保守预算，真实tokenizer/包装留I。163测试/14文件（新增26、回归137）、A/B固定重建、tool check/test/Web与Worker构建、原HTTP/升级恢复、浏览器与交付静态检查共11命令通过。实际Chromium完成登录→优化→差异/复制→迭代→刷新恢复→user模式→空结果→取消→撤销会话，1366/390截图保留；5次localhost合成模型HTTP、3次成功、5次attempt，取消仍保留1席位/100合成费用预留，80合成成本。真实云/模型调用0。共10包/31子任务DONE，F11 IN_PROGRESS，02/03 NOT_STARTED，下一L2-F11-02仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F11-01/attempt-01/review.md)。

使用Node24.22.1执行 `node scripts/verify.mjs F --task L2-F11-01`；仅登记01，F11整包/02/03明确拒绝。固定引擎和完整消息预算见[适配包](../../packages/prompt-optimizer-adapter/README.md)。工具默认仍准备中；F11未形成完整业务闭环，不据此开放真实模型或发布。


工作坊入口 `/prompt-optimizer` 采用原创React双栏简报/核对布局，四步可返回；四场景入门样例仅填入草稿，不改变服务端模型/模板。高级设置默认收起，可选择系统/用户模式并录入变量；模型输出上限只读，按显式冻结配置执行。字符差异采用线性的公共前后缀/连续变更区段，文字增删不作语义质量评分；复制仅写正文，拒绝剪贴板权限时可在只读正文框手动选择。

`POST /api/prompt-workshop/runs` 只接 operation/idempotencyKey/input；写入复用现行SSO、Origin/CSRF、权益、额度和费用账本。迭代input.sourceRunId绑定本人已完成上一版，服务端核对当前访问、输出hash/正文及原文/模式/变量，原子建立版本依赖。`GET /api/prompt-workshop/runs/:id`在同一事务检查来源/生命周期、input和历史步骤hash，仅返回本人运行及输入，不返回内部profile/凭据。根页URL只带run标识用于刷新恢复，不含提示词或长期凭据；未提交草稿仅内存保留。

模糊POST结果须显式“确认提交”，保留原key/input；并发点击只提交一次。同一请求确认返回原快照，即使profile已切换也不新派发。断线清除正文，查询原运行仅GET；取消后查询权威终态，空/失败/未知片段不能复制或视作成功。失败/取消/超时可显式保留输入开始新任务，unknown不自动重发。本人来源删除或撤权使后续迭代/读取拒绝，恢复源版本不会复活旧依赖。

`node scripts/run.mjs test:workshop`只在明确F guard下临时启用隔离数据库的合成工作坊，真实默认配置/公共目录/部署开关不改。脚本运行已构建SSR与异步Worker模块，共享一个本地PGlite驱动；localhost SSE合成供应商产生5个attempt、3个成功、1个空结果失败、1个取消。取消后仍保留1席位/100合成预留，成本80另记；这不是生产原生PG独立进程并发证明。production镜像不复制该fixture preloader，没有自动初始化/种子或上线入口。本轮真实provider/tokenizer/计费/取消、SSO/PG/镜像/部署回退、质量、性能和发布均NOT_RUN。


## 当前：L2-F11-02同条件A/B与部分恢复

L2-F11-02 DONE / PASS_F1102_CONTROLLED：业务compare按prompt-workshop-ab-v1冻结本人来源、模型条件、单案例/变量及A/B最终消息摘要；system只换system正文，user固定system并附同一JSON案例，user显式空案例可用、system空白拒绝，变量单次字面替换且展开预限额。A→B顺序，共用120秒和一次追加（最多3次尝试）；两回答/比较记录/成功次数原子提交，B失败或未知保留A与真实费用，不重跑A，条件损坏明确不可比。SQL004仅增量扩展，30天后合格purge同时擦除比较私有正文、保留审计摘要。203测试/16文件（新增40、回归163），固定A/B重建、tool检查/构建、原HTTP/升级恢复、工作坊及A/B浏览器、业务独立进程和静态交付共13命令通过。实际A/B浏览器9次localhost合成模型HTTP，3个source+3个compare，2个完整比较/1个partial，5次成功、9个attempt、180合成成本、无残留席位；另3阶段独立进程含1次预期SIGKILL，重启只发B、期限/spec/A不变。真实云/模型调用0。共10包/32子任务DONE，F11 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，下一L2-F11-03仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F11-02/attempt-01/review.md)。

使用Node24.22.1执行 `node scripts/verify.mjs F --task L2-F11-02`；只登记01/02，F11整包/03明确拒绝。组装版本与字面消息契约见[适配包](../../packages/prompt-optimizer-adapter/README.md)。工具默认仍准备中，真实I/P及发布开关不变。


`POST /api/prompt-workshop/runs`的compare输入只接 `operation / sourceRunId / testInput / variables`，外层仍为operation/idempotencyKey/input；浏览器不能提供两侧消息、模型、owner、比较成功结论或凭据。sourceRunId必须是本人当前可读、已完成的optimize/iterate，原版从该源input.prompt取得、改写版从已校验输出取得。测试变量值与原资产草稿分开录入，两侧共享同一份值；案例必须显式提供，系统模式非空白，用户模式允许空字符串。

SQL004在同一创建事务保存私有spec及现有来源修订边；每步派发前校验冻结来源/配置/spec，实际core消息与各自digest完全一致。`GET /api/prompt-workshop/runs/:id`对compare返回经完整性检查的部分/完整步骤和安全条件摘要，不返回内部profile/密钥。只在A/B两份有效输出及比较记录原子保存后结算一次比较成功。B失败/unknown/取消/超时保留A，缺失B明确显示无确认回答，不能视作完整比较；条件或摘要损坏清除正文并标不可比。不用相同模型自评输出质量。

页面保持原改写 `?run=`，比较另用 `&compare=` 标识恢复；刷新/查询仅GET原记录。新试跑必须显式操作，提示将重测两侧并单独计费，原run恢复不重跑已成功A。资产保存仍待F11-03，不要求先完成比较才能保存。标准模型固定输出上限4,096，model/temperature/输出预留/engine/adapter/assembly均按同一快照，两侧实际消息摘要可展开核对；当前不支持seed。

`test:comparison-process`以3个独立进程顺序打开同一本地PGlite目录，真实source优化→A提交后SIGKILL→新Worker只发B；3次localhost HTTP、比较2次attempt/1次成功，连source合计2次成功/60合成成本，无未知席位。`test:comparison-browser`用已构建SSR/异步Worker模块和隔离单个PGlite驱动验证system/user/partial三组业务；9次localhost HTTP、5次成功/180合成成本，两次完整比较、一次B截断partial。两者及原F10/F11-01回归数据库分开记账，不把合成SSE计入真实质量成绩，也不冒充原生PG多实例。部署镜像仍不复制fixture preloader、无自动DDL/种子或上线动作。


## 当前：L2-F11-03及完整提示词工作坊

L2-F11-03 DONE / PASS_F1103_CONTROLLED，整包L2-F11 PASS_F_CONTROLLED：本人私有提示词/历史列表与详情、变量、不可变版本/旧版分支、CAS冲突保留草稿、复制/JSON与TXT导出、删除/30天恢复和来源撤回已贯通；手工或优化/迭代结果可直接保存，不要求A/B，不派发模型。固定引用按当前用户/工具/来源及生命周期代次复验，恢复只修复同资产内部版本树，不复活旧任务或下游授权；purge遇未确认引用拒绝。SQL005仅增量。223测试/18文件（20项F1103、203回归）、16命令通过；实际资产浏览器2次localhost合成模型HTTP（优化/迭代）、2次成功/40合成费用/无席位；实际资产固定A/B升级回退5阶段含1次SIGKILL，8次localhost HTTP、7次成功/160合成费用，A不重跑、原期限/spec不变，旧资产/历史可重开。20例质量集（12首次system/user各6、8迭代）及4个A/B、评判依据和入门/失败案例已冻结；60优化/迭代槽与8回答槽真实质量全NOT_RUN。固定版本课程/导师只读契约已冻结，F05/F08实际贯通待后续。共11包/33子任务DONE，下一L2-F01-01仅F；F04仍受F02约束。L1-G-F仍绑定039cd733原候选，其余8Gate及真实云/SSO/PG/provider/tokenizer/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F11-03/attempt-01/review.md)。

完整验收命令：`node scripts/verify.mjs F --task L2-F11`。资产API、CAS/生命周期、课程引用边界见[资产契约](./docs/prompt-assets.md)。数据集结构检查不产生真实质量成绩。历史段落描述各自当轮范围，以本段为当前能力说明；目录仍默认准备中。


## L2-F04-01 资料问答入口与私有资料

L2-F04-01已完成本机受控验收。资料问答复用公共队列与本人历史，支持独立入口及 learn 课次或课程正文链接。课程资料在 learn 复核授权，tool 保存引用、长度和摘要。私有文本附件通过受限网关上传、下载、删除及事务回收。执行资料数量、单份及总大小、UTF-8 编码和上下文限制。F04 包为IN_PROGRESS，累计14包和43个子任务DONE。下一项L2-F04-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F04-01/attempt-01/review.md)。

SQL006 增加资料对象、附件和运行来源，按独立迁移流程应用。 [操作与权限边界](./docs/document-qa-intake.md)。


## L2-F04-02 资料问答执行与引用

L2-F04-02已完成本机受控验收。独立 Worker 按冻结配置执行，问答结果保存可核验的引用位置，区分有依据、资料不足与来源冲突。课程授权在派发、交付及核对引用时重新检查。取消后的迟到结果丢弃，结果不确定时保留保守账本占用并仅查询。F04 包为IN_PROGRESS，累计14包和44个子任务DONE。下一项L2-F04-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F04-02/attempt-01/review.md)。 [运行与引用协议](./docs/document-qa-execution.md)。


## L2-F04-03 共享账本与资料问答整包

L2-F04-03及L2-F04整包已完成本机受控验收。问答复用F09的成功额度、跨工具频率与并发、派发及费用账本。供应商明确临时未受理时最多重试一次，未知结果仅查询。可核验用量按冻结价格结算，其余保留预留。冻结20题及引用核验管线，真实60次输出移交L2-I02。累计15包和45个子任务DONE，下一项L2-F05-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F04-03/attempt-01/review.md)。 [题集和核验方法](./acceptance/document-qa-quality.md)。


## L2-F05-01 固定成果、导师证据与比较

L2-F05-01已完成本机受控验收。tool 权威保存原输出和人工修订，learn 本人确认后仅保存固定版本引用，正式提交将其纳入证据摘要。导师仅在当前分配下读取该提交的确切引用，tool 逐次复核，撤销和越版本拒绝。比较页显示首版、修订、来源、辅助条件和行差异，复测与迁移以冻结样本验证。L2-F05 包为IN_PROGRESS，累计15包和46个子任务DONE。下一项L2-F05-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F05-01/attempt-01/review.md)。 [使用与迁移](../learn/docs/tool-evidence.md)。


## L2-F05-02 本人成果导出

L2-F05-02已完成本机受控验收。本人尝试可导出 ZIP，保留原创与公开给本人的反馈，课程到期仍可导出。当前依赖过滤课程材料、教师示例及不可拆分来源，已确认工具引用由 tool 重验。清单列出实际条目、大小和 SHA-256。L2-F05 包为IN_PROGRESS，累计15包和47个子任务DONE。下一项L2-F05-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F05-02/attempt-01/review.md)。 [导出与清单格式](../learn/docs/owner-evidence-export.md)。


## L2-F05-03 成果撤销与生命周期整包

L2-F05-03及L2-F05整包已完成本机受控验收。撤权事件按单调修订送至两个域，恢复后的旧导师委托、固定成果和课程资料引用仍失效。受控时钟验证孤立上传7天、成果恢复窗30天和日志90天。tool 回收须核实后继引用、跨应用确认及供应商席位。累计16包和48个子任务DONE，下一项L2-F06-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F05-03/attempt-01/review.md)。 [回收与迁移](../learn/docs/evidence-lifecycle.md)。
