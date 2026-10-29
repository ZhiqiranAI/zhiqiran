# L1-F03-01 课程配置、母稿导入、角色DTO与独立公开数据

2026-10-29（Asia/Shanghai）。输入main/clean，HEAD `fd3d454ae9a6c66c038a7ef1d579ece7afe1c79b`；验证为本任务dirty实现候选，最终代码与证据提交由Git记录。依据实施计划v2.3.8的L1-F03-01、PRD1.4.1 R-COURSE-01/04/07/08及R-CLASS-01/07、技术2.1.4第4/6/8章、线下规范FR01/FR02/7.2、F01契约与阶段移交；输出计划2.3.9、技术2.1.5。releaseScope=`L1-course-configuration-draft-public-synthetic`，stage=F，owner/reviewer=Codex实现与本地自检；无独立人工签收或真实教学批准。

结论：**本子任务DONE / PASS_F_CONTROLLED，F03包IN_PROGRESS，全部Gate NOT_RUN。** 输入前置L1-F02已DONE；只解锁F03-02，不授予真实联调、教学、性能或发布准入。完整文件清单见[changes](./changes.md)，候选、锁/源码/配置/内容/fixture摘要见[fingerprints](./fingerprints.md)，原始机器回执及逐命令输出见[runner](./runner/receipt.json)。

## 1. 原子断言、实现与实测

| assertionId | 来源及预期 | 实测与证据 | 结论 |
| --- | --- | --- | --- |
| F0301-CONFIG | R-COURSE-01/04；新增课程不改路由/模板，课程不写死FDE数量 | 严格Zod课程/科目元数据、cohort/self_paced交付方式、text/video/mixed课节、九项教学单元字段、独立正文块、目录树；两份不同配置通过同一导入/模板持久保存，新增第二门合成课不改组件；视频/字幕为逻辑ID，未声称可播放 | PASS_F_CONTROLLED |
| F0301-ID | R-COURSE-01、FR02；稳定章节/块ID与原编号分开 | 显式subject命名空间ID、可选课程编号字段与标题/排序分离；改名/换序保持节点/块ID；拒绝重复、越科目ID、缺引用、目录环；管理预览以ID作锚点。SQL身份登记保留删除后的ID种类/受限性质，不能移除再重加规避限制 | PASS_F_CONTROLLED |
| F0301-CLEAN | R-COURSE-07、技术4/8；母稿不执行、教师原件不变学员版 | 换行/控制字符规范化，安全文本Markdown标题/段落/围栏代码；非代码区域原始HTML/MDX标签及未闭合代码围栏拒绝。React文本渲染转义代码，链接/图片语法不生成URL/对象；脚本、事件属性、javascript链接均不执行/不形成DOM。教师原件/内部答案不能宣称learner源，未声明字段拒绝 | PASS_F_CONTROLLED，支持子集见下 |
| F0301-DRAFT | R-COURSE-05/06、本子任务导入边界 | SQL工作稿表+摘要比较+科目行锁+审计。重导入需当前digest，冲突整事务回滚；草稿不写当前内容、已发布正文/绑定、审批或发放。独立内容状态/编辑状态/教学检查保留；导入不将NOT_RUN变verified | PASS_F_CONTROLLED |
| F0301-AUTH | R-COURSE-07、角色契约 | 独立创建/逐科目编辑职责，teacher/read、management/preview和认证中心isAdmin均不自动获得写权限；创建者仅在有效创建职责内建立新科目及本人该科目编辑职责，期限继承。停用/过期/撤销职责拒绝；只有获准者在工作台看到管理入口 | PASS_F_CONTROLLED |
| F0301-SQL | 技术6、F02数据边界 | 003显式空库SQL，全部新增表RLS+撤销PUBLIC，Web只有具名函数权限；SET ROLE实际证明直接读工作稿表42501、无身份调用拒绝、合法管理函数可运行。与角色/工作稿/ID登记/审计同事务执行，无迁移历史或云DDL | PASS_F_CONTROLLED |
| F0301-DTO | R-COURSE-07/08、FR01、角色/阶段契约 | management工作稿与learner/teacher当前DTO分开；路径固定角色、当前身份再验科目/权益；每块复用AccessService同快照。多角色账号切到learner也不含讲义/内部答案，未发放阶段讲评在序列化前排除；学员DTO无源路径、对象键、逻辑媒体键、教学审核字段；管理权不转教学权 | PASS_F_CONTROLLED |
| F0301-CURRENT | R-CLASS-01/07、本子任务读取契约 | 用独立管理员SQL布置唯一当前课程验证读取：草稿再改不改当前正文；课次未发放块拒绝，受控发放后可读；隐藏路径/撤销成员后不再交付正文；另一账号/错误权益不能读。此为读取契约测试，不宣称发布协议或两班完整业务完成 | PASS_F_CONTROLLED |
| F0301-API | 技术4/9，实际入口而非纯mock | /manage/courses SSR与同源管理API，Origin+会话CSRF；匿名401、无职责403、草稿冲突409；固定learner/teacher API忽略role升权。SQL故障保持503而非内存成功；全部受限响应private/no-store。HTTP导入第二合成课后关闭服务、重开本地PG目录，工作稿仍在且当前表为空 | PASS_F_CONTROLLED |
| F0301-UI | R-COURSE-01/05，受控管理入口 | JSON文件导入/编辑/保存/按科目读取/清理后管理预览、稳定ID/受众/阶段标记；失败保留输入并提示重读合并。无发布按钮；logout信号/隐藏或BFCache恢复先卸载编辑视图再重验，重新加载工作稿，不向LocalStorage/IndexedDB写正文 | PASS_F_CONTROLLED |
| F0301-PUBLIC | R-COURSE-07、AC-COURSE-05的公开切片 | www只读自己独立public-catalog.json及public契约；两门合成课程均筹备，独立样例明确public标记与本地自检引用。额外受限字段/未批准状态拒绝；3个实际公开SSR、受限ID404、SSR/hydration/浏览器产物受限标记扫描通过，无learn/DB/母稿依赖 | PASS_F_CONTROLLED |

组合AC-COURSE-01/03/04/05及AC-CLASS-01尚未整体通过；本回执仅给上表F0301子断言结果。添加/删除/排序/隐藏/共享引用的完整管理操作、必需依赖发布阻断、媒体交付和两班/结课等仍有后续义务，不以配置字段和受控SQL替代它们。

## 2. 实际命令与结果

从仓库根执行：

```sh
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F03-01
```

退出0，PASS_F_CONTROLLED。等价包入口为`pnpm --dir zhiqiranxyz/apps/learn run verify:f -- --task L1-F03-01`；本轮实际使用Node入口。runner按顺序执行：

| 实际子命令（learn目录） | 结果 |
| --- | --- |
| `node scripts/run.mjs check` | exit 0，路由生成及TypeScript通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt目录>/vitest.json` | exit 0，11文件81测试全部通过、无skip/todo；原67+课程SQL/角色/API10+新增UI4 |
| `node scripts/run.mjs build` | exit 0，SSR及客户端构建通过 |
| `node scripts/run.mjs test:smoke` | exit 0，13组本地HTTP/持久目录/客户端边界检查通过，真实云/认证/模型调用0 |
| `node ../www/scripts/verify-local.mjs` | exit 0，www路由生成/TypeScript、11文件21测试、构建、3公开SSR/私有ID404/产物扫描通过 |

另实际执行`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F03-02`，按预期exit 1 / MISSING_STAGE_ASSERTIONS，未运行后续任务。

www验证器使用自有白名单环境与相同出站拒绝；默认Vite fixture不加载.env，显式real才使用既有基础设施配置。测试/构建日志中的工具耗时与体积均不是性能验收。81+21共102测试通过，不计作Gate成绩。

本轮未改依赖版本或根锁、未修改允许目录外的任何受控仓库文件；新增包导出和脚本不改变importer依赖。前序本机node_modules的临时依赖目标被清理，首次check发现缺PGlite、OSS SDK/credentials及类型；仅在/private/tmp恢复既有精确版本PGlite0.3.14、ali-oss6.23.0、credentials2.4.5和types6.23.3，禁用安装脚本。npm registry的标准依赖下载不是云业务连通；传递安装不构成完整锁定干净安装的证据。Node为v24.12.0，目标Node22/干净安装仍未验。最初pnpm入口无输出后中止，最终未用其结果冒充成功。

## 3. 失败记录、复核边界和剩余风险

- 前置依赖缺失及首次npm沙箱DNS ENOTFOUND未视为测试通过，恢复临时依赖后check通过。首次www检查发现fixture envDir字面量类型不匹配，修正后TypeScript/21测试/构建通过；[初次类型失败日志](./preliminary/www-type-failure.log)保留。
- www第一次沙箱内启动SSR退出，未得HTTP成功；[失败日志](./preliminary/www-loopback-sandbox-failure.log)保留。随后仅为本机回环监听扩大执行权限，同样的环境白名单及出站拒绝下通过，最终完整runner也通过。没有自动审批拒绝或外部发布授权扩展；临时HTTP服务和数据目录已关闭/清理。
- 为避免引入新依赖/根锁变更，本任务采用安全文本Markdown子集并同步技术方案：不宣称完整GFM/HTML白名单富排版已实现。复杂表格、图示和真实母稿格式适配须F06/F07结合实际教材复核；当前两份合成输入不代表真实教学素材转换。
- 视频/字幕/混合课节仅完成配置、来源分类与DTO边界，不把占位资源当播放器/字幕/媒体网关通过。当前站点数据只有筹备标记和独立合成公开文本；public批准标记为本地自检合成内容授权，不冒充独立人工批准、真实教材授权或外部发布。
- 没有审核/nonce/原子发布实现，也没有动态同步www公开清单的发布器；独立清单当前由代码审核维护。它们的完整候选审核/预览/发布协议由F03-02/F08接续。当前课程表仅由测试布置，应用导入从不写它。
- 本地嵌入式PG证明受控SQL/权限/回滚结果；不证明真实RDS多连接争用、角色配置/网络、真实SSO/OSS/SAE身份或跨应用认证。I/P/RELEASE保持NOT_RUN，不因缺生产凭据阻断F。
- www既有Skill模块的浏览器Node模块externalize、静态路径和较大chunk构建警告保留于日志，本次公开课程功能检查通过；旧执行接口迁移及构建单元收口交F09/F08，不顺带改动允许范围外的共享运行代码。正式镜像/远端CI未构建或执行。

## 4. 状态与移交

详见[逐项移交](./handoffs.md)。F03-01本地复核DONE；L1-F03包IN_PROGRESS，02/03 NOT_STARTED；38包114子任务不变，其中7子任务DONE/107 NOT_STARTED，2包DONE/1包IN_PROGRESS/35包NOT_STARTED，9Gate均NOT_RUN。全部真实服务、模型、性能、教学与实际RELEASE未执行。

下一可执行任务：**L1-F03-02：贯通编辑、预览、审核和原子发布，区分草稿/教学验证/网站发布；固定产物夹具验证指纹、nonce、工作稿冲突和失败不影响当前内容。** 其前置01已完成，仍限F受控环境。本轮到01为止，按用户要求生成本地Git提交，不推送。
