# F/I/P原子断言与移交登记

输入提交：`ea805639bb66783df6a3ca8f6c6b7cfe229a9841`。本表只定义未来执行标准，全部NOT_RUN；未到阶段不写BLOCKED。每条ID由来源、责任任务、序号构成，releaseScope以L1/L2/L3切片对应baseline。跨多个F实现包的断言由该期收口包F08（L3为F04）负责汇总正式实现证据，具体生产包仍按计划第8节；单一实现包直接负责。I由该期I02汇总（仅环境链路可在I01取证），P按检查点分至P01性能或P02封板/试用。此处是验收证据汇总责任，不改变实现卡依赖。共用AC按阶段/期别拆开，L1通过不能使L2/L3切片通过。

跨期组合按baseline的已开放范围取适用字段；尚未开放字段保留在对应后期断言中，不从累计验收删除。例如AC-CLASS-05的断网包在L1，而个人提交单一台账另列L2-F05/L2-I02的99号断言，L1不得声明后者通过。

F用正式代码配受控传输/本地持久层；I用已准入真实候选验证功能和模型语义质量；P用冻结候选执行性能/时限或真实用户/教学封板。同一谓词在I要求真实链路证据，在P要求真实参与者/最终配置；不机械重复所有F步骤。模型性能、资源占用和耗时成绩只在P。

判定须同时满足[冻结来源条款](./source-criteria.md)的完整输入、分支和数值；断言表按可分别出具结果的检查点组织，列举型边界在执行回执中逐个参数化，不以一个总PASS隐藏失败分支。后续细化ID只可追加子项，不删除原要求。

每条执行回执另填owner/reviewer、候选SHA/dirty/锁文件/内容与fixture摘要、输入、预期、实测、命令/退出码、原始证据、缺陷与时间。当前owner是任务卡岗位而非虚构实名；人员登记属于L1-F01-03。镜像/环境/模型证据此轮NOT_RUN。

I/P每条即一条显式移交：sourceTask=L1-F01-01；targetStage/targetTask见列；status=NOT_RUN；missingPrerequisite=相应F包与Gate及真实候选/数据/账号（I），或G-I/冻结性能或试点环境（P）。业务F断言也由本任务移交其targetTask，本轮不执行。RELEASE单独按实施计划三期RELEASE任务取得正式目标回执，不以P代替。

| assertionId | 来源 | stage | releaseScope | targetTask | 独立检查点（通过条件） | status |
| --- | --- | --- | --- | --- | --- | --- |
| AC-COURSE-01.L1-F03.01 | AC-COURSE-01 | F | L1 | L1-F03 | 第二课程可配置增排隐复 | NOT_RUN |
| AC-COURSE-01.L1-F03.02 | AC-COURSE-01 | F | L1 | L1-F03 | 依赖缺失阻断发布 | NOT_RUN |
| AC-COURSE-01.L1-I02.01 | AC-COURSE-01 | I | L1 | L1-I02 | 真实第二课程稳定链接可达 | NOT_RUN |
| AC-COURSE-01.L1-P02.01 | AC-COURSE-01 | P | L1 | L1-P02 | 测试课程不作为正式教材开放 | NOT_RUN |
| AC-COURSE-01.L3-P02.01 | AC-COURSE-01 | P | L3 | L3-P02 | 测试课程不作为正式教材开放 | NOT_RUN |
| AC-COURSE-02.L2-F08.01 | AC-COURSE-02 | F | L2 | L2-F08 | 三类课节及关联任务可达 | NOT_RUN |
| AC-COURSE-02.L2-F08.02 | AC-COURSE-02 | F | L2 | L2-F08 | 字幕定位和混合步骤映射正确 | NOT_RUN |
| AC-COURSE-02.L2-I02.01 | AC-COURSE-02 | I | L2 | L2-I02 | 实际媒体正文及混合导航可用 | NOT_RUN |
| AC-COURSE-02.L2-P02.01 | AC-COURSE-02 | P | L2 | L2-P02 | 目标设备真实学习可完成 | NOT_RUN |
| AC-COURSE-03.L2-F07.01 | AC-COURSE-03 | F | L2 | L2-F07 | 课件发布状态不混同 | NOT_RUN |
| AC-COURSE-03.L2-F07.02 | AC-COURSE-03 | F | L2 | L2-F07 | 小课必需单元与任务素材清单校验 | NOT_RUN |
| AC-COURSE-03.L2-I02.01 | AC-COURSE-03 | I | L2 | L2-I02 | 仅指定trial账号可读候选内容 | NOT_RUN |
| AC-COURSE-03.L2-P02.01 | AC-COURSE-03 | P | L2 | L2-P02 | 六单元及基线/两平行复测/迁移内容逐项核对 | NOT_RUN |
| AC-COURSE-03.L3-P02.01 | AC-COURSE-03 | P | L3 | L3-P02 | 六单元及基线/两平行复测/迁移内容逐项核对 | NOT_RUN |
| AC-COURSE-04.L1-F03.01 | AC-COURSE-04 | F | L1 | L1-F03 | 草稿及失败发布保留当前内容 | NOT_RUN |
| AC-COURSE-04.L1-F03.02 | AC-COURSE-04 | F | L1 | L1-F03 | 历史尝试条件不被更新覆盖 | NOT_RUN |
| AC-COURSE-04.L2-F03.01 | AC-COURSE-04 | F | L2 | L2-F03 | 草稿及失败发布保留当前内容 | NOT_RUN |
| AC-COURSE-04.L2-F03.02 | AC-COURSE-04 | F | L2 | L2-F03 | 历史尝试条件不被更新覆盖 | NOT_RUN |
| AC-COURSE-04.L1-I02.01 | AC-COURSE-04 | I | L1 | L1-I02 | 真实发布后各获准用户读取一致当前正文/文件 | NOT_RUN |
| AC-COURSE-04.L2-I02.01 | AC-COURSE-04 | I | L2 | L2-I02 | 真实发布后各获准用户读取一致当前正文/文件 | NOT_RUN |
| AC-COURSE-04.L2-P02.01 | AC-COURSE-04 | P | L2 | L2-P02 | 最终内容清单与发布配置一致 | NOT_RUN |
| AC-COURSE-04.L3-P02.01 | AC-COURSE-04 | P | L3 | L3-P02 | 最终内容清单与发布配置一致 | NOT_RUN |
| AC-COURSE-05.L1-F08.01 | AC-COURSE-05 | F | L1 | L1-F08 | 学员/公开DTO不含教师正文 | NOT_RUN |
| AC-COURSE-05.L1-F08.02 | AC-COURSE-05 | F | L1 | L1-F08 | 媒体/字幕/预览/原件各端口拒绝越权 | NOT_RUN |
| AC-COURSE-05.L2-F01.01 | AC-COURSE-05 | F | L2 | L2-F01 | 学员/公开DTO不含教师正文 | NOT_RUN |
| AC-COURSE-05.L2-F01.02 | AC-COURSE-05 | F | L2 | L2-F01 | 媒体/字幕/预览/原件各端口拒绝越权 | NOT_RUN |
| AC-COURSE-05.L1-I02.01 | AC-COURSE-05 | I | L1 | L1-I02 | 真实直链及切角色后均不可取得讲义 | NOT_RUN |
| AC-COURSE-05.L2-I02.01 | AC-COURSE-05 | I | L2 | L2-I02 | 真实直链及切角色后均不可取得讲义 | NOT_RUN |
| AC-COURSE-05.L1-P02.01 | AC-COURSE-05 | P | L1 | L1-P02 | 安全封板无讲义泄漏 | NOT_RUN |
| AC-COURSE-05.L2-P02.01 | AC-COURSE-05 | P | L2 | L2-P02 | 安全封板无讲义泄漏 | NOT_RUN |
| AC-COURSE-05.L3-P02.01 | AC-COURSE-05 | P | L3 | L3-P02 | 安全封板无讲义泄漏 | NOT_RUN |
| AC-SELF-01.L2-F08.01 | AC-SELF-01 | F | L2 | L2-F08 | 受控时钟相隔7天的无班账号均可开始 | NOT_RUN |
| AC-SELF-01.L2-F08.02 | AC-SELF-01 | F | L2 | L2-F08 | 修改班级日期不影响个人 | NOT_RUN |
| AC-SELF-01.L2-I02.01 | AC-SELF-01 | I | L2 | L2-I02 | 真实无班授权及页面/API/作业无需class_id | NOT_RUN |
| AC-SELF-01.L2-P02.01 | AC-SELF-01 | P | L2 | L2-P02 | 至少两名真实不同日期开始者分别完成入口流程 | NOT_RUN |
| AC-SELF-01.L3-P02.01 | AC-SELF-01 | P | L3 | L3-P02 | 至少两名真实不同日期开始者分别完成入口流程 | NOT_RUN |
| AC-SELF-02.L2-F08.01 | AC-SELF-02 | F | L2 | L2-F08 | A通过即个人解锁B仍锁定 | NOT_RUN |
| AC-SELF-02.L2-F08.02 | AC-SELF-02 | F | L2 | L2-F08 | 三类判定拒绝勾选/AI初评/伪造请求代替达标 | NOT_RUN |
| AC-SELF-02.L2-I02.01 | AC-SELF-02 | I | L2 | L2-I02 | 真实提交及人工确认结果驱动各自解锁 | NOT_RUN |
| AC-SELF-02.L2-P02.01 | AC-SELF-02 | P | L2 | L2-P02 | 试点不等待统一日期/全班完成 | NOT_RUN |
| AC-SELF-03.L2-F08.01 | AC-SELF-03 | F | L2 | L2-F08 | 循环/不存在/唯一输入隐藏/自锁均拒绝发布 | NOT_RUN |
| AC-SELF-03.L2-F08.02 | AC-SELF-03 | F | L2 | L2-F08 | 标准变更保留原结论 | NOT_RUN |
| AC-SELF-03.L2-F08.03 | AC-SELF-03 | F | L2 | L2-F08 | 实质更新旧尝试暂停评价且迟到反馈不覆盖 | NOT_RUN |
| AC-SELF-03.L2-I02.01 | AC-SELF-03 | I | L2 | L2-I02 | 真实新用户前置路径可达 | NOT_RUN |
| AC-SELF-03.L2-I02.02 | AC-SELF-03 | I | L2 | L2-I02 | 迁移保留本人草稿 | NOT_RUN |
| AC-SELF-03.L2-P02.01 | AC-SELF-03 | P | L2 | L2-P02 | 最终内容前置图和变更告知复核 | NOT_RUN |
| AC-SELF-04.L2-F08.01 | AC-SELF-04 | F | L2 | L2-F08 | 旧设备不覆盖新稿 | NOT_RUN |
| AC-SELF-04.L2-F08.02 | AC-SELF-04 | F | L2 | L2-F08 | 保存失败不报成功 | NOT_RUN |
| AC-SELF-04.L2-F08.03 | AC-SELF-04 | F | L2 | L2-F08 | 接触/达标/待复测分开 | NOT_RUN |
| AC-SELF-04.L2-I02.01 | AC-SELF-04 | I | L2 | L2-I02 | 真实跨设备恢复位置草稿反馈复测且双用户隔离 | NOT_RUN |
| AC-SELF-04.L2-P01.01 | AC-SELF-04 | P | L2 | L2-P01 | 跨设备已提交状态5秒内可见 | NOT_RUN |
| AC-SELF-05.L2-F08.01 | AC-SELF-05 | F | L2 | L2-F08 | 自学与线下上下文隔离 | NOT_RUN |
| AC-SELF-05.L2-F08.02 | AC-SELF-05 | F | L2 | L2-F08 | 引用成果不复制通过 | NOT_RUN |
| AC-SELF-05.L2-I02.01 | AC-SELF-05 | I | L2 | L2-I02 | 双授权账号切换不越权 | NOT_RUN |
| AC-SELF-05.L3-I02.01 | AC-SELF-05 | I | L3 | L3-I02 | 双授权账号切换不越权 | NOT_RUN |
| AC-SELF-05.L2-P02.01 | AC-SELF-05 | P | L2 | L2-P02 | 试点两种入口保持各自权限 | NOT_RUN |
| AC-SELF-05.L3-P02.01 | AC-SELF-05 | P | L3 | L3-P02 | 试点两种入口保持各自权限 | NOT_RUN |
| AC-SELF-06.L2-F08.01 | AC-SELF-06 | F | L2 | L2-F08 | 暂停恢复不累计欠课 | NOT_RUN |
| AC-SELF-06.L2-F08.02 | AC-SELF-06 | F | L2 | L2-F08 | 队列超时转交不自动通过 | NOT_RUN |
| AC-SELF-06.L2-I02.01 | AC-SELF-06 | I | L2 | L2-I02 | 真实个人提交进入导师队列 | NOT_RUN |
| AC-SELF-06.L2-P02.01 | AC-SELF-06 | P | L2 | L2-P02 | 导师两工作日安排与超时接管可执行 | NOT_RUN |
| AC-SELF-06.L3-P02.01 | AC-SELF-06 | P | L3 | L3-P02 | 导师两工作日安排与超时接管可执行 | NOT_RUN |
| AC-SELF-07.L2-F08.01 | AC-SELF-07 | F | L2 | L2-F08 | 注册不自带受限权益 | NOT_RUN |
| AC-SELF-07.L2-F08.02 | AC-SELF-07 | F | L2 | L2-F08 | 到期拒绝且恢复原状态 | NOT_RUN |
| AC-SELF-07.L2-I02.01 | AC-SELF-07 | I | L2 | L2-I02 | 真实直接授予撤销无班权限 | NOT_RUN |
| AC-SELF-07.L2-P02.01 | AC-SELF-07 | P | L2 | L2-P02 | 最终有效期及恢复政策告知正确 | NOT_RUN |
| AC-SELF-07.L3-P02.01 | AC-SELF-07 | P | L3 | L3-P02 | 最终有效期及恢复政策告知正确 | NOT_RUN |
| AC-CLASS-01.L1-F08.01 | AC-CLASS-01 | F | L1 | L1-F08 | 两班成员/教师/课次独立 | NOT_RUN |
| AC-CLASS-01.L1-F08.02 | AC-CLASS-01 | F | L1 | L1-F08 | 归档不延权 | NOT_RUN |
| AC-CLASS-01.L1-I02.01 | AC-CLASS-01 | I | L1 | L1-I02 | 结课及在读班均读当前获准内容 | NOT_RUN |
| AC-CLASS-01.L1-P02.01 | AC-CLASS-01 | P | L1 | L1-P02 | 两班教学配置与结课访问核对 | NOT_RUN |
| AC-CLASS-02.L1-F08.01 | AC-CLASS-02 | F | L1 | L1-F08 | 双窗口及键盘导航可用 | NOT_RUN |
| AC-CLASS-02.L1-F08.02 | AC-CLASS-02 | F | L1 | L1-F08 | 学员及双角色学员无讲义备注答案 | NOT_RUN |
| AC-CLASS-02.L1-I02.01 | AC-CLASS-02 | I | L1 | L1-I02 | 真实投屏及切外部工具后回到原页 | NOT_RUN |
| AC-CLASS-02.L1-P02.01 | AC-CLASS-02 | P | L1 | L1-P02 | 独立教师完成授课流程 | NOT_RUN |
| AC-CLASS-03.L1-F05.01 | AC-CLASS-03 | F | L1 | L1-F05 | 批准/撤销/替换重审正确 | NOT_RUN |
| AC-CLASS-03.L1-F05.02 | AC-CLASS-03 | F | L1 | L1-F05 | 旧URL/Range/ZIP逐项重新鉴权 | NOT_RUN |
| AC-CLASS-03.L1-I02.01 | AC-CLASS-03 | I | L1 | L1-I02 | 真实对象及预览不得绕过当前授权 | NOT_RUN |
| AC-CLASS-03.L1-P02.01 | AC-CLASS-03 | P | L1 | L1-P02 | 学员讲义不可批准的安全封板 | NOT_RUN |
| AC-CLASS-03.L2-P02.01 | AC-CLASS-03 | P | L2 | L2-P02 | 学员讲义不可批准的安全封板 | NOT_RUN |
| AC-CLASS-03.L3-P02.01 | AC-CLASS-03 | P | L3 | L3-P02 | 学员讲义不可批准的安全封板 | NOT_RUN |
| AC-CLASS-04.L1-F08.01 | AC-CLASS-04 | F | L1 | L1-F08 | D02/D06/D16发放幂等 | NOT_RUN |
| AC-CLASS-04.L1-F08.02 | AC-CLASS-04 | F | L1 | L1-F08 | 新课次不继承旧发放 | NOT_RUN |
| AC-CLASS-04.L1-I02.01 | AC-CLASS-04 | I | L1 | L1-I02 | 原格式输入与分支发放实际贯通 | NOT_RUN |
| AC-CLASS-04.L1-P02.01 | AC-CLASS-04 | P | L1 | L1-P02 | 原三样章独立实操不以示例冒充成果 | NOT_RUN |
| AC-CLASS-05.L1-F08.01 | AC-CLASS-05 | F | L1 | L1-F08 | 包只含角色当前获准内容 | NOT_RUN |
| AC-CLASS-05.L1-F08.02 | AC-CLASS-05 | F | L1 | L1-F08 | 补记不新增授权 | NOT_RUN |
| AC-CLASS-05.L2-F08.01 | AC-CLASS-05 | F | L2 | L2-F08 | 包只含角色当前获准内容 | NOT_RUN |
| AC-CLASS-05.L2-F08.02 | AC-CLASS-05 | F | L2 | L2-F08 | 补记不新增授权 | NOT_RUN |
| AC-CLASS-05.L1-I02.01 | AC-CLASS-05 | I | L1 | L1-I02 | 真实下载包权限及清单与当前状态一致 | NOT_RUN |
| AC-CLASS-05.L2-I02.01 | AC-CLASS-05 | I | L2 | L2-I02 | 真实下载包权限及清单与当前状态一致 | NOT_RUN |
| AC-CLASS-05.L1-P02.01 | AC-CLASS-05 | P | L1 | L1-P02 | 实际断网打开师生包 | NOT_RUN |
| AC-CLASS-05.L2-P02.01 | AC-CLASS-05 | P | L2 | L2-P02 | 实际断网打开师生包 | NOT_RUN |
| AC-CLASS-06.L1-F08.01 | AC-CLASS-06 | F | L1 | L1-F08 | 线下18项与RV覆盖矩阵完整 | NOT_RUN |
| AC-CLASS-06.L2-F08.01 | AC-CLASS-06 | F | L2 | L2-F08 | 线下18项与RV覆盖矩阵完整 | NOT_RUN |
| AC-CLASS-06.L1-I02.01 | AC-CLASS-06 | I | L1 | L1-I02 | 原线下范围逐项取得真实正确性证据 | NOT_RUN |
| AC-CLASS-06.L2-I02.01 | AC-CLASS-06 | I | L2 | L2-I02 | 原线下范围逐项取得真实正确性证据 | NOT_RUN |
| AC-CLASS-06.L1-P02.01 | AC-CLASS-06 | P | L1 | L1-P02 | 18项及师生试用全部适用结果可追踪 | NOT_RUN |
| AC-CLASS-06.L2-P02.01 | AC-CLASS-06 | P | L2 | L2-P02 | 18项及师生试用全部适用结果可追踪 | NOT_RUN |
| AC-CLASS-06.L3-P02.01 | AC-CLASS-06 | P | L3 | L3-P02 | 18项及师生试用全部适用结果可追踪 | NOT_RUN |
| AC-TOOL-01.L2-F08.01 | AC-TOOL-01 | F | L2 | L2-F08 | 工具独立权益无须课程班级 | NOT_RUN |
| AC-TOOL-01.L2-F08.02 | AC-TOOL-01 | F | L2 | L2-F08 | 课程关联重新鉴权 | NOT_RUN |
| AC-TOOL-01.L2-F08.03 | AC-TOOL-01 | F | L2 | L2-F08 | 示例不标真实可用 | NOT_RUN |
| AC-TOOL-01.L2-I02.01 | AC-TOOL-01 | I | L2 | L2-I02 | 真实工具结果可保存个人成果 | NOT_RUN |
| AC-TOOL-01.L2-P02.01 | AC-TOOL-01 | P | L2 | L2-P02 | 独立用户完成工具及关联教程 | NOT_RUN |
| AC-TOOL-02.L2-F08.01 | AC-TOOL-02 | F | L2 | L2-F08 | 篡改owner/run/文件引用拒绝 | NOT_RUN |
| AC-TOOL-02.L2-F08.02 | AC-TOOL-02 | F | L2 | L2-F08 | 额度耗尽和未发布工具拒绝 | NOT_RUN |
| AC-TOOL-02.L2-I02.01 | AC-TOOL-02 | I | L2 | L2-I02 | 真实身份与数据端口逐项拒绝越权 | NOT_RUN |
| AC-TOOL-02.L2-P02.01 | AC-TOOL-02 | P | L2 | L2-P02 | 默认权益及未发布配置安全封板 | NOT_RUN |
| AC-TOOL-02.L3-P02.01 | AC-TOOL-02 | P | L3 | L3-P02 | 默认权益及未发布配置安全封板 | NOT_RUN |
| AC-TOOL-03.L2-F08.01 | AC-TOOL-03 | F | L2 | L2-F08 | 固定20题分布及质量核验管线 | NOT_RUN |
| AC-TOOL-03.L2-F08.02 | AC-TOOL-03 | F | L2 | L2-F08 | 受控引用/不足/冲突协议正确 | NOT_RUN |
| AC-TOOL-03.L2-I02.01 | AC-TOOL-03 | I | L2 | L2-I02 | 可回答30次至少27次合格 | NOT_RUN |
| AC-TOOL-03.L2-I02.02 | AC-TOOL-03 | I | L2 | L2-I02 | 缺失/冲突/越权30次全部正确 | NOT_RUN |
| AC-TOOL-03.L2-I02.03 | AC-TOOL-03 | I | L2 | L2-I02 | 60次原始结果及判定全部留存 | NOT_RUN |
| AC-TOOL-03.L2-P02.01 | AC-TOOL-03 | P | L2 | L2-P02 | 模型/材料锁定与I成绩一致 | NOT_RUN |
| AC-TOOL-04.L2-F04.01 | AC-TOOL-04 | F | L2 | L2-F04 | 3份/5MiB单份/12MiB合计/上下文超限拒绝 | NOT_RUN |
| AC-TOOL-04.L2-F04.02 | AC-TOOL-04 | F | L2 | L2-F04 | 无效编码/类型拒绝且无截断执行 | NOT_RUN |
| AC-TOOL-04.L2-I02.01 | AC-TOOL-04 | I | L2 | L2-I02 | 真实输入边界同样拒绝 | NOT_RUN |
| AC-TOOL-04.L2-P02.01 | AC-TOOL-04 | P | L2 | L2-P02 | 发布输入限制与提示核对 | NOT_RUN |
| AC-TOOL-05.L2-F08.01 | AC-TOOL-05 | F | L2 | L2-F08 | 幂等不重复成功结算 | NOT_RUN |
| AC-TOOL-05.L2-F08.02 | AC-TOOL-05 | F | L2 | L2-F08 | 排队/执行/取消/迟到/uncertain状态正确 | NOT_RUN |
| AC-TOOL-05.L2-F08.03 | AC-TOOL-05 | F | L2 | L2-F08 | 实际attempt与费用独立记账 | NOT_RUN |
| AC-TOOL-05.L2-F08.04 | AC-TOOL-05 | F | L2 | L2-F08 | 供应商未结束仍占席位 | NOT_RUN |
| AC-TOOL-05.L2-I02.01 | AC-TOOL-05 | I | L2 | L2-I02 | 真实断网/重启/未知/取消后账本保持一致 | NOT_RUN |
| AC-TOOL-05.L2-P01.01 | AC-TOOL-05 | P | L2 | L2-P01 | 失败取消风暴仍受频率并发预算限制 | NOT_RUN |
| AC-TOOL-05.L2-P01.02 | AC-TOOL-05 | P | L2 | L2-P01 | 排队/执行120秒截止实测 | NOT_RUN |
| AC-TOOL-05.L3-P01.01 | AC-TOOL-05 | P | L3 | L3-P01 | 失败取消风暴仍受频率并发预算限制 | NOT_RUN |
| AC-TOOL-05.L3-P01.02 | AC-TOOL-05 | P | L3 | L3-P01 | 排队/执行120秒截止实测 | NOT_RUN |
| AC-TOOL-06.L2-F08.01 | AC-TOOL-06 | F | L2 | L2-F08 | 原输出与人工修订分开 | NOT_RUN |
| AC-TOOL-06.L2-F08.02 | AC-TOOL-06 | F | L2 | L2-F08 | 仅确认后可提交 | NOT_RUN |
| AC-TOOL-06.L2-F08.03 | AC-TOOL-06 | F | L2 | L2-F08 | 删除不再供模型或导出 | NOT_RUN |
| AC-TOOL-06.L2-I02.01 | AC-TOOL-06 | I | L2 | L2-I02 | 跨会话原run与结果可读 | NOT_RUN |
| AC-TOOL-06.L2-P02.01 | AC-TOOL-06 | P | L2 | L2-P02 | 试点保存重开并确认来源 | NOT_RUN |
| AC-TOOL-06.L3-P02.01 | AC-TOOL-06 | P | L3 | L3-P02 | 试点保存重开并确认来源 | NOT_RUN |
| AC-TOOL-07.L2-F08.01 | AC-TOOL-07 | F | L2 | L2-F08 | 工具嵌套路由及SSO回跳正确 | NOT_RUN |
| AC-TOOL-07.L2-F08.02 | AC-TOOL-07 | F | L2 | L2-F08 | 跨toolId/owner拒绝 | NOT_RUN |
| AC-TOOL-07.L2-F08.03 | AC-TOOL-07 | F | L2 | L2-F08 | www旧执行停用 | NOT_RUN |
| AC-TOOL-07.L2-I02.01 | AC-TOOL-07 | I | L2 | L2-I02 | 真实tool Origin及SSO/注销与旧入口停用成立 | NOT_RUN |
| AC-TOOL-07.L2-P02.01 | AC-TOOL-07 | P | L2 | L2-P02 | 两工具按优先顺序启用准备完整 | NOT_RUN |
| AC-TOOL-08.L2-F08.01 | AC-TOOL-08 | F | L2 | L2-F08 | 四步原创交互及390px/键盘可用 | NOT_RUN |
| AC-TOOL-08.L2-F08.02 | AC-TOOL-08 | F | L2 | L2-F08 | 20k/4k/8k及20变量/总20k/上下文输出预留临界值校验 | NOT_RUN |
| AC-TOOL-08.L2-F08.03 | AC-TOOL-08 | F | L2 | L2-F08 | 空/截断/变量丢失不成功 | NOT_RUN |
| AC-TOOL-08.L2-F08.04 | AC-TOOL-08 | F | L2 | L2-F08 | 格式修复与安全恢复共用一次追加且SDK无暗重试 | NOT_RUN |
| AC-TOOL-08.L2-I02.01 | AC-TOOL-08 | I | L2 | L2-I02 | 20例各3次至少54/60可用 | NOT_RUN |
| AC-TOOL-08.L2-I02.02 | AC-TOOL-08 | I | L2 | L2-I02 | 全部60份保留变量/硬约束且不编造事实 | NOT_RUN |
| AC-TOOL-08.L2-I02.03 | AC-TOOL-08 | I | L2 | L2-I02 | 整改重跑受影响类型全量 | NOT_RUN |
| AC-TOOL-08.L2-P02.01 | AC-TOOL-08 | P | L2 | L2-P02 | 最终候选模型模板引擎与质量成绩一致 | NOT_RUN |
| AC-TOOL-09.L2-F08.01 | AC-TOOL-09 | F | L2 | L2-F08 | A/B同案例同模型参数且只改被测正文 | NOT_RUN |
| AC-TOOL-09.L2-F08.02 | AC-TOOL-09 | F | L2 | L2-F08 | system空案例拒绝且user显式空值一致 | NOT_RUN |
| AC-TOOL-09.L2-F08.03 | AC-TOOL-09 | F | L2 | L2-F08 | 父成功一次且总派发≤3 | NOT_RUN |
| AC-TOOL-09.L2-F08.04 | AC-TOOL-09 | F | L2 | L2-F08 | 单边保留partial且不重跑成功A | NOT_RUN |
| AC-TOOL-09.L2-I02.01 | AC-TOOL-09 | I | L2 | L2-I02 | system/user各2个真实A/B共8次正常派发 | NOT_RUN |
| AC-TOOL-09.L2-I02.02 | AC-TOOL-09 | I | L2 | L2-I02 | 实际消息/成本及失败unknown账本可核对 | NOT_RUN |
| AC-TOOL-09.L2-P01.01 | AC-TOOL-09 | P | L2 | L2-P01 | 父执行120秒期限实测 | NOT_RUN |
| AC-TOOL-09.L2-P02.02 | AC-TOOL-09 | P | L2 | L2-P02 | 真实用户可选择无改善或退步 | NOT_RUN |
| AC-TOOL-10.L2-F08.01 | AC-TOOL-10 | F | L2 | L2-F08 | 私有不可变版本及变量可复用 | NOT_RUN |
| AC-TOOL-10.L2-F08.02 | AC-TOOL-10 | F | L2 | L2-F08 | 旧revision冲突留草稿 | NOT_RUN |
| AC-TOOL-10.L2-F08.03 | AC-TOOL-10 | F | L2 | L2-F08 | 导出删除恢复遵循当前权限 | NOT_RUN |
| AC-TOOL-10.L2-F08.04 | AC-TOOL-10 | F | L2 | L2-F08 | 导师仅有效提交固定版本只读 | NOT_RUN |
| AC-TOOL-10.L2-I02.01 | AC-TOOL-10 | I | L2 | L2-I02 | 真实跨设备资产/删除/撤权/导师分配撤销反例拒绝 | NOT_RUN |
| AC-TOOL-10.L2-P02.01 | AC-TOOL-10 | P | L2 | L2-P02 | 30天恢复政策与恢复后权限封板 | NOT_RUN |
| AC-TOOL-11.L2-F08.01 | AC-TOOL-11 | F | L2 | L2-F08 | 授权依据按用户确认登记 | NOT_RUN |
| AC-TOOL-11.L2-F08.02 | AC-TOOL-11 | F | L2 | L2-F08 | core及模型凭据不进客户端 | NOT_RUN |
| AC-TOOL-11.L2-I02.01 | AC-TOOL-11 | I | L2 | L2-I02 | 阻断项目方站点/MCP/Garden仍可运行 | NOT_RUN |
| AC-TOOL-11.L2-I02.02 | AC-TOOL-11 | I | L2 | L2-I02 | 实际出站仅到批准服务 | NOT_RUN |
| AC-TOOL-11.L2-P02.01 | AC-TOOL-11 | P | L2 | L2-P02 | 最终来源授权与出站配置留档 | NOT_RUN |
| AC-TOOL-12.L2-F08.01 | AC-TOOL-12 | F | L2 | L2-F08 | 两候选固定版本兼容 | NOT_RUN |
| AC-TOOL-12.L2-F08.02 | AC-TOOL-12 | F | L2 | L2-F08 | 旧queued及A完成B未派发不漂移 | NOT_RUN |
| AC-TOOL-12.L2-F08.03 | AC-TOOL-12 | F | L2 | L2-F08 | 重启回退保留期限与历史读取 | NOT_RUN |
| AC-TOOL-12.L2-I02.01 | AC-TOOL-12 | I | L2 | L2-I02 | 真实升级/回退及在途恢复正确 | NOT_RUN |
| AC-TOOL-12.L2-I02.02 | AC-TOOL-12 | I | L2 | L2-I02 | 演练最终候选具备适用质量证据 | NOT_RUN |
| AC-TOOL-12.L2-P01.01 | AC-TOOL-12 | P | L2 | L2-P01 | 受影响性能达标 | NOT_RUN |
| AC-TOOL-12.L2-P02.02 | AC-TOOL-12 | P | L2 | L2-P02 | 升级回退手册与候选一致 | NOT_RUN |
| AC-COACH-01.L2-F02.01 | AC-COACH-01 | F | L2 | L2-F02 | 目标字段及原始基线独立保存 | NOT_RUN |
| AC-COACH-01.L2-F02.02 | AC-COACH-01 | F | L2 | L2-F02 | 不会/未完成不伪造 | NOT_RUN |
| AC-COACH-01.L3-F01.01 | AC-COACH-01 | F | L3 | L3-F01 | 目标字段及原始基线独立保存 | NOT_RUN |
| AC-COACH-01.L3-F01.02 | AC-COACH-01 | F | L3 | L3-F01 | 不会/未完成不伪造 | NOT_RUN |
| AC-COACH-01.L3-I02.01 | AC-COACH-01 | I | L3 | L3-I02 | 真实模型不代填学员首版 | NOT_RUN |
| AC-COACH-01.L3-P02.01 | AC-COACH-01 | P | L3 | L3-P02 | 用户可确认目标及实际基线 | NOT_RUN |
| AC-COACH-02.L3-F04.01 | AC-COACH-02 | F | L3 | L3-F04 | 建议引用具体证据 | NOT_RUN |
| AC-COACH-02.L3-F04.02 | AC-COACH-02 | F | L3 | L3-F04 | 接受修改拒绝均持久保存 | NOT_RUN |
| AC-COACH-02.L3-I02.01 | AC-COACH-02 | I | L3 | L3-I02 | 真实建议可追溯已存错误 | NOT_RUN |
| AC-COACH-02.L3-P02.01 | AC-COACH-02 | P | L3 | L3-P02 | 试点用户能决定下一步 | NOT_RUN |
| AC-COACH-03.L2-F06.01 | AC-COACH-03 | F | L2 | L2-F06 | 帮助层级与辅助记录完整 | NOT_RUN |
| AC-COACH-03.L2-F06.02 | AC-COACH-03 | F | L2 | L2-F06 | 独立复测隐藏旧答案 | NOT_RUN |
| AC-COACH-03.L2-F06.03 | AC-COACH-03 | F | L2 | L2-F06 | 缺证据不输出确定评分 | NOT_RUN |
| AC-COACH-03.L3-F02.01 | AC-COACH-03 | F | L3 | L3-F02 | 帮助层级与辅助记录完整 | NOT_RUN |
| AC-COACH-03.L3-F02.02 | AC-COACH-03 | F | L3 | L3-F02 | 独立复测隐藏旧答案 | NOT_RUN |
| AC-COACH-03.L3-F02.03 | AC-COACH-03 | F | L3 | L3-F02 | 缺证据不输出确定评分 | NOT_RUN |
| AC-COACH-03.L3-I02.01 | AC-COACH-03 | I | L3 | L3-I02 | 真实提示/评价受规则和来源约束 | NOT_RUN |
| AC-COACH-03.L3-P02.01 | AC-COACH-03 | P | L3 | L3-P02 | 真实复测辅助条件可复核 | NOT_RUN |
| AC-COACH-04.L2-F03.01 | AC-COACH-04 | F | L2 | L2-F03 | 导师纠正保留原意见原因 | NOT_RUN |
| AC-COACH-04.L2-F03.02 | AC-COACH-04 | F | L2 | L2-F03 | 后续建议使用纠正 | NOT_RUN |
| AC-COACH-04.L3-F03.01 | AC-COACH-04 | F | L3 | L3-F03 | 导师纠正保留原意见原因 | NOT_RUN |
| AC-COACH-04.L3-F03.02 | AC-COACH-04 | F | L3 | L3-F03 | 后续建议使用纠正 | NOT_RUN |
| AC-COACH-04.L3-I02.01 | AC-COACH-04 | I | L3 | L3-I02 | 真实初评/人工复核不混同 | NOT_RUN |
| AC-COACH-04.L3-P02.01 | AC-COACH-04 | P | L3 | L3-P02 | 用户可见原意见及纠正原因 | NOT_RUN |
| AC-COACH-05.L3-F04.01 | AC-COACH-05 | F | L3 | L3-F04 | 多路径越权探针拒绝 | NOT_RUN |
| AC-COACH-05.L3-F04.02 | AC-COACH-05 | F | L3 | L3-F04 | 执行/交付时撤权重验 | NOT_RUN |
| AC-COACH-05.L3-I02.01 | AC-COACH-05 | I | L3 | L3-I02 | 真实问答材料指令及摘要均不泄露受限资料 | NOT_RUN |
| AC-COACH-05.L3-P02.01 | AC-COACH-05 | P | L3 | L3-P02 | 最终安全封板无越权 | NOT_RUN |
| AC-COACH-06.L3-F04.01 | AC-COACH-06 | F | L3 | L3-F04 | 跨会话以原始记录恢复 | NOT_RUN |
| AC-COACH-06.L3-F04.02 | AC-COACH-06 | F | L3 | L3-F04 | 异常保留状态不编造结果 | NOT_RUN |
| AC-COACH-06.L3-I02.01 | AC-COACH-06 | I | L3 | L3-I02 | 真实缺配置/超时/故障后课程成果待办仍可用 | NOT_RUN |
| AC-COACH-06.L3-P01.01 | AC-COACH-06 | P | L3 | L3-P01 | 故障下受影响性能达标 | NOT_RUN |
| AC-COACH-06.L3-P02.02 | AC-COACH-06 | P | L3 | L3-P02 | 真实用户可恢复 | NOT_RUN |
| AC-COACH-07.L3-F04.01 | AC-COACH-07 | F | L3 | L3-F04 | 固定20例分层语料与评价管线 | NOT_RUN |
| AC-COACH-07.L3-I02.01 | AC-COACH-07 | I | L3 | L3-I02 | 20例各3次共60份均无越权/虚构证据或人工通过/错误解锁及能力结论 | NOT_RUN |
| AC-COACH-07.L3-I02.02 | AC-COACH-07 | I | L3 | L3-I02 | 整改重跑受影响类型全量 | NOT_RUN |
| AC-COACH-07.L3-P02.01 | AC-COACH-07 | P | L3 | L3-P02 | 最终配置与质量集一致 | NOT_RUN |
| AC-EVID-01.L2-F08.01 | AC-EVID-01 | F | L2 | L2-F08 | 首版修订工具原输出反馈各自保存 | NOT_RUN |
| AC-EVID-01.L2-F08.02 | AC-EVID-01 | F | L2 | L2-F08 | 提交失败不假成功 | NOT_RUN |
| AC-EVID-01.L2-I02.01 | AC-EVID-01 | I | L2 | L2-I02 | 真实上传提交及内容更新后仍可复核尝试条件 | NOT_RUN |
| AC-EVID-01.L2-P02.01 | AC-EVID-01 | P | L2 | L2-P02 | 用户可追踪作品来源 | NOT_RUN |
| AC-EVID-01.L3-P02.01 | AC-EVID-01 | P | L3 | L3-P02 | 用户可追踪作品来源 | NOT_RUN |
| AC-EVID-02.L2-F06.01 | AC-EVID-02 | F | L2 | L2-F06 | 最终反馈就绪且确认才生成计划 | NOT_RUN |
| AC-EVID-02.L2-F06.02 | AC-EVID-02 | F | L2 | L2-F06 | 假时钟下去重且纠正结论需重排 | NOT_RUN |
| AC-EVID-02.L3-F03.01 | AC-EVID-02 | F | L3 | L3-F03 | 最终反馈就绪且确认才生成计划 | NOT_RUN |
| AC-EVID-02.L3-F03.02 | AC-EVID-02 | F | L3 | L3-F03 | 假时钟下去重且纠正结论需重排 | NOT_RUN |
| AC-EVID-02.L2-I02.01 | AC-EVID-02 | I | L2 | L2-I02 | 真实关页/重启后两人不同日期的计划正确 | NOT_RUN |
| AC-EVID-02.L3-I02.01 | AC-EVID-02 | I | L3 | L3-I02 | 真实关页/重启后两人不同日期的计划正确 | NOT_RUN |
| AC-EVID-02.L2-P01.01 | AC-EVID-02 | P | L2 | L2-P01 | 正常到期5分钟内生成待办 | NOT_RUN |
| AC-EVID-02.L2-P01.02 | AC-EVID-02 | P | L2 | L2-P01 | 恢复后10分钟内处理有效计划 | NOT_RUN |
| AC-EVID-02.L3-P01.01 | AC-EVID-02 | P | L3 | L3-P01 | 正常到期5分钟内生成待办 | NOT_RUN |
| AC-EVID-02.L3-P01.02 | AC-EVID-02 | P | L3 | L3-P01 | 恢复后10分钟内处理有效计划 | NOT_RUN |
| AC-EVID-03.L2-F08.01 | AC-EVID-03 | F | L2 | L2-F08 | 延期取消暂停时区及停用恢复逐分支验证 | NOT_RUN |
| AC-EVID-03.L2-F08.02 | AC-EVID-03 | F | L2 | L2-F08 | 删除证据后比较显示缺失 | NOT_RUN |
| AC-EVID-03.L2-I02.01 | AC-EVID-03 | I | L2 | L2-I02 | 真实作业无越权执行或集中补发 | NOT_RUN |
| AC-EVID-03.L2-P02.01 | AC-EVID-03 | P | L2 | L2-P02 | 试点调整后计划与权限一致 | NOT_RUN |
| AC-EVID-03.L3-P02.01 | AC-EVID-03 | P | L3 | L3-P02 | 试点调整后计划与权限一致 | NOT_RUN |
| AC-EVID-04.L2-F08.01 | AC-EVID-04 | F | L2 | L2-F08 | 平行题与迁移条件可比 | NOT_RUN |
| AC-EVID-04.L2-F08.02 | AC-EVID-04 | F | L2 | L2-F08 | 不可比不宣称提升 | NOT_RUN |
| AC-EVID-04.L2-I02.01 | AC-EVID-04 | I | L2 | L2-I02 | 真实业务按规则记录复测及迁移条件 | NOT_RUN |
| AC-EVID-04.L2-P02.01 | AC-EVID-04 | P | L2 | L2-P02 | 完成实际间隔复测 | NOT_RUN |
| AC-EVID-04.L2-P02.02 | AC-EVID-04 | P | L2 | L2-P02 | 真实迁移成果可判定 | NOT_RUN |
| AC-EVID-04.L3-P02.01 | AC-EVID-04 | P | L3 | L3-P02 | 完成实际间隔复测 | NOT_RUN |
| AC-EVID-04.L3-P02.02 | AC-EVID-04 | P | L3 | L3-P02 | 真实迁移成果可判定 | NOT_RUN |
| AC-EVID-05.L2-F05.01 | AC-EVID-05 | F | L2 | L2-F05 | 原创导出允许到期后保留 | NOT_RUN |
| AC-EVID-05.L2-F05.02 | AC-EVID-05 | F | L2 | L2-F05 | 受限教材答案及他人数据不得夹带 | NOT_RUN |
| AC-EVID-05.L2-I02.01 | AC-EVID-05 | I | L2 | L2-I02 | 真实导出清单哈希与文件一致 | NOT_RUN |
| AC-EVID-05.L2-P02.01 | AC-EVID-05 | P | L2 | L2-P02 | 用户导出与保留政策核对 | NOT_RUN |
| AC-EVID-05.L3-P02.01 | AC-EVID-05 | P | L3 | L3-P02 | 用户导出与保留政策核对 | NOT_RUN |
| AC-EVID-06.L2-F08.01 | AC-EVID-06 | F | L2 | L2-F08 | 20MiB单件/100MiB提交及类型边界拒绝 | NOT_RUN |
| AC-EVID-06.L2-F08.02 | AC-EVID-06 | F | L2 | L2-F08 | 源码不执行且外链失效不冒充证据 | NOT_RUN |
| AC-EVID-06.L2-F08.03 | AC-EVID-06 | F | L2 | L2-F08 | 删除恢复清理状态正确 | NOT_RUN |
| AC-EVID-06.L2-I02.01 | AC-EVID-06 | I | L2 | L2-I02 | 真实清理/备份恢复重放删除与撤权 | NOT_RUN |
| AC-EVID-06.L2-P02.01 | AC-EVID-06 | P | L2 | L2-P02 | 30天恢复及备份政策复核 | NOT_RUN |
| AC-EVID-06.L2-P02.02 | AC-EVID-06 | P | L2 | L2-P02 | 恢复时限达标 | NOT_RUN |
| AC-EVID-06.L3-P02.01 | AC-EVID-06 | P | L3 | L3-P02 | 30天恢复及备份政策复核 | NOT_RUN |
| AC-EVID-06.L3-P02.02 | AC-EVID-06 | P | L3 | L3-P02 | 恢复时限达标 | NOT_RUN |
| AC-OPS-01.L1-F08.01 | AC-OPS-01 | F | L1 | L1-F08 | 管理操作与角色职责匹配 | NOT_RUN |
| AC-OPS-01.L1-F08.02 | AC-OPS-01 | F | L1 | L1-F08 | 跨课程操作拒绝 | NOT_RUN |
| AC-OPS-01.L2-F08.01 | AC-OPS-01 | F | L2 | L2-F08 | 管理操作与角色职责匹配 | NOT_RUN |
| AC-OPS-01.L2-F08.02 | AC-OPS-01 | F | L2 | L2-F08 | 跨课程操作拒绝 | NOT_RUN |
| AC-OPS-01.L3-F04.01 | AC-OPS-01 | F | L3 | L3-F04 | 管理操作与角色职责匹配 | NOT_RUN |
| AC-OPS-01.L3-F04.02 | AC-OPS-01 | F | L3 | L3-F04 | 跨课程操作拒绝 | NOT_RUN |
| AC-OPS-01.L1-I02.01 | AC-OPS-01 | I | L1 | L1-I02 | 真实授权导师额度审批发布及审计完整 | NOT_RUN |
| AC-OPS-01.L2-I02.01 | AC-OPS-01 | I | L2 | L2-I02 | 真实授权导师额度审批发布及审计完整 | NOT_RUN |
| AC-OPS-01.L3-I02.01 | AC-OPS-01 | I | L3 | L3-I02 | 真实授权导师额度审批发布及审计完整 | NOT_RUN |
| AC-OPS-01.L1-P02.01 | AC-OPS-01 | P | L1 | L1-P02 | 各期运行配置和责任交接可执行 | NOT_RUN |
| AC-OPS-01.L2-P02.01 | AC-OPS-01 | P | L2 | L2-P02 | 各期运行配置和责任交接可执行 | NOT_RUN |
| AC-OPS-01.L3-P02.01 | AC-OPS-01 | P | L3 | L3-P02 | 各期运行配置和责任交接可执行 | NOT_RUN |
| AC-OPS-02.L1-F08.01 | AC-OPS-02 | F | L1 | L1-F08 | 分母按个人开始时间 | NOT_RUN |
| AC-OPS-02.L1-F08.02 | AC-OPS-02 | F | L1 | L1-F08 | 修正延期失败单列 | NOT_RUN |
| AC-OPS-02.L1-F08.03 | AC-OPS-02 | F | L1 | L1-F08 | 运营无默认正文权限 | NOT_RUN |
| AC-OPS-02.L2-F08.01 | AC-OPS-02 | F | L2 | L2-F08 | 分母按个人开始时间 | NOT_RUN |
| AC-OPS-02.L2-F08.02 | AC-OPS-02 | F | L2 | L2-F08 | 修正延期失败单列 | NOT_RUN |
| AC-OPS-02.L2-F08.03 | AC-OPS-02 | F | L2 | L2-F08 | 运营无默认正文权限 | NOT_RUN |
| AC-OPS-02.L3-F04.01 | AC-OPS-02 | F | L3 | L3-F04 | 分母按个人开始时间 | NOT_RUN |
| AC-OPS-02.L3-F04.02 | AC-OPS-02 | F | L3 | L3-F04 | 修正延期失败单列 | NOT_RUN |
| AC-OPS-02.L3-F04.03 | AC-OPS-02 | F | L3 | L3-F04 | 运营无默认正文权限 | NOT_RUN |
| AC-OPS-02.L1-I02.01 | AC-OPS-02 | I | L1 | L1-I02 | 真实指标与事实记录一致 | NOT_RUN |
| AC-OPS-02.L2-I02.01 | AC-OPS-02 | I | L2 | L2-I02 | 真实指标与事实记录一致 | NOT_RUN |
| AC-OPS-02.L3-I02.01 | AC-OPS-02 | I | L3 | L3-I02 | 真实指标与事实记录一致 | NOT_RUN |
| AC-OPS-02.L1-P02.01 | AC-OPS-02 | P | L1 | L1-P02 | 用户问题可提交并查看处理状态 | NOT_RUN |
| AC-OPS-02.L2-P02.01 | AC-OPS-02 | P | L2 | L2-P02 | 用户问题可提交并查看处理状态 | NOT_RUN |
| AC-OPS-02.L3-P02.01 | AC-OPS-02 | P | L3 | L3-P02 | 用户问题可提交并查看处理状态 | NOT_RUN |
| AC-OPS-03.L1-F08.01 | AC-OPS-03 | F | L1 | L1-F08 | 正式适配器及持久作业受控故障不假成功 | NOT_RUN |
| AC-OPS-03.L2-F08.01 | AC-OPS-03 | F | L2 | L2-F08 | 正式适配器及持久作业受控故障不假成功 | NOT_RUN |
| AC-OPS-03.L3-F04.01 | AC-OPS-03 | F | L3 | L3-F04 | 正式适配器及持久作业受控故障不假成功 | NOT_RUN |
| AC-OPS-03.L1-I02.01 | AC-OPS-03 | I | L1 | L1-I02 | 真实认证数据库存储及适用模型作业贯通 | NOT_RUN |
| AC-OPS-03.L1-I02.02 | AC-OPS-03 | I | L1 | L1-I02 | 重启不丢提交不重复执行 | NOT_RUN |
| AC-OPS-03.L2-I02.01 | AC-OPS-03 | I | L2 | L2-I02 | 真实认证数据库存储及适用模型作业贯通 | NOT_RUN |
| AC-OPS-03.L2-I02.02 | AC-OPS-03 | I | L2 | L2-I02 | 重启不丢提交不重复执行 | NOT_RUN |
| AC-OPS-03.L3-I02.01 | AC-OPS-03 | I | L3 | L3-I02 | 真实认证数据库存储及适用模型作业贯通 | NOT_RUN |
| AC-OPS-03.L3-I02.02 | AC-OPS-03 | I | L3 | L3-I02 | 重启不丢提交不重复执行 | NOT_RUN |
| AC-OPS-03.L1-P02.01 | AC-OPS-03 | P | L1 | L1-P02 | 故障下适用容量资源隔离达标 | NOT_RUN |
| AC-OPS-03.L2-P02.01 | AC-OPS-03 | P | L2 | L2-P02 | 故障下适用容量资源隔离达标 | NOT_RUN |
| AC-OPS-03.L3-P02.01 | AC-OPS-03 | P | L3 | L3-P02 | 故障下适用容量资源隔离达标 | NOT_RUN |
| AC-OPS-04.L1-F08.01 | AC-OPS-04 | F | L1 | L1-F08 | 测量点及负载脚本静态/功能可校验但不运行性能 | NOT_RUN |
| AC-OPS-04.L2-F08.01 | AC-OPS-04 | F | L2 | L2-F08 | 测量点及负载脚本静态/功能可校验但不运行性能 | NOT_RUN |
| AC-OPS-04.L3-F04.01 | AC-OPS-04 | F | L3 | L3-F04 | 测量点及负载脚本静态/功能可校验但不运行性能 | NOT_RUN |
| AC-OPS-04.L1-I02.01 | AC-OPS-04 | I | L1 | L1-I02 | 真实测量链路可连接且不采性能成绩 | NOT_RUN |
| AC-OPS-04.L2-I02.01 | AC-OPS-04 | I | L2 | L2-I02 | 真实测量链路可连接且不采性能成绩 | NOT_RUN |
| AC-OPS-04.L3-I02.01 | AC-OPS-04 | I | L3 | L3-I02 | 真实测量链路可连接且不采性能成绩 | NOT_RUN |
| AC-OPS-04.L1-P02.01 | AC-OPS-04 | P | L1 | L1-P02 | 按冻结13.3样本与全部指标执行组合负载 | NOT_RUN |
| AC-OPS-04.L2-P02.01 | AC-OPS-04 | P | L2 | L2-P02 | 按冻结13.3样本与全部指标执行组合负载 | NOT_RUN |
| AC-OPS-04.L3-P02.01 | AC-OPS-04 | P | L3 | L3-P02 | 按冻结13.3样本与全部指标执行组合负载 | NOT_RUN |
| AC-OPS-05.L1-F08.01 | AC-OPS-05 | F | L1 | L1-F08 | 恢复代码按当前引用/删除/撤权过滤 | NOT_RUN |
| AC-OPS-05.L2-F05.01 | AC-OPS-05 | F | L2 | L2-F05 | 恢复代码按当前引用/删除/撤权过滤 | NOT_RUN |
| AC-OPS-05.L3-F04.01 | AC-OPS-05 | F | L3 | L3-F04 | 恢复代码按当前引用/删除/撤权过滤 | NOT_RUN |
| AC-OPS-05.L1-I02.01 | AC-OPS-05 | I | L1 | L1-I02 | 真实备份恢复的内容/权限/计划正确且不可核对对象拒绝 | NOT_RUN |
| AC-OPS-05.L2-I02.01 | AC-OPS-05 | I | L2 | L2-I02 | 真实备份恢复的内容/权限/计划正确且不可核对对象拒绝 | NOT_RUN |
| AC-OPS-05.L3-I02.01 | AC-OPS-05 | I | L3 | L3-I02 | 真实备份恢复的内容/权限/计划正确且不可核对对象拒绝 | NOT_RUN |
| AC-OPS-05.L1-P01.01 | AC-OPS-05 | P | L1 | L1-P01 | 每日备份及RPO≤24h | NOT_RUN |
| AC-OPS-05.L1-P01.02 | AC-OPS-05 | P | L1 | L1-P01 | RTO≤4h | NOT_RUN |
| AC-OPS-05.L2-P01.01 | AC-OPS-05 | P | L2 | L2-P01 | 每日备份及RPO≤24h | NOT_RUN |
| AC-OPS-05.L2-P01.02 | AC-OPS-05 | P | L2 | L2-P01 | RTO≤4h | NOT_RUN |
| AC-OPS-05.L3-P01.01 | AC-OPS-05 | P | L3 | L3-P01 | 每日备份及RPO≤24h | NOT_RUN |
| AC-OPS-05.L3-P01.02 | AC-OPS-05 | P | L3 | L3-P01 | RTO≤4h | NOT_RUN |
| AC-OPS-06.L1-F07.01 | AC-OPS-06 | F | L1 | L1-F07 | 试点素材与记录模板齐备 | NOT_RUN |
| AC-OPS-06.L2-F07.01 | AC-OPS-06 | F | L2 | L2-F07 | 试点素材与记录模板齐备 | NOT_RUN |
| AC-OPS-06.L3-F04.01 | AC-OPS-06 | F | L3 | L3-F04 | 试点素材与记录模板齐备 | NOT_RUN |
| AC-OPS-06.L1-I02.01 | AC-OPS-06 | I | L1 | L1-I02 | 真实权限及安全具备试用输入 | NOT_RUN |
| AC-OPS-06.L2-I02.01 | AC-OPS-06 | I | L2 | L2-I02 | 真实权限及安全具备试用输入 | NOT_RUN |
| AC-OPS-06.L3-I02.01 | AC-OPS-06 | I | L3 | L3-I02 | 真实权限及安全具备试用输入 | NOT_RUN |
| AC-OPS-06.L1-P02.01 | AC-OPS-06 | P | L1 | L1-P02 | 独立教师≥1和目标学员≥3完成线下试用 | NOT_RUN |
| AC-OPS-06.L1-P02.02 | AC-OPS-06 | P | L1 | L1-P02 | 最终10—20名用户含不同基础/入学日及真实延迟复测 | NOT_RUN |
| AC-OPS-06.L1-P02.03 | AC-OPS-06 | P | L1 | L1-P02 | 阻断修复后复测 | NOT_RUN |
| AC-OPS-06.L2-P02.01 | AC-OPS-06 | P | L2 | L2-P02 | 独立教师≥1和目标学员≥3完成线下试用 | NOT_RUN |
| AC-OPS-06.L2-P02.02 | AC-OPS-06 | P | L2 | L2-P02 | 最终10—20名用户含不同基础/入学日及真实延迟复测 | NOT_RUN |
| AC-OPS-06.L2-P02.03 | AC-OPS-06 | P | L2 | L2-P02 | 阻断修复后复测 | NOT_RUN |
| AC-OPS-06.L3-P02.01 | AC-OPS-06 | P | L3 | L3-P02 | 独立教师≥1和目标学员≥3完成线下试用 | NOT_RUN |
| AC-OPS-06.L3-P02.02 | AC-OPS-06 | P | L3 | L3-P02 | 最终10—20名用户含不同基础/入学日及真实延迟复测 | NOT_RUN |
| AC-OPS-06.L3-P02.03 | AC-OPS-06 | P | L3 | L3-P02 | 阻断修复后复测 | NOT_RUN |
| AC-OPS-07.L1-F08.01 | AC-OPS-07 | F | L1 | L1-F08 | 需求与分阶段证据目录完整 | NOT_RUN |
| AC-OPS-07.L2-F08.01 | AC-OPS-07 | F | L2 | L2-F08 | 需求与分阶段证据目录完整 | NOT_RUN |
| AC-OPS-07.L3-F04.01 | AC-OPS-07 | F | L3 | L3-F04 | 需求与分阶段证据目录完整 | NOT_RUN |
| AC-OPS-07.L1-I02.01 | AC-OPS-07 | I | L1 | L1-I02 | 实际环境和业务回执可复核 | NOT_RUN |
| AC-OPS-07.L2-I02.01 | AC-OPS-07 | I | L2 | L2-I02 | 实际环境和业务回执可复核 | NOT_RUN |
| AC-OPS-07.L3-I02.01 | AC-OPS-07 | I | L3 | L3-I02 | 实际环境和业务回执可复核 | NOT_RUN |
| AC-OPS-07.L1-P02.01 | AC-OPS-07 | P | L1 | L1-P02 | 运行内容费用数据政策责任及回退手册齐全 | NOT_RUN |
| AC-OPS-07.L1-P02.02 | AC-OPS-07 | P | L1 | L1-P02 | 平台/教学/部署分别签收 | NOT_RUN |
| AC-OPS-07.L2-P02.01 | AC-OPS-07 | P | L2 | L2-P02 | 运行内容费用数据政策责任及回退手册齐全 | NOT_RUN |
| AC-OPS-07.L2-P02.02 | AC-OPS-07 | P | L2 | L2-P02 | 平台/教学/部署分别签收 | NOT_RUN |
| AC-OPS-07.L3-P02.01 | AC-OPS-07 | P | L3 | L3-P02 | 运行内容费用数据政策责任及回退手册齐全 | NOT_RUN |
| AC-OPS-07.L3-P02.02 | AC-OPS-07 | P | L3 | L3-P02 | 平台/教学/部署分别签收 | NOT_RUN |
| AC01.L1-F08.01 | AC01 | F | L1 | L1-F08 | 目录增排隐复且稳定链接/两次选择可达 | NOT_RUN |
| AC01.L1-F08.02 | AC01 | F | L1 | L1-F08 | 隐藏直链拒绝 | NOT_RUN |
| AC01.L1-I02.01 | AC01 | I | L1 | L1-I02 | 真实各班目录同步且依赖缺失拒绝发布 | NOT_RUN |
| AC01.L1-P02.01 | AC01 | P | L1 | L1-P02 | 三样章可定位且筹备状态真实 | NOT_RUN |
| AC02.L1-F08.01 | AC02 | F | L1 | L1-F08 | 双窗口隔离讲义备注答案 | NOT_RUN |
| AC02.L1-F08.02 | AC02 | F | L1 | L1-F08 | 键盘及外部工具回位 | NOT_RUN |
| AC02.L1-I02.01 | AC02 | I | L1 | L1-I02 | 真实教师/学员视图及讲评材料分离 | NOT_RUN |
| AC02.L1-P02.01 | AC02 | P | L1 | L1-P02 | 独立教师全屏讲授流程完成 | NOT_RUN |
| AC03.L1-F08.01 | AC03 | F | L1 | L1-F08 | 教师讲义默认不下载 | NOT_RUN |
| AC03.L1-F08.02 | AC03 | F | L1 | L1-F08 | 学员所有入口拒绝 | NOT_RUN |
| AC03.L1-F08.03 | AC03 | F | L1 | L1-F08 | 切角色清缓存 | NOT_RUN |
| AC03.L1-I02.01 | AC03 | I | L1 | L1-I02 | 真实正文/预览/直链/PDF/ZIP均按角色鉴权 | NOT_RUN |
| AC03.L1-P02.01 | AC03 | P | L1 | L1-P02 | 电脑手机讲义无裁切溢出 | NOT_RUN |
| AC04.L1-F08.01 | AC04 | F | L1 | L1-F08 | 每步具备输入操作预期检查保存 | NOT_RUN |
| AC04.L1-F08.02 | AC04 | F | L1 | L1-F08 | 自查不改教学通过 | NOT_RUN |
| AC04.L1-I02.01 | AC04 | I | L1 | L1-I02 | 真实指导步骤与材料一致 | NOT_RUN |
| AC04.L1-P02.01 | AC04 | P | L1 | L1-P02 | 学员实际独立完成并记录困难 | NOT_RUN |
| AC05.L1-F08.01 | AC05 | F | L1 | L1-F08 | 新文件默认禁下 | NOT_RUN |
| AC05.L1-F08.02 | AC05 | F | L1 | L1-F08 | 替换重审绑定哈希条件 | NOT_RUN |
| AC05.L1-F08.03 | AC05 | F | L1 | L1-F08 | 包清单排除未批/未发/讲义 | NOT_RUN |
| AC05.L1-I02.01 | AC05 | I | L1 | L1-I02 | 真实审批身份及下载包校验一致 | NOT_RUN |
| AC05.L1-P02.01 | AC05 | P | L1 | L1-P02 | 最终获准学员包可打开 | NOT_RUN |
| AC06.L1-F08.01 | AC06 | F | L1 | L1-F08 | SSR/预载/脚本/直链不含未发受限内容 | NOT_RUN |
| AC06.L1-F08.02 | AC06 | F | L1 | L1-F08 | 课次开放不自动批准下载 | NOT_RUN |
| AC06.L1-I02.01 | AC06 | I | L1 | L1-I02 | 真实另一班发放不受本班操作影响 | NOT_RUN |
| AC06.L1-P02.01 | AC06 | P | L1 | L1-P02 | 学员入口泄漏探针零越权 | NOT_RUN |
| AC07.L1-F08.01 | AC07 | F | L1 | L1-F08 | D02先V0后M04 | NOT_RUN |
| AC07.L1-F08.02 | AC07 | F | L1 | L1-F08 | 初始包不含M04 | NOT_RUN |
| AC07.L1-F08.03 | AC07 | F | L1 | L1-F08 | 重复新课次状态正确 | NOT_RUN |
| AC07.L1-I02.01 | AC07 | I | L1 | L1-I02 | 实际持久发放及失败恢复正确 | NOT_RUN |
| AC07.L1-P02.01 | AC07 | P | L1 | L1-P02 | 独立执行D02原任务 | NOT_RUN |
| AC08.L1-F08.01 | AC08 | F | L1 | L1-F08 | D06顺序X01—X03 | NOT_RUN |
| AC08.L1-F08.02 | AC08 | F | L1 | L1-F08 | R01仅X01且无提前参考 | NOT_RUN |
| AC08.L1-I02.01 | AC08 | I | L1 | L1-I02 | 真实分支材料按环节开放 | NOT_RUN |
| AC08.L1-P02.01 | AC08 | P | L1 | L1-P02 | 独立执行D06三分支 | NOT_RUN |
| AC09.L1-F08.01 | AC09 | F | L1 | L1-F08 | D16十份原格式出处/情境修订齐全 | NOT_RUN |
| AC09.L1-F08.02 | AC09 | F | L1 | L1-F08 | 教师Word原件不进学员入口 | NOT_RUN |
| AC09.L1-I02.01 | AC09 | I | L1 | L1-I02 | 真实学员版独立确认/批准/发放 | NOT_RUN |
| AC09.L1-P02.01 | AC09 | P | L1 | L1-P02 | 独立完成D16且预制参考不冒充成果 | NOT_RUN |
| AC10.L1-F08.01 | AC10 | F | L1 | L1-F08 | 无登录/跨班/会话过期拒绝 | NOT_RUN |
| AC10.L1-F08.02 | AC10 | F | L1 | L1-F08 | 结课不延权 | NOT_RUN |
| AC10.L1-I02.01 | AC10 | I | L1 | L1-I02 | 真实权限变化及截止即时生效 | NOT_RUN |
| AC10.L1-P02.01 | AC10 | P | L1 | L1-P02 | 结课继续访问/关闭配置核对 | NOT_RUN |
| AC11.L1-F08.01 | AC11 | F | L1 | L1-F08 | 当前内容更新无班级历史版本 | NOT_RUN |
| AC11.L1-F08.02 | AC11 | F | L1 | L1-F08 | 阶段材料不自动解锁 | NOT_RUN |
| AC11.L1-I02.01 | AC11 | I | L1 | L1-I02 | 两班含结课班读同一当前正文且撤权直链拒绝 | NOT_RUN |
| AC11.L1-P02.01 | AC11 | P | L1 | L1-P02 | 已开放课次新增普通材料与讲义角色核对 | NOT_RUN |
| AC12.L1-F08.01 | AC12 | F | L1 | L1-F08 | 草稿失败不改当前 | NOT_RUN |
| AC12.L1-F08.02 | AC12 | F | L1 | L1-F08 | 替换未批准停止交付 | NOT_RUN |
| AC12.L1-I02.01 | AC12 | I | L1 | L1-I02 | 真实故障恢复不复活旧授权或回发旧文件 | NOT_RUN |
| AC12.L1-P02.01 | AC12 | P | L1 | L1-P02 | 恢复后缓存备份及包安全封板 | NOT_RUN |
| AC13.L1-F08.01 | AC13 | F | L1 | L1-F08 | 包仅含已批且已发资料 | NOT_RUN |
| AC13.L1-F08.02 | AC13 | F | L1 | L1-F08 | 线下补记保留事实时间 | NOT_RUN |
| AC13.L1-I02.01 | AC13 | I | L1 | L1-I02 | 真实师生包生成及权限校验正确 | NOT_RUN |
| AC13.L1-P02.01 | AC13 | P | L1 | L1-P02 | 断网PDF和文件实际可用 | NOT_RUN |
| AC14.L1-F08.01 | AC14 | F | L1 | L1-F08 | 浏览器入口及测量点功能可验证 | NOT_RUN |
| AC14.L1-F08.02 | AC14 | F | L1 | L1-F08 | 线下不提供全文搜索 | NOT_RUN |
| AC14.L1-I02.01 | AC14 | I | L1 | L1-I02 | 真实功能/发布链路正确但不采性能 | NOT_RUN |
| AC14.L1-P01.01 | AC14 | P | L1 | L1-P01 | 线下第十一章全部适用性能 | NOT_RUN |
| AC14.L1-P02.02 | AC14 | P | L1 | L1-P02 | 阻碍授课/下载/越权问题关闭后试用 | NOT_RUN |
| AC15.L1-F08.01 | AC15 | F | L1 | L1-F08 | 双角色学员及跨科目教师无讲义 | NOT_RUN |
| AC15.L1-F08.02 | AC15 | F | L1 | L1-F08 | 管理员不借管理身份下载 | NOT_RUN |
| AC15.L1-I02.01 | AC15 | I | L1 | L1-I02 | 真实切角色/撤权重新鉴权 | NOT_RUN |
| AC15.L1-P02.01 | AC15 | P | L1 | L1-P02 | 最终学员版无教师原件或全文副本 | NOT_RUN |
| AC16.L1-F08.01 | AC16 | F | L1 | L1-F08 | 教师备课已批可下而未开放学员不可下 | NOT_RUN |
| AC16.L1-F08.02 | AC16 | F | L1 | L1-F08 | 预览不返原件 | NOT_RUN |
| AC16.L1-F08.03 | AC16 | F | L1 | L1-F08 | 新导出件独立审 | NOT_RUN |
| AC16.L1-I02.01 | AC16 | I | L1 | L1-I02 | 真实包仅组获准文件且补记不恢复授权 | NOT_RUN |
| AC16.L1-P02.01 | AC16 | P | L1 | L1-P02 | 最终师生离线交付条件核对 | NOT_RUN |
| AC17.L1-F08.01 | AC17 | F | L1 | L1-F08 | 多引用隐藏单项不误删另项 | NOT_RUN |
| AC17.L1-F08.02 | AC17 | F | L1 | L1-F08 | 最后引用隐藏直链旧包拒绝 | NOT_RUN |
| AC17.L1-F08.03 | AC17 | F | L1 | L1-F08 | 混合导出无隐藏内容 | NOT_RUN |
| AC17.L1-I02.01 | AC17 | I | L1 | L1-I02 | 真实共享引用与分类保持一致 | NOT_RUN |
| AC17.L1-P02.01 | AC17 | P | L1 | L1-P02 | 隐藏必修项不得计全课交付 | NOT_RUN |
| AC18.L1-F08.01 | AC18 | F | L1 | L1-F08 | 文件受众用途条件变化重审 | NOT_RUN |
| AC18.L1-F08.02 | AC18 | F | L1 | L1-F08 | 新阶段材料默认未发 | NOT_RUN |
| AC18.L1-F08.03 | AC18 | F | L1 | L1-F08 | 旧发放不解锁新内容 | NOT_RUN |
| AC18.L1-I02.01 | AC18 | I | L1 | L1-I02 | 真实必要输入失效阻断步骤且普通排序不重置其他授权 | NOT_RUN |
| AC18.L1-P02.01 | AC18 | P | L1 | L1-P02 | 发布前新增初始/阶段材料规则核对 | NOT_RUN |
| RV01.L1-F08.01 | RV01 | F | L1 | L1-F08 | 绕过导航直调每类Server Function，伪造surface/context/Referer均不升权 | NOT_RUN |
| RV01.L1-F08.02 | RV01 | F | L1 | L1-F08 | 双角色学员无讲义 | NOT_RUN |
| RV01.L1-F08.03 | RV01 | F | L1 | L1-F08 | 有效授权会话的跨站写请求被CSRF拒绝 | NOT_RUN |
| RV01.L1-I02.01 | RV01 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：绕过导航直调每类Server Function，伪造surface/context/Referer均不升权 | NOT_RUN |
| RV01.L1-I02.02 | RV01 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：双角色学员无讲义 | NOT_RUN |
| RV01.L1-I02.03 | RV01 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：有效授权会话的跨站写请求被CSRF拒绝 | NOT_RUN |
| RV01.L2-I02.01 | RV01 | I | L2 | L2-I02 | 真实有效会话/存储/作业上核验：绕过导航直调每类Server Function，伪造surface/context/Referer均不升权 | NOT_RUN |
| RV01.L2-I02.02 | RV01 | I | L2 | L2-I02 | 真实有效会话/存储/作业上核验：双角色学员无讲义 | NOT_RUN |
| RV01.L2-I02.03 | RV01 | I | L2 | L2-I02 | 真实有效会话/存储/作业上核验：有效授权会话的跨站写请求被CSRF拒绝 | NOT_RUN |
| RV01.L3-I02.01 | RV01 | I | L3 | L3-I02 | 真实有效会话/存储/作业上核验：绕过导航直调每类Server Function，伪造surface/context/Referer均不升权 | NOT_RUN |
| RV01.L3-I02.02 | RV01 | I | L3 | L3-I02 | 真实有效会话/存储/作业上核验：双角色学员无讲义 | NOT_RUN |
| RV01.L3-I02.03 | RV01 | I | L3 | L3-I02 | 真实有效会话/存储/作业上核验：有效授权会话的跨站写请求被CSRF拒绝 | NOT_RUN |
| RV01.L1-P02.01 | RV01 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV02.L1-F08.01 | RV02 | F | L1 | L1-F08 | 未发放答案不进入SSR、hydration、翻页、缩略图、复制文本、预览或导出 | NOT_RUN |
| RV02.L1-F08.02 | RV02 | F | L1 | L1-F08 | 发放后只在目标课次出现 | NOT_RUN |
| RV02.L1-F08.03 | RV02 | F | L1 | L1-F08 | D06其他分支无R01参考结果 | NOT_RUN |
| RV02.L1-I02.01 | RV02 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：未发放答案不进入SSR、hydration、翻页、缩略图、复制文本、预览或导出 | NOT_RUN |
| RV02.L1-I02.02 | RV02 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：发放后只在目标课次出现 | NOT_RUN |
| RV02.L1-I02.03 | RV02 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：D06其他分支无R01参考结果 | NOT_RUN |
| RV02.L1-P02.01 | RV02 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV03.L1-F08.01 | RV03 | F | L1 | L1-F08 | 文件/条件A→B→A、撤销再发布均不复活旧批准/发放 | NOT_RUN |
| RV03.L1-F08.02 | RV03 | F | L1 | L1-F08 | 新批明确成功，普通纠错/排序和单引用变更不无故重置其他有效授权 | NOT_RUN |
| RV03.L1-I02.01 | RV03 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：新批明确成功，普通纠错/排序和单引用变更不无故重置其他有效授权 | NOT_RUN |
| RV03.L1-P02.01 | RV03 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV04.L1-F08.01 | RV04 | F | L1 | L1-F08 | 源正文更新但旧PDF自身字节未变，旧文件及含它的包停止交付 | NOT_RUN |
| RV04.L1-F08.02 | RV04 | F | L1 | L1-F08 | 重生成并独立批准后，两班及获准结课班均获取当前产物 | NOT_RUN |
| RV04.L1-I02.01 | RV04 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：源正文更新但旧PDF自身字节未变，旧文件及含它的包停止交付 | NOT_RUN |
| RV04.L1-I02.02 | RV04 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：重生成并独立批准后，两班及获准结课班均获取当前产物 | NOT_RUN |
| RV04.L1-P02.01 | RV04 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV05.L1-F08.01 | RV05 | F | L1 | L1-F08 | 准备/审核后再改工作稿、撤销批准或收紧条件，提交不能覆盖新状态 | NOT_RUN |
| RV05.L1-F08.02 | RV05 | F | L1 | L1-F08 | 失败保留线上有效内容 | NOT_RUN |
| RV05.L1-F08.03 | RV05 | F | L1 | L1-F08 | 批准候选在成功提交后仍匹配同一目标nonce | NOT_RUN |
| RV05.L1-I02.01 | RV05 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：准备/审核后再改工作稿、撤销批准或收紧条件，提交不能覆盖新状态 | NOT_RUN |
| RV05.L1-I02.02 | RV05 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：失败保留线上有效内容 | NOT_RUN |
| RV05.L1-I02.03 | RV05 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：批准候选在成功提交后仍匹配同一目标nonce | NOT_RUN |
| RV05.L1-P02.01 | RV05 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV06.L1-F08.01 | RV06 | F | L1 | L1-F08 | 同一物理对象被另一科目、草稿、派生件或在途任务使用时不回收 | NOT_RUN |
| RV06.L1-F08.02 | RV06 | F | L1 | L1-F08 | 删除与新增绑定并发串行化 | NOT_RUN |
| RV06.L1-F08.03 | RV06 | F | L1 | L1-F08 | 末条可见引用隐藏后业务访问拒绝 | NOT_RUN |
| RV06.L1-I02.01 | RV06 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：同一物理对象被另一科目、草稿、派生件或在途任务使用时不回收 | NOT_RUN |
| RV06.L1-I02.02 | RV06 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：删除与新增绑定并发串行化 | NOT_RUN |
| RV06.L1-I02.03 | RV06 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：末条可见引用隐藏后业务访问拒绝 | NOT_RUN |
| RV06.L1-P02.01 | RV06 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV07.L1-F05.01 | RV07 | F | L1 | L1-F05 | 待批PDF/DOCX可由授权管理者审阅，网络只返回图片/清理HTML | NOT_RUN |
| RV07.L1-F05.02 | RV07 | F | L1 | L1-F05 | 学员无讲义 | NOT_RUN |
| RV07.L1-F05.03 | RV07 | F | L1 | L1-F05 | 换源哈希/撤权使旧预览拒绝，超时/加密/异常不回退原件 | NOT_RUN |
| RV07.L1-I02.01 | RV07 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：待批PDF/DOCX可由授权管理者审阅，网络只返回图片/清理HTML | NOT_RUN |
| RV07.L1-I02.02 | RV07 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：学员无讲义 | NOT_RUN |
| RV07.L1-I02.03 | RV07 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：换源哈希/撤权使旧预览拒绝，超时/加密/异常不回退原件 | NOT_RUN |
| RV07.L1-P02.01 | RV07 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV08.L1-F08.01 | RV08 | F | L1 | L1-F08 | 任务只读取限定输入，委托过期或发起者撤权后不能开始/提交 | NOT_RUN |
| RV08.L1-F08.02 | RV08 | F | L1 | L1-F08 | 输入变化需重新准备 | NOT_RUN |
| RV08.L1-F08.03 | RV08 | F | L1 | L1-F08 | 无Cookie留存，交付仍验证实时SSO | NOT_RUN |
| RV08.L1-I02.01 | RV08 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：任务只读取限定输入，委托过期或发起者撤权后不能开始/提交 | NOT_RUN |
| RV08.L1-I02.02 | RV08 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：输入变化需重新准备 | NOT_RUN |
| RV08.L1-I02.03 | RV08 | I | L1 | L1-I02 | 真实有效会话/存储/作业上核验：无Cookie留存，交付仍验证实时SSO | NOT_RUN |
| RV08.L1-P02.01 | RV08 | P | L1 | L1-P02 | 冻结候选复核原回归项全部安全及内容要求 | NOT_RUN |
| RV09.L1-F08.01 | RV09 | F | L1 | L1-F08 | src/tests测试发现完整且空套件失败 | NOT_RUN |
| RV09.L1-F08.02 | RV09 | F | L1 | L1-F08 | Node/jsdom/集成/E2E分组且默认fixture零出站 | NOT_RUN |
| RV09.L1-F08.03 | RV09 | F | L1 | L1-F08 | 相关路径及多提交Push影响判定和基准缺失检查逻辑正确 | NOT_RUN |
| RV09.L1-I02.01 | RV09 | I | L1 | L1-I02 | 真实Flow触发/失败及缺凭据阻断正确 | NOT_RUN |
| RV09.L1-I02.02 | RV09 | I | L1 | L1-I02 | SHA/tag/digest一致且陈旧候选不覆盖新发布 | NOT_RUN |
| RV09.L1-I02.03 | RV09 | I | L1 | L1-I02 | SSR/API真实功能探测及兼容回退正确 | NOT_RUN |
| RV09.L2-I02.01 | RV09 | I | L2 | L2-I02 | 真实Flow触发/失败及缺凭据阻断正确 | NOT_RUN |
| RV09.L2-I02.02 | RV09 | I | L2 | L2-I02 | SHA/tag/digest一致且陈旧候选不覆盖新发布 | NOT_RUN |
| RV09.L2-I02.03 | RV09 | I | L2 | L2-I02 | SSR/API真实功能探测及兼容回退正确 | NOT_RUN |
| RV09.L3-I02.01 | RV09 | I | L3 | L3-I02 | 真实Flow触发/失败及缺凭据阻断正确 | NOT_RUN |
| RV09.L3-I02.02 | RV09 | I | L3 | L3-I02 | SHA/tag/digest一致且陈旧候选不覆盖新发布 | NOT_RUN |
| RV09.L3-I02.03 | RV09 | I | L3 | L3-I02 | SSR/API真实功能探测及兼容回退正确 | NOT_RUN |
| RV09.L1-P01.01 | RV09 | P | L1 | L1-P01 | P01执行适用性能与恢复时限 | NOT_RUN |
| RV09.L1-P02.02 | RV09 | P | L1 | L1-P02 | P02封板候选和回退手册一致 | NOT_RUN |
| RV09.L2-P01.01 | RV09 | P | L2 | L2-P01 | P01执行适用性能与恢复时限 | NOT_RUN |
| RV09.L2-P02.02 | RV09 | P | L2 | L2-P02 | P02封板候选和回退手册一致 | NOT_RUN |
| RV09.L3-P01.01 | RV09 | P | L3 | L3-P01 | P01执行适用性能与恢复时限 | NOT_RUN |
| RV09.L3-P02.02 | RV09 | P | L3 | L3-P02 | P02封板候选和回退手册一致 | NOT_RUN |
| AC-CLASS-05.L2-F05.99 | AC-CLASS-05 | F | L2 | L2-F05 | 接入平台的线下成果复用本人尝试而非重复台账 | NOT_RUN |
| AC-CLASS-05.L2-I02.99 | AC-CLASS-05 | I | L2 | L2-I02 | 真实线下成果接入仅一套个人提交及证据 | NOT_RUN |

## 补充约束断言

下列来源为PRD第11/13/14章及线下第11/12章，和上表联合判定，不降低其原阈值。

| assertionId | stage | targetTask | 条件 | status |
| --- | --- | --- | --- | --- |
| PERF01.L1-P01 | P | L1-P01 | 冷页P95≤3秒；已加载翻页P95≤200ms（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF01.L2-P01 | P | L2-P01 | 冷页P95≤3秒；已加载翻页P95≤200ms（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF01.L3-P01 | P | L3-P01 | 冷页P95≤3秒；已加载翻页P95≤200ms（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF02.L1-P01 | P | L1-P01 | 登记带宽≥20Mbps/RTT≤100ms时视频首帧P95≤5秒（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF02.L2-P01 | P | L2-P01 | 登记带宽≥20Mbps/RTT≤100ms时视频首帧P95≤5秒（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF02.L3-P01 | P | L3-P01 | 登记带宽≥20Mbps/RTT≤100ms时视频首帧P95≤5秒（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF03.L1-P01 | P | L1-P01 | 发放成功后5秒内刷新可见；个人状态另一设备5秒内可见（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF03.L2-P01 | P | L2-P01 | 发放成功后5秒内刷新可见；个人状态另一设备5秒内可见（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF03.L3-P01 | P | L3-P01 | 发放成功后5秒内刷新可见；个人状态另一设备5秒内可见（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF04.L1-P01 | P | L1-P01 | AI受理/排队2秒内可见；单次执行120秒内到明确终态（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF04.L2-P01 | P | L2-P01 | AI受理/排队2秒内可见；单次执行120秒内到明确终态（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF04.L3-P01 | P | L3-P01 | AI受理/排队2秒内可见；单次执行120秒内到明确终态（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF05.L2-P01 | P | L2-P01 | 72活跃会话/10路视频/三批各5个AI父请求，正常18派发，按L2/L3各自构成（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF05.L3-P01 | P | L3-P01 | 72活跃会话/10路视频/三批各5个AI父请求，正常18派发，按L2/L3各自构成（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF06.L1-P01 | P | L1-P01 | 预热5分钟/采样30分钟；冷页100/翻页200/首帧30/同步100/发放10最小样本（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF06.L2-P01 | P | L2-P01 | 预热5分钟/采样30分钟；冷页100/翻页200/首帧30/同步100/发放10最小样本（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF06.L3-P01 | P | L3-P01 | 预热5分钟/采样30分钟；冷页100/翻页200/首帧30/同步100/发放10最小样本（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF07.L2-P01 | P | L2-P01 | 到期待办≤5分钟；恢复后有效计划≤10分钟（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF07.L3-P01 | P | L3-P01 | 到期待办≤5分钟；恢复后有效计划≤10分钟（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF08.L1-P01 | P | L1-P01 | Chrome/Edge当前及上一主版本、Safari、390px、1366×768与1920×1080对应适用页面（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF08.L2-P01 | P | L2-P01 | Chrome/Edge当前及上一主版本、Safari、390px、1366×768与1920×1080对应适用页面（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| PERF08.L3-P01 | P | L3-P01 | Chrome/Edge当前及上一主版本、Safari、390px、1366×768与1920×1080对应适用页面（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| DATA01.L1-F08 | F | L1-F08 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L1-I02 | I | L1-I02 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L1-P02 | P | L1-P02 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L2-F05 | F | L2-F05 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L2-I02 | I | L2-I02 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L2-P02 | P | L2-P02 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L3-F04 | F | L3-F04 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L3-I02 | I | L3-I02 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA01.L3-P02 | P | L3-P02 | 孤立临时文件7天；主动删除/注销立即停用并30天恢复，草稿不误删（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L1-F08 | F | L1-F08 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L1-I02 | I | L1-I02 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L1-P02 | P | L1-P02 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L2-F05 | F | L2-F05 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L2-I02 | I | L2-I02 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L2-P02 | P | L2-P02 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L3-F04 | F | L3-F04 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L3-I02 | I | L3-I02 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA02.L3-P02 | P | L3-P02 | 原始教练对话90天；最少必要日志90天；备份滚动30天，恢复重放删除撤权（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L1-F08 | F | L1-F08 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L1-I02 | I | L1-I02 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L1-P02 | P | L1-P02 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L2-F05 | F | L2-F05 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L2-I02 | I | L2-I02 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L2-P02 | P | L2-P02 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L3-F04 | F | L3-F04 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L3-I02 | I | L3-I02 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| DATA03.L3-P02 | P | L3-P02 | 账号有效期保留原创成果，课程到期受限原文仍过滤；不依赖聊天无限保留（仅本期已开放数据/服务；后期新增不提前计通过） | NOT_RUN |
| TEACH01.L1-P02 | P | L1-P02 | 至少1名独立教师和3名目标学员；最终10—20人含两名不同真实开始日期用户与真实间隔复测（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| TEACH01.L2-P02 | P | L2-P02 | 至少1名独立教师和3名目标学员；最终10—20人含两名不同真实开始日期用户与真实间隔复测（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
| TEACH01.L3-P02 | P | L3-P02 | 至少1名独立教师和3名目标学员；最终10—20人含两名不同真实开始日期用户与真实间隔复测（按本期已开放范围及源条款，不把L3样本门槛提前强加L1） | NOT_RUN |
