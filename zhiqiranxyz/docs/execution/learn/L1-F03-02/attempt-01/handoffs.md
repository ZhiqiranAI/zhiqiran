# L1-F03-02阶段移交

下列均为NOT_RUN，未到真实阶段不记当前BLOCKED或PASS；候选准备/审核/本地状态切换不能授予真实环境准入。

| assertionId / sourceTask | 来源 | targetStage / targetTask | status | missingPrerequisite / 义务 |
| --- | --- | --- | --- | --- |
| F0302-H01 / L1-F03-02 | AC-COURSE-01/04、RV03/04/06、FR02/11 | F / L1-F03-03 | NOT_RUN | 02完成；增删排序隐藏/恢复正式管理路径、共享引用/必需依赖图、两班及获准结课当前一致、全部旧派生件/包失效及禁止历史回退；本次排序nonce测试不是完整编排业务 |
| F0302-H02 / L1-F03-02 | R-CLASS-01/07、AC-CLASS-01 | F / L1-F04 | NOT_RUN | F03整包完成；班级/课次/成员/教师职责与发放/结课控制UI；SQL受控预置不算管理业务已交付 |
| F0302-H03 / L1-F03-02 | 技术6、R-COURSE-07/08、RV02/03/04 | F / L1-F05—F06 | NOT_RUN | 对应前置；真实私有文件/媒体/字幕/预览/导出网关、候选原件检查及转换器；固定TXT字节只是协议夹具，独立输出须独立批准，延续同nonce协议 |
| F0302-H04 / L1-F03-02 | R-COURSE-04/05、原FDE样章 | F / L1-F07 | NOT_RUN | 内容/授权登记及真实母稿；学员版转换、真实教材结构/图表/格式适配、教学验证；合成样课和editable verified字段不算教材验收 |
| F0302-H05 / L1-F03-02 | UPDATE/CFG、FDE-021、候选交付 | F / L1-F08 | NOT_RUN | 对应依赖；可信正式验收证据登记/冻结/交接、outbox通知与共享引用安全清理、独立www公开清单推广、多单元发布/Flow映射、工作负载/镜像与错误重试收口；不得以新表可写当真实Gate |
| F0302-H06 / L1-F03-02 | www旧工具边界 | F / L2-F09 | NOT_RUN | L1-G-F；旧Skill执行接口迁移/停用及Node externalize/chunk警告，不能顺带修改当前允许目录外共享运行代码 |
| F0302-I01 / L1-F03-02 | CLOUD/SQL/CFG | I / L1-I01 | NOT_RUN | L1-G-F、I集合/准入；真实SSO/RDS/OSS/SAE、独立管理身份/空库/角色、Node22干净安装、镜像冻结/远端CI/隔离部署，Web/Push不DDL |
| F0302-I02 / L1-F03-02 | RV03/05、AC-COURSE/CLASS、UPDATE-02 | I / L1-I02 | NOT_RUN | I01及本期完整业务；RDS多连接互斥/锁序、死锁/序列化正确重试，撤销/准备/发布交错和真实跨应用权限、文件/来源/nonce一致与失败恢复，无性能测试 |
| F0302-P01 / L1-F03-02 | AC-OPS/CLASS、发布与传播时限 | P / L1-P01 | NOT_RUN | G-I及冻结候选；全部容量/耗时/资源/长稳/备份恢复等性能，本地日志不构成成绩 |
| F0302-P02 / L1-F03-02 | AC-COURSE/CLASS、FDE AC01—18 | P / L1-P02 | NOT_RUN | P01、安全/教材/参与者准入；真实原件/授权/投屏/独立实操/试讲/试点确认，生成正式同候选验收证据；本地合成formal行不替代 |
| F0302-R01 / L1-F03-02 | 正式发布/准入 | RELEASE / L1-RELEASE | NOT_RUN | G-P、正式目标/生产配置/真实证据与发布授权；推广同一候选及实际功能冒烟/值守；本轮未推送、部署、对外发布或发送消息 |
