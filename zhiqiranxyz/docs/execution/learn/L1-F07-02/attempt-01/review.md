# L1-F07-02 独立学员版及输入编排验收

结论：`DONE / PASS_F_CONTROLLED`。F07包保持IN_PROGRESS，下一可执行L1-F07-03，九个Gate均NOT_RUN。本轮只在本机fixture、合成身份和无网络转换器中执行，无真实云、模型、推送、部署或外部发布。

依据开发计划v2.3.21中的02任务，输出计划v2.3.22、技术2.1.18。运行基线为`ec5c3fcfa1b17f26acc21eea7d151a48291cd09e`加本次工作树；[正式runner](./runner/receipt.json)明确dirty=true，以源码摘要`d6b9be2642eeafd56728a0479b8312cf0ab2c04c555f5cd235f0d147a64e5dab`绑定最终代码/配置/原件。该回执没有冒称最终提交SHA已被执行；提交包含相同源摘要，另由[meta检查](./meta-checks.json)确认。

## 实现与来源

- 新建独立学员稿12篇、分支TXT两件、实际空白Word三件；六课节、26资源、34用途绑定。三Word为独立空白工作稿，并未复制、改名或降级原教师Word；D16仅提取固定十题的问题，不提供教师判据或回答。
- 原67件及来源manifest逐字节保持与基线Git一致，原`fde-samples`继续SOURCE_IMPORT_ONLY。21份raw_input另作明确受控用途选择，其他教师/答案/讲义文件不进入新课程。来源文件ID/版本/摘要、母稿摘要、生成器配方与产物SHA可回查[新稿清单](../../../../../apps/learn/content/private/fde-edition/edition.json)、[生成清单](../../../../../apps/learn/content/private/fde-edition/generated.json)及[资源/审批回执](./orchestration/native/edition-receipt.json)。
- 新课程`fde-classroom-samples`为LOCAL_CONTROLLED_ONLY：需服务端固定fixture模式及库所有者明确准入，015默认关闭；real管理/当前内容/预览/文件及正式候选拒绝。Web/Worker无边界表或旧帮助函数执行权，不能通过删scope解除约束。外部平台发布权仍UNKNOWN_RELEASE_RIGHTS，原来源权利条目不改。
- 三份Word及D16四份原PDF/Word共10个用途绑定逐一准备、实际转换、读取全部PNG、用独立合成复核员批准，再由独立发布员提交本地试用；普通候选素材审批无法替代原格式PNG审批。先发布不要求文件的关闭课次快照用于审批，再补齐必需输入并独立发布，最后创建及开放课次。

## 编排结果

| 场景 | 初始清单及后发规则 | 实测 |
| --- | --- | --- |
| D02 | M01/M02/M03/M06及新空白Word；C/M05另发；M04须先核对所有当前学员已保存G-V0，再另发 | 初始无M04/M05；提前发M04拒绝；登记不放行；一名学员未登记仍拒绝；全部登记后显式发放，HEAD/Range及原字节成功 |
| D06正常 | 原M01/M02及新空白Word，保留正常基线 | 无X01回复或地点C；不借异常绑定 |
| D06 X01 | 原M02/X01卡、另制地点缺失输入和空白Word；判断/暂停/询问/恢复条件保存后核对，再另发R01 | 原M01不向此分支发放；先问后回复；R01仍需独立显式发放；正常/X02/X03和另一班不能借上下文下载 |
| D06 X02/X03 | 各用原M01/M02、各自异常卡和空白Word，分支课节/课次独立 | 当前DTO、HTTP、SSR/水合没有R01或地点C；跨分支HEAD拒绝 |
| D16 | 原M01—M10十件（2PDF、2Word、6TXT）及新空白Word，固定十题回答/引用留空 | 十一文件逐件GET核SHA；真实后台ZIP下载、解包和manifest逐件SHA一致；来源、适用范围、冲突及待核保留 |

教师登记只记录对已有文件的自述，保存文件名/SHA和当前课次/权益/版本，不上传正文、不计成绩、不证明真实工具或真实学员实作。班级revision/policy CAS、同键幂等、错班/错检查项/错角色/错误参数拒绝；成员、教师权限、课次或当前内容变化退役记录和阶段发放。恢复权限、重放旧请求、重新登记均不自动复活旧发放。中央逐请求授权及教师个人投屏继续受前置约束。

D16、D02和分支实训继续使用已有工作文件、引用和续作位置；只提示当前获准输入，未批准必需输入时既有实训授权规则阻断执行提示。没有为F生成真实模型结果、成绩、学习通过或额外成果台账。

## 命令及结果

| 命令（仓库根） | 结果 |
| --- | --- |
| `node zhiqiranxyz/apps/learn/scripts/build-sample-edition.mjs` | 三份实际DOCX；最终配方/产物见generated.json；第一次受限沙箱无法运行ps，改用获准的本机隔离执行后通过 |
| `node zhiqiranxyz/apps/learn/scripts/setup-sample-edition.mjs` | 专用持久fixture初始化，26资源/10原格式用途审批；纯本地trial；重复创建拒绝覆盖 |
| `node zhiqiranxyz/docs/execution/learn/L1-F07-02/attempt-01/canonical-qa.mjs` | documents官方render_docx.py，三文件六页；隔离网络拒绝，逐页视检通过 |
| `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F07-02` | check、learn **281/281，36文件，0跳过/失败**、构建、HTTP/浏览器 **44+4组**、www **21/21及check/build** 全部exit0 |
| `node zhiqiranxyz/docs/execution/learn/L1-F07-02/attempt-01/meta-check.mjs` | 最终源/config/锁文件、原67件、新稿/Word/ZIP/图片、统计/链接/修改范围和历史证据完整性核对通过 |
| `git diff --check`、`git diff --cached --check` | 通过 |

[逐项断言](./assertions.md)、[正式测试JSON](./runner/vitest.json)、[HTTP及浏览器](./http-browser/receipt.json)、[ZIP核对](./orchestration/zip-receipt.json)、[可视复核](./visual-review.json)、[完整文件清单](./change-files.json)。旧F06断网包流程本轮回归通过；本任务不将其扩大成新样章真实教学或外部设备验收。

## 发现与修复

保留[失败运行](./failed-runs/)和[开发复测](./development-failures/)；未删除失败或改测试分母。修复了候选发布清除载荷时来源围栏误拒、测试发布scope与API路径/文案不符、故障注入摘要格式错误及新增测试联合类型收窄。完整测试一轮发生既有PGlite持久重开超时，限制本地并行测试为4个worker后完整281项通过，未放宽超时或跳过断言。Word首轮出现D02单独尾页和D16表格行跨页，已缩小表格段后距、设置行不拆分并重新渲染六页。

没有自动审批审查拒绝；原生转换在外层受限沙箱遇到ps禁止，申请的本机执行仍使用应用自己的无网络、无凭据转换沙箱。首轮旧排版及失败日志仅为历史失败，最终图片由[视觉清单](./visual-review.json)引用。原始日志见raw-logs.tar.gz，可读副本只去ANSI/控制字符、行尾空格和多余末尾空行，摘要见[日志清单](./log-format.json)。

## 未决风险与移交

- UNKNOWN_RELEASE_RIGHTS仍未解决，明确的逐件平台发布/转发授权及实名内容责任人留03/I/P；本地审核不解原来源围栏、不允许正式发布。
- 核对事实依赖教师真实检查文件；本次是明确标记的合成保存文件和教师自述，未验证真实学员成果、模型工具、独立复做或试讲。03准备演练及P清单，实际工具/师生教学由L1-P02承担。
- 服务端可以拒绝跨分支请求，但不能消除已下载/已阅读内容的人为携带；离线旧文件不能远程收回，需教师监督和版本说明。
- 原生转换为本机macOS受控证据；Linux/SAE字体/容器、真实RDS并发重试/前向SQL/独立角色及OSS存储策略仍未运行，交I；性能、容量与恢复交P，外部发布交RELEASE。构建仍有既有大chunk提示，不表示性能通过。

Gate：九项均NOT_RUN；F07包未完成，L2工具开发仍不得绕过L1-G-F。下一可执行任务：**L1-F07-03**，不自动继续。
