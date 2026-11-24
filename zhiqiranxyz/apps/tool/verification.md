# F09阶段验证与受控运行

本应用的F runner为`node scripts/verify.mjs F --task L2-F09`，从仓库根可执行`node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F09`；`verify-local.mjs`兼容入口无参数时执行整包。`verify:f/i/p`已注册；F精确选择01/02/03时仍回归整个当前F09集合，回执只声明所选范围，只有整包才写packageComplete。未来F10等未实现任务拒绝，不能借F09结果冒充它们通过。

`acceptance/f09-tests.json`固定各子任务的具名检查，runner同时检查本阶段源测试文件、非空/无跳过/TODO/失败、重复/缺失/未登记断言。未知ID、错误阶段、重复/未知参数、空套件、fixture/real混用、生产环境执行F均非零。支持`F --task ...`及包管理器转发的`F -- --task ...`。F前置为已封存的L1-G-F和01/02历史回执，逐字节/源码祖先核对；它们只准入后续F，不重绑到当前HEAD，也不授予real权限。

独立 F09 对实际执行的完整 Tool F 测试集合做严格登记核对。`assertions` 记录 F09 所选子任务，`testInventory` 按所属任务记录执行与登记总数，以及所选断言和其余回归的分项数量。F04-03 的资料问答案例从版本化数据集登记，F08-01 的工具发布顺序从独立清单登记。[差异复核与新回执](../../docs/execution/tool/L2-F09/attempt-01/review.md)

F运行白名单环境，预加载出站拒绝与显式fixture bootstrap，不读取真实`.env`/凭据。I/P入口只保留真实集合及精确候选/Gate/授权/可信回执的准入规则；当前真实断言和授权未注册，实际CLI在读取任意admission路径或导入provider前拒绝，结果NOT_RUN。纯政策单元测试的模拟合法I/P上下文不算真实联调或性能通过；RELEASE不在此runner可执行范围。

runner同轮运行check（含mjs语法）、tests、Web/Worker build、01 HTTP/浏览器、www消费者、02独立进程恢复、03 HTTP/SSE/管理/生命周期、静态交付配置。所有回执绑定verificationId、Git源码SHA、可执行输入、根/应用锁、命令/退出码与断言。生成routeTree每次重生，作为生成物排除手写输入；真实env文件也不纳入输入读取。源码dirty可做开发验证，但仅全部输入与已提交SHA相符的整包才产生`FROZEN_F09_CONTROLLED_CANDIDATE_ONLY`；这是F09工程候选，非L2-G-F、镜像、I/P或发布批准。

每次验证按verificationId使用独立PGlite目录；SQL/seed摘要不匹配时保留旧目录并拒绝，不清库。交互开发如已有旧fixture，请先检查旧目录，再选择显式新隔离ID，例如`TOOL_VERIFICATION_ID=local-f09-03 node zhiqiranxyz/apps/tool/scripts/run.mjs start`。不以重建生产数据或改历史回执解决模式/结构冲突。

`test:control`只使用127.0.0.1:3040实际Web/浏览器及3041内建API transport harness。后者严格要求F标记和进程IPC，用内置合成provider测试第三工具/生命周期，不是额外生产入口。全部测试进程退出后释放端口。`test:persistence`使用独立构建的Worker及实际本机文件库，保留预期SIGKILL/uncertain语义；没有真实模型或云调用。

[交付配置](./deploy/pipeline.json)保持enabled=false，Dockerfile只静态检查；Node基础镜像目前固定tag、未验证digest，应用独立安装及镜像/CI/角色/TLS交I，全部吞吐/时限/负载交P。生产无自动DDL/seed/预算；Worker缺F10适配器时拒绝。参见[当轮证据](../../docs/execution/tool/L2-F09-03/attempt-01/review.md)。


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


## 当前：L2-F11-02同条件A/B与部分恢复

L2-F11-02 DONE / PASS_F1102_CONTROLLED：业务compare按prompt-workshop-ab-v1冻结本人来源、模型条件、单案例/变量及A/B最终消息摘要；system只换system正文，user固定system并附同一JSON案例，user显式空案例可用、system空白拒绝，变量单次字面替换且展开预限额。A→B顺序，共用120秒和一次追加（最多3次尝试）；两回答/比较记录/成功次数原子提交，B失败或未知保留A与真实费用，不重跑A，条件损坏明确不可比。SQL004仅增量扩展，30天后合格purge同时擦除比较私有正文、保留审计摘要。203测试/16文件（新增40、回归163），固定A/B重建、tool检查/构建、原HTTP/升级恢复、工作坊及A/B浏览器、业务独立进程和静态交付共13命令通过。实际A/B浏览器9次localhost合成模型HTTP，3个source+3个compare，2个完整比较/1个partial，5次成功、9个attempt、180合成成本、无残留席位；另3阶段独立进程含1次预期SIGKILL，重启只发B、期限/spec/A不变。真实云/模型调用0。共10包/32子任务DONE，F11 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，下一L2-F11-03仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F11-02/attempt-01/review.md)。

使用Node24.22.1执行 `node scripts/verify.mjs F --task L2-F11-02`；只登记01/02，F11整包/03明确拒绝。组装版本与字面消息契约见[适配包](../../packages/prompt-optimizer-adapter/README.md)。工具默认仍准备中，真实I/P及发布开关不变。


## 当前：L2-F11-03及完整提示词工作坊

L2-F11-03 DONE / PASS_F1103_CONTROLLED，整包L2-F11 PASS_F_CONTROLLED：本人私有提示词/历史列表与详情、变量、不可变版本/旧版分支、CAS冲突保留草稿、复制/JSON与TXT导出、删除/30天恢复和来源撤回已贯通；手工或优化/迭代结果可直接保存，不要求A/B，不派发模型。固定引用按当前用户/工具/来源及生命周期代次复验，恢复只修复同资产内部版本树，不复活旧任务或下游授权；purge遇未确认引用拒绝。SQL005仅增量。223测试/18文件（20项F1103、203回归）、16命令通过；实际资产浏览器2次localhost合成模型HTTP（优化/迭代）、2次成功/40合成费用/无席位；实际资产固定A/B升级回退5阶段含1次SIGKILL，8次localhost HTTP、7次成功/160合成费用，A不重跑、原期限/spec不变，旧资产/历史可重开。20例质量集（12首次system/user各6、8迭代）及4个A/B、评判依据和入门/失败案例已冻结；60优化/迭代槽与8回答槽真实质量全NOT_RUN。固定版本课程/导师只读契约已冻结，F05/F08实际贯通待后续。共11包/33子任务DONE，下一L2-F01-01仅F；F04仍受F02约束。L1-G-F仍绑定039cd733原候选，其余8Gate及真实云/SSO/PG/provider/tokenizer/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/tool/L2-F11-03/attempt-01/review.md)。

完整验收命令：`node scripts/verify.mjs F --task L2-F11`。资产API、CAS/生命周期、课程引用边界见[资产契约](./docs/prompt-assets.md)。数据集结构检查不产生真实质量成绩。历史段落描述各自当轮范围，以本段为当前能力说明；目录仍默认准备中。
