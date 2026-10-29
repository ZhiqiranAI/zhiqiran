# L1-F01-01 范围、职责与来源基线

日期：2026-10-29（Asia/Shanghai）；任务：L1-F01-01；阶段：F规范交付；attempt：01。输入源码基线为`ea805639bb66783df6a3ca8f6c6b7cfe229a9841`，开始时工作区干净；本目录是该版本的冻结证据，不替代现行主文档。后续变更必须保留此快照并形成增量影响及新attempt，禁止覆盖旧失败证据。

## 1. 来源版本

| 来源 | 版本 | Git blob | SHA-256 |
| --- | --- | --- | --- |
| [ZhiqiranXYZ平台PRD.md](../../../../ZhiqiranXYZ平台PRD.md) | 1.4.1 | `a05c81eb16e4de07edf0f91012bed2e4d873fcff` | `2f39c92d49fef2da8a63e06a5ce8f1055cb422fa0d7e043caaddbeff7792d035` |
| [ZhiqiranXYZ学习应用技术方案.md](../../../../ZhiqiranXYZ学习应用技术方案.md) | 2.1.2 | `9fd1495f918414820929ec2b1537f35755d3b169` | `b488c35ea1307b8ce430f70c4df62b24af25da1f0db97493a7cb97000308a4e0` |
| [ZhiqiranXYZ学习应用开发实施计划.md](../../../../ZhiqiranXYZ学习应用开发实施计划.md) | 2.3.2 | `636472baf64645a3ede57544a6d6efcdad9dbef8` | `c5336fac3d873f05822b5ba503354a07f3632f55c41127d695f866deea2eb8bf` |
| [ZhiqiranXYZ线下教学需求规范.md](../../../../ZhiqiranXYZ线下教学需求规范.md) | 1.5 | `4f20176b5a07a717ee00ef9b74cfcbeac23e3fcd` | `c99c826ef341a4cc204b7a3f6342b54b69ac234aa3c9606bef52b2a0868454fb` |
| [ZhiqiranXYZ提示词工作坊与工具应用设计.md](../../../../ZhiqiranXYZ提示词工作坊与工具应用设计.md) | 1.1.2 | `b0e92ae5220595d4ded749d2d4a81ed235b121d3` | `e7bd953addd8a98f594b2fdb4b570892271a574c4f811fc11468c1dd960a1952` |

根锁文件`pnpm-lock.yaml` SHA-256：`0e28337911377587fa555c41eae9448d287ed9e63a5284d246f11d0bfc48a074`。未安装依赖或运行应用。来源文件hash取修订前提交内容；本次状态回写后主文档字节会变化，不能拿新主文档hash冒充冻结源。成果提交SHA由Git记录，不自引用尚未生成的提交。

prompt-optimizer只作设计输入：本地提交`01170aaa4bded3e17d259888552777099799f7a5`、根版本2.13.0、Node声明^24.22.1（依据工具设计第2/8节）。没有导入core、建立fork或验证运行兼容；固定构建由L2-F10-01完成。当前及未来版本闭源授权依据用户确认，不虚构合同或独立第三方授权。

## 2. 三期releaseScope

| releaseScope | 页面及业务交付 | 数据/运行增量 | 放行与保留未开放项 |
| --- | --- | --- | --- |
| L1-offline | www公开导航；learn课程目录、班级课次、教师讲义/投屏、审批/发布/发放/下载、线下运营；D02/D06/D16及第二门测试课程 | learn_公共课程、班级、授权、文件/派生物、发布/作业/审计；支持self_paced/cohort/personal模型但不冒充后期业务已实现 | L1八个F包→G-F→I01/I02→G-I→P01/P02→G-P→RELEASE；仅启用线下。自学、工具及教练未开放，测试课程不当正式教材 |
| L2-self-tools | 无班自学三种课节、目标/基线、本人尝试/导师反馈、复测迁移与导出；apps/tool先提示词工作坊再资料问答；保留原问答小课 | learn_个人状态/成果/复测；tool_运行、资产、提示词版本及问答附件；xyz_ai_共享派发/费用 | F09→F10→F11；F04另等F02；全部11个F包→G-F，I还等L1-RELEASE；P及同候选RELEASE后开放完整L2。教练未开放 |
| L3-coach-platform | 目标澄清、证据诊断、分级提示/初评、导师纠正、下一步及跨会话恢复；累计平台运营 | learn_教练上下文和已确认状态，复用已有成果；复用xyz_ai_执行控制，不另造工具账本 | F在L2-G-F后；I还等L2-RELEASE；G-P累计67需求、50平台AC、18线下AC；实际部署另需RELEASE回执 |

三期均包含正式服务端权限、持久化、后台作业、失败恢复及管理。F不连接真实云/模型且不测性能；I验证真实业务/质量，P验证全部性能、时限、恢复及真实教学；RELEASE推广同一已验证候选。下一期F与前期I/P可以按计划并行，候选隔离，不提前开放。

后置：线上训练营、完整FDE45天教材、第三工具、图像/多轮/自动评分循环、BYOK、支付订阅、直播、社区证书、公开作品、全站搜索、课程历史/班级版本、任意代码执行及URL抓取。保留D02先V0后M04、D06三分支/R01仅X01、D16十份原格式资料；原材料尚待导入不能用计划替代教学证据。

## 3. 页面、API与数据责任

| 所有者/交付期 | 页面 | API与作业责任 | 权威数据与边界 |
| --- | --- | --- | --- |
| apps/api / L1起 | 统一登录相关入口 | 中央会话验证与注销契约；不承接课程或工具业务API | 身份user_id和会话权威；不假定外部认证表结构，不复制学习/工具余额 |
| apps/www / L1起 | `/courses`、`/previews/:publicItemId`及角色/工具导航 | 只读已批准公开DTO；旧`/skills`或`/tools`只链接/重定向；旧`/api/skills/launch`在F09迁移停用 | 公开介绍/试看；不含讲义、模型凭据或工具运行权威数据 |
| apps/learn / L1 | `/learn/classes/:classId/lessons/:lessonId`、`/teach/...`、`/manage/subjects/...`、`/manage/classes`、`/manage/grants` | learner/teacher/manage API、下载HEAD/GET/Range、审批/发布/发放、预览/包任务；Web/Worker/隔离转换器各自运行 | learn_课程、当前内容、班级/课次、文件/审批/发放、私有对象/依赖及审计；讲义与学员版分开，教师与管理员权限不合并 |
| apps/learn / L2 | `/learn/courses/:subjectId`、课节、goals/tasks/evidence/retests、`/review/queue`和提交页 | 个人授权/前置、三种课节及媒体网关、成果/反馈、持久复测；reviewer按有效分配读具体提交 | learn_个人进度、草稿、尝试/版本、提交/反馈、复测/待办；无班级必填，关联tool固定版本不复制另一份权威输出 |
| apps/learn / L3 | `/learn/coach`、已有目标/任务和运营入口 | 按当前授权取得证据、分级辅助/初评、纠正与下一步；Learn Worker调用共享执行控制 | learn_教练状态/对话/评价；AI意见不冒充人工达标，摘要不替代原始作品 |
| apps/tool / L2 | `/`、`/prompt-optimizer`及runs/prompts详情；`/document-qa`及runs详情；`/manage/tools` | `/api/tools`、`POST /api/tools/$toolId/runs`、`/api/runs/$runId`及events/cancel；`/api/prompts`版本/导出/删除/恢复；Tool Worker持久领取 | tool_定义/权益、运行/步骤/事件、提示词资产/版本/测试，以及问答附件/对象；owner与toolId双校验，路径前缀不是授权 |
| tool↔learn / L2 | 用户确认关联及learn导师提交视图 | tool的`POST /internal/evidence/read`与learn的`POST /internal/tool-evidence/authorize`；限定用户、操作、资源与有效期委托 | 导师仅读有效提交固定artifactRef，不能读草稿/任意历史；来源撤销逐次核验；跨域不任意写表 |
| packages/ai-execution / L2起 | 无独立页面 | 权威派发、attempt、预算预留/结算、限额/租约及unknown控制，供Tool/Learn Worker复用 | xyz_ai_*及共同事务函数；实际成本与成功次数分开，不按工具重复发额度 |
| 共享storage/auth/contracts / L1起 | 无独立业务入口 | 传输、会话适配、DTO；API/Server Function服务端鉴权，前端loader不能导入密钥/数据库 | 包不拥有业务授权，learn/tool分别维护本域SQL及对象清理；取不到跨域引用事实时保留对象并拒绝受限交付 |

以上learn路径沿用技术方案第9章的拟定约定；具体Start文件名/DTO由后续开发按锁定版本验证。本任务不创建API或DDL。运行角色只获本域及明确共同函数权限；独立管理身份执行SQL，Web/Push不自动DDL；L1空新库初始化，后期只兼容前向变更、不新增迁移历史表、不清库回退。

## 4. 断言与证据入口

[67项需求](./requirements.md)、[冻结验收条款与阈值](./source-criteria.md)、[F/I/P原子断言](./assertions.md)、[本次复核回执](./review.md)。本任务只冻结输入/责任及验证断言，不执行L1-F01-02的授权/数据详细契约、旧包映射修订，也不执行03的人员/内容/估算登记。
