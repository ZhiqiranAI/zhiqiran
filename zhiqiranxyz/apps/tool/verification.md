# F09阶段验证与受控运行

本应用的F runner为`node scripts/verify.mjs F --task L2-F09`，从仓库根可执行`node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F09`；`verify-local.mjs`兼容入口无参数时执行整包。`verify:f/i/p`已注册；F精确选择01/02/03时仍回归整个当前F09集合，回执只声明所选范围，只有整包才写packageComplete。未来F10等未实现任务拒绝，不能借F09结果冒充它们通过。

`acceptance/f09-tests.json`固定各子任务的具名检查，runner同时检查本阶段源测试文件、非空/无跳过/TODO/失败、重复/缺失/未登记断言。未知ID、错误阶段、重复/未知参数、空套件、fixture/real混用、生产环境执行F均非零。支持`F --task ...`及包管理器转发的`F -- --task ...`。F前置为已封存的L1-G-F和01/02历史回执，逐字节/源码祖先核对；它们只准入后续F，不重绑到当前HEAD，也不授予real权限。

F运行白名单环境，预加载出站拒绝与显式fixture bootstrap，不读取真实`.env`/凭据。I/P入口只保留真实集合及精确候选/Gate/授权/可信回执的准入规则；当前真实断言和授权未注册，实际CLI在读取任意admission路径或导入provider前拒绝，结果NOT_RUN。纯政策单元测试的模拟合法I/P上下文不算真实联调或性能通过；RELEASE不在此runner可执行范围。

runner同轮运行check（含mjs语法）、tests、Web/Worker build、01 HTTP/浏览器、www消费者、02独立进程恢复、03 HTTP/SSE/管理/生命周期、静态交付配置。所有回执绑定verificationId、Git源码SHA、可执行输入、根/应用锁、命令/退出码与断言。生成routeTree每次重生，作为生成物排除手写输入；真实env文件也不纳入输入读取。源码dirty可做开发验证，但仅全部输入与已提交SHA相符的整包才产生`FROZEN_F09_CONTROLLED_CANDIDATE_ONLY`；这是F09工程候选，非L2-G-F、镜像、I/P或发布批准。

每次验证按verificationId使用独立PGlite目录；SQL/seed摘要不匹配时保留旧目录并拒绝，不清库。交互开发如已有旧fixture，请先检查旧目录，再选择显式新隔离ID，例如`TOOL_VERIFICATION_ID=local-f09-03 node zhiqiranxyz/apps/tool/scripts/run.mjs start`。不以重建生产数据或改历史回执解决模式/结构冲突。

`test:control`只使用127.0.0.1:3040实际Web/浏览器及3041内建API transport harness。后者严格要求F标记和进程IPC，用内置合成provider测试第三工具/生命周期，不是额外生产入口。全部测试进程退出后释放端口。`test:persistence`使用独立构建的Worker及实际本机文件库，保留预期SIGKILL/uncertain语义；没有真实模型或云调用。

[交付配置](./deploy/pipeline.json)保持enabled=false，Dockerfile只静态检查；Node基础镜像目前固定tag、未验证digest，应用独立安装及镜像/CI/角色/TLS交I，全部吞吐/时限/负载交P。生产无自动DDL/seed/预算；Worker缺F10适配器时拒绝。参见[当轮证据](../../docs/execution/tool/L2-F09-03/attempt-01/review.md)。
