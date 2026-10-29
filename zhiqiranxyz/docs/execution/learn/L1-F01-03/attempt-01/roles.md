# 岗位、任务责任与认领登记

本轮登记职责席位，不虚构已有人手或自然人签收。现未获提供实名与可投入工时，所有岗位实名状态UNASSIGNED，人员可用性/排班NOT_CONFIRMED；这是显式待办，不是已投入团队。PM岗位负责组织认领。Codex承担本轮规范整理与自检，不代替独立教师、人工质量判定或生产值守。

| roleId | 岗位 / 责任 | 复核或协作席位 | 实名/容量 | 认领最晚节点及缺项影响 |
| --- | --- | --- | --- | --- |
| ROLE-PM | 产品范围、优先级、验收口径、预算协调 | QA、技术/教学负责人 | UNASSIGNED / NOT_CONFIRMED | 下一开发任务启动时在回执登记执行与复核身份；未落实不得声称人工评审/资源承诺 |
| ROLE-BE | 事务、授权、领域API、后台持久作业 | QA、FE、OPS | UNASSIGNED / NOT_CONFIRMED | L1-F02实际执行记录；无执行责任则登记阻塞，不伪造开发完成 |
| ROLE-FE | Start页面、交互、可访问性、受控前端流程 | QA、PM、BE | UNASSIGNED / NOT_CONFIRMED | L1-F02实际执行记录；课堂/移动用户检查留适用阶段 |
| ROLE-CE | 内容工程、导入、分类、转换/依赖与发布清单 | TE、QA、BE | UNASSIGNED / NOT_CONFIRMED | L1-F03/F07前认领；未转换/未审内容不发布 |
| ROLE-TE | 教学主编、材料与评价标准、独立复做/试讲组织 | PM、独立教师、QA | UNASSIGNED / NOT_CONFIRMED | F07内容复核、I02真实质量判定/P02试用前分别落实；作者自检不作独立复做 |
| ROLE-AI | core/模型/模板、质量集、消息组装与成本核验 | BE、TE、QA | UNASSIGNED / NOT_CONFIRMED | L2-F10前；真实模型I02前确认判定人员/预算，未到位不执行计费评测 |
| ROLE-QA | 断言、阶段证据复核、缺陷与影响回归 | 对应实现岗位、产品/教学负责人 | UNASSIGNED / NOT_CONFIRMED | 每个任务实际回执登记；不能虚构独立审查签名，Gate必须有适用证据 |
| ROLE-OPS | 云身份、发布、预算监测、备份恢复与故障交接 | BE、QA、PM | UNASSIGNED / NOT_CONFIRMED | I01前资源责任，P02/RELEASE前落实值守/备岗；缺位阻断对应准入而非把云前置搬回F |

岗位可以由同一自然人承担多个职责，但权限不合并；需独立参与者的教学复做和用户试点不能由作者自检替代。生产主备值守与升级联系人待OPS/PM配置，RELEASE前有姓名/联系渠道/响应安排的实际交接，不在仓库写私人联系方式或密钥。

## 逐包责任席位

| taskId | 范围 | owner/reviewer岗位（沿用任务卡） | 人员状态 |
| --- | --- | --- | --- |
| L1-F01 | 范围、契约与分阶段断言基线 | PM+BE+QA+TE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-F02 | 可离线运行的学习应用与共同服务边界 | BE+FE+OPS / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-F03 | 课程编排、公开发现与当前内容发布 | CE+BE+FE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-F04 | 班级、课次与课堂材料发放 | BE+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-F05 | 资料审批、安全预览与受控下载 | BE+CE+FE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-F06 | 教师授课、学员实训与离线备用 | FE+CE+TE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-F07 | 三样章与线下教学发布物 | TE+CE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-F08 | 线下运营、恢复功能与交付候选 | BE+FE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-I01 | 真实认证、阿里云环境与候选部署 | BE+OPS+QA / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-I02 | 线下真实业务、安全与故障联调 | BE+FE+QA+TE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-P01 | 全部适用性能、时效与恢复目标验收 | QA+OPS+BE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-P02 | 真实课堂试用、安全封板与交接 | PM+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L1-RELEASE | 线下教学范围正式发布 | OPS+BE+PM+QA / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F09 | 工具应用、公共运行与共享额度基础 | BE+FE+OPS / QA及对应产品或技术负责人；具体人员待登记 | UNASSIGNED |
| L2-F10 | 提示词引擎适配、固定构建与上游升级 | BE+AI / QA及对应产品或技术负责人；具体人员待登记 | UNASSIGNED |
| L2-F11 | 原创提示词工作坊、A/B对比与私有资产 | FE+BE+AI+PM / QA及对应产品或技术负责人；具体人员待登记 | UNASSIGNED |
| L2-F01 | 个人权益、三种课节与自学准入 | BE+FE+CE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F02 | 个人目标、基线与跨设备续学 | BE+FE+PM / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F03 | 任务成果、个人导师队列与判定 | BE+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F04 | 第二个工具：资料问答实验台 | BE+AI+FE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F05 | 成果历史、导出与数据生命周期 | BE+FE+QA / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F06 | 个人复测、迁移与持久待办 | BE+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F07 | 线上小课与工具案例发布物 | TE+CE+AI / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-F08 | 自学与工具运营及完整功能收口 | BE+FE+QA+PM / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-I01 | 当期真实环境增量与兼容候选部署 | BE+OPS+QA / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-I02 | 自学工具真实闭环与模型质量联调 | BE+FE+QA+TE+AI / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-P01 | 全部适用性能、时效与恢复目标验收 | QA+OPS+BE+AI / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-P02 | 真实无班学习试点与发布封板 | PM+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L2-RELEASE | 自学与工具范围正式发布 | OPS+BE+PM+QA / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-F01 | 教练目标诊断与持久学习上下文 | AI+BE+FE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-F02 | 分级提示、证据初评与下一步建议 | AI+TE+BE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-F03 | 导师纠正、确认计划与受控工具协作 | BE+AI+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-F04 | 教练质量运营与全平台功能收口 | PM+AI+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-I01 | 当期真实环境增量与兼容候选部署 | BE+OPS+QA / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-I02 | 教练真实质量与全平台业务联调 | BE+FE+QA+TE+AI / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-P01 | 全部适用性能、时效与恢复目标验收 | QA+OPS+BE+AI / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-P02 | 完整平台真实试点与首版验收封板 | PM+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |
| L3-RELEASE | 平台首版正式发布 | OPS+BE+PM+QA / QA及对应产品、技术或教学负责人；具体人员待登记 | UNASSIGNED |

L1-F01仅为规范包；本轮允许登记“实名未分配+责任岗位+到期节点+影响”，不能把该登记当已完成招聘、人工签收或生产准备。本轮整包复核是Codex文档自检，后续任何需要独立人员的条款仍保留NOT_RUN。
