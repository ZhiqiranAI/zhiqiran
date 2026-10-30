# L1-F07-03 实际发布物、受控教学演练与P冻结验收

结论：`DONE / PASS_F_CONTROLLED`，F07整包DONE；七包/21子任务DONE，93子任务/31包NOT_STARTED。下一可执行L1-F08-01，9个网站Gate和课程G0—G4均NOT_RUN。真实工具、非作者独立复做和实际试讲未执行；本轮没有连接真实云、计费模型、生产凭据、外部发布、推送或部署。

依据实施计划v2.3.22的03任务，更新为v2.3.23/技术2.1.19。执行基线`a8bea163e4e19bf7b15045aa6d328e90e394fcd3`加本轮工作树；[任务runner](./runner/receipt.json)与[整包runner](./package-runner/receipt.json)均保留dirty=true，绑定源摘要`101680283adfdae857b2cdb591e1ec0cff86c644dd089a9b3da59ffed667c50b`。回执不声称最终提交SHA已被执行；[meta检查](./meta-checks.json)复核最终源/配置/锁/夹具摘要一致，提交封存相同内容。

## 实际交付与编排

- 来源D02 33/D06 32/D16 30页共95页，完整提取上屏与教师口述为190篇独立稿；另加仅X01后发的R01单页。96页16:9上屏对应18份课件PDF，3份完整教师讲义PDF及6份独立学员指导PDF，共27件121页。[教材索引](../../../../../apps/learn/publication-index.md)、[逐页来源](../../../../../apps/learn/content/private/fde-publication/publication.json)、[生成字节清单](../../../../../apps/learn/content/private/fde-publication/generated.json)。不是数页摘要替代整套源课件。
- 9份实际角色[文件清单](./file-lists/)包含文件名、格式、字节与SHA；教师清单另列用途/环节/分支，学员清单仅初始项以免提前泄露后发页。清单自身SHA在外层资源清单中固定，后发项以当前下载界面为准。新增27PDF/9清单与原26资源组合成62资源、93用途绑定；原三份空白Word与21原输入保持原字节，D16十原件仍2PDF/2Word/6TXT。
- 41个原格式用途分别实际转换，143张PNG均由脚本完整读取并由独立合成复核身份批准；27份新PDF的121页另作结构/字形边界和逐页视觉检查，见[视觉复核](./visual-review.json)、[全部联络图](./pdf-visual/receipt.json)。本轮没有声称真实教师审批或目标Word编辑通过。
- 先创建六个关闭课次，逐次显式开/关D02、D06正常/X01/X02/X03、D16；保存合成V0/询问文件、教师核对和发放分别留事件，不自动发M04/R01。D02 P13/C、P28—29/M04及P30—33/复盘另发；D06三异常各独立单页，P28—32复盘回正常课次另发；D16 P27—30复盘另发。教师完整讲义和95页口述备注始终teacher，学员和投屏只得获准上屏。
- D02 P28来源20分钟包含先6分钟V0再14分钟更新：V0阶段用初始学员指导，核对后才发包含P28的PDF。逐日420分钟仅为原安排，实际教学分钟为null，不把脚本快速运行当作完成1260分钟课程。
- 受控业务端口实际完成93文件GET核SHA、10份后台角色ZIP并用系统unzip逐件验CRC/manifest/SHA；D16晚发复盘后17件明确选择16+1。浏览器也实际操作17项全选禁建、取消一项后创建/下载16件ZIP。仍保持每包16件、每次转换12页的硬边界，不静默漏文件。[演练回执与十个ZIP](./orchestration/rehearsal/receipt.json)、[HTTP/浏览器](./http-browser/receipt.json)。

## 代码与来源保护

新 `sample-publication.server.ts`校验95页映射/原SHA、独立上屏/备注SHA、阶段/分支及逐日分钟；配方绑定原学员版摘要、渲染器和生成器源码。所有派生块完整保存生成依赖，依赖写完后用既有受信函数登记当前代次，再独立审批。改变来源正文后旧PDF不能准备候选或复用审批。教师原格式新增明确teacher用途，不改变原资产分类。

投屏服务只对当前课节上屏块及对应个人备注执行必要读取，每块仍走原SQL授权和同事务快照；其他课程读取默认保持完整行为。下载面板增加明确选择与所选数量，17项时不发超限请求。新publication/teaching构建入口与三个显式CLI只用于fixture；Web不自动导入/生成材料。

原67来源、F07-02私有稿/原Word及历史执行证据与基线逐字节不改。原课程仍SOURCE_IMPORT_ONLY，另设LOCAL_CONTROLLED_ONLY需fixture与库所有者准入同时满足；真实模式、正式候选、静态客户端/镜像不开放私有材料。素材平台发布权仍UNKNOWN_RELEASE_RIGHTS，逐文件本地批准不授予外部发布/转发权。

## 命令与结果

以下命令均从仓库根执行；原生转换使用获准的本机执行上下文，子进程仍断网、无生产凭据。

| 命令 | 实际结果 |
| --- | --- |
| `node zhiqiranxyz/apps/learn/scripts/build-sample-publication.mjs` | 27实际PDF成功；配方5245f259d716be7f393cfebbd1f64bdb4d93da4d500c5e7573a6c1540be93a9c，SHA及95来源映射校验通过 |
| `node zhiqiranxyz/apps/learn/scripts/setup-sample-publication.mjs` | 新专用本地库62资源、41用途审批、9清单、初始六课次CLOSED；重复运行exit1 DATA_CONFLICT，拒绝覆盖 |
| `node zhiqiranxyz/apps/learn/scripts/freeze-teaching-checklist.mjs` | FROZEN_DEFINITION_ONLY，14用例/62文件SHA；NOT_RUN，非教学通过 |
| `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F07-03` | check、learn288/288（38文件、0失败/跳过）、build、52组HTTP/浏览器、www21/21及check/build，均exit0 |
| `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F07` | 三子任务整包适用矩阵独立运行；同样288/288、52组、www21/21和双构建，均exit0 |
| `/Users/anray/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 zhiqiranxyz/docs/execution/learn/L1-F07-03/attempt-01/pdf-qa.py` | 27PDF/121页结构、文字边界、比例与全部审批图片校验；37张联络图逐页视检通过 |
| `node zhiqiranxyz/docs/execution/learn/L1-F07-03/attempt-01/meta-check.mjs` | 源/配方/夹具/配置/锁/原件、PNG/ZIP/清单、P/任务统计、链接、范围及历史证据核对通过 |
| `git diff --check`、`git diff --cached --check` | 通过 |

[逐项断言](./assertions.md)、[最终复核](./final-review.md)、[完整变更文件](./change-files.json)、[原始日志清单](./log-format.json)。既有受控断网备用包、撤销/重批、跨科目/转换器隔离、两班及原格式路径均回归，不能扩大成真实课堂离线验收。

## 失败保留及修复

[失败runner](./failed-runs/runner-01/receipt.json)保留287通过/1失败的原始JSON，失败回执自身为FAIL，不把其零testCount当作PASS；[开发运行](./development-runs/)保留早期类型/构建/测试/HTTP失败。修复了Zod共享schema归属、内容kind及TS类型、脚本工作目录、全量依赖写完前注册导致的STALE_ARTIFACT_GENERATION。浏览器标题同时匹配h1/h3时改为明确h1，未删除断言。

完整95页暴露投屏读取全课程所有正文/下载索引的冗余，已收窄为当前课节上屏和对应个人备注并维持逐块SQL授权；权限集成校验仍需约5.1秒，原默认5秒不足，现明确该组合用例30秒预算，所有授权反例完整执行，性能SLA保持P待验。初次误用documents产物标记传pdf被参数校验拒绝，改用pdf官方标记后重生成，不是自动审批拒绝。本轮无自动审批审查拒绝。

原始日志按字节封存raw-logs.tar.gz；可读副本只去ANSI/控制字符、行尾空格和多余末尾空行，[摘要映射](./log-format.json)可核对。旧失败不是当前通过证据。

## P冻结、风险与下一项

[14项P清单](./p-checklist.md)及[冻结JSON](./p-freeze.json)包含5项真实工具、三日独立复做120/180/240分钟、三日420分钟试讲、权利/环境、问题修订和目标设备检查。执行者/复核人/排期/候选/镜像/环境/预算/权利确认均未填，执行证据为空；所有用例NOT_RUN。来源写作计划中的有限作者历史工具记录仅ORIGINAL_SCOPE_ONLY，不改绑本轮。

未决风险：逐文件平台发布权/实名内容负责人待确认；真实工具模式/Skill/外部参考当前可用性未检；目标Word实际编辑重开、真实教室设备、非作者独立复做和试讲未验；云/生产角色/Linux/SAE、多连接竞态、性能与恢复留I/P。已下载离线字节不可由撤权擦除，分支之间人工文件带入风险须在P观察并执行保管/旧包处置。

Gate：网站九个NOT_RUN，课程G0—G4 NOT_RUN；本任务和F07包仅PASS_F_CONTROLLED。下一可执行 **L1-F08-01**：运营/审批/问题处理、审计及请求标识、统一账号停用/注销、本人数据导出/删除/恢复/清理、备份恢复及撤权重放。没有自动开始下一任务，L1-G-F尚未准许L2工具启动。
