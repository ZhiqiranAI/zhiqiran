# 首批 L2 受控 ECS 交付手册

适用候选 `001a9023ed4a5e9ff0bb0c98e7a3d1682f80001a`。隔离演练使用获准的上海 G 区开发目标和 `zhiqiranxyztest`，窗口截至北京时间 2026 年 12 月 3 日 20:00。工具冒烟最多 4 次正常派发、零重试、费用上限 ¥5，分别用于启动和回退后的工作坊与资料问答。

## 工单和执行入口

采用由发布工单授权的单环境 ECS 交付。执行人从受保护的目标登记取得主机命令、运行目录、制品目录、应用配置、低权限运行角色及 DBA 迁移身份。目标内按制品摘要、单环境锁和运行指针执行 Compose 受限启动及兼容回退。每一条实际命令和退出码保留在工单附件。隔离和生产采用同一命令顺序、冒烟合同与证据格式。

仓库当前 `zhiqiran-ecs-development` 负责开发制品和固定命令，现有部署脚本使用开发目标配置。生产工单另行绑定实际主机、窗口和命令版本。将部署执行器、Compose 配置、制品清单、恢复指令和冒烟脚本的 SHA256 写入工单。预先核对六单元和中央 Auth，回读实际配置与环境摘要。

从干净候选的 `apps/learn` 调用 `node scripts/delivery-cli.mjs validate "$DELIVERY_INPUT" "$EVIDENCE_ROOT"`。隔离准入绑定同 SHA G-I、正式 P01 的 `predecessor.json`、本手册及实际命令摘要。运行 `LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P02 --admission "$P02_ADMISSION" --validate-only`。正式入口使用相同参数去掉 `--validate-only`，读取实际的 `course` 与 `rehearsal`。

## 前向切换

| 步骤 | 操作及留证 | 执行角色 |
| --- | --- | --- |
| `backup-drain` | 核对目标和当前部署指针，持有单环境排他锁。以独立管理身份调用 `node scripts/production-operations.mjs backup`，封存数据库、私有对象及恢复点清单。停止旧作业领取，回读在途终态及旧租约 0。 | DBA、存储及 Worker 运维 |
| `forward-sql` | 用实际迁移登记和受审 SHA256 清单核对前向文件。由独立迁移身份执行获准子集，逐条保存结果、提交和 schema／ACL 前后摘要。全量已应用时封存基线回读与核准的空执行计划。 | DBA |
| `restricted-start` | 校验制品原始摘要和实际镜像 ID。以锁保护 `pending` 与运行指针，经目标登记的 Compose 项目按依赖顺序受限启动，等待健康并读取六单元和 Auth。允许获准测试身份执行受控操作。 | 交付工程及 SRE |
| `smoke` | 完成十项探测，每项留脱敏请求、角色、时间、结果及原件摘要。工作坊和资料问答各有一个成功且可回取的独立 run ID。 | Learn／Tool QA |
| `open-workshop` | 演练开启工作坊，回读获准受众。 | 工具运营及 QA |
| `open-document-qa` | 工作坊回读后演练开启资料问答，回读获准受众。 | 工具运营及 QA |
| `content-and-handoff` | 回读内容、权限、有效期及监控，登记值守、回退联系人和实际发布摘要。确认所需检查后提交运行指针。 | 内容负责人、发布负责人及 SRE |

启动与回退后的冒烟各含 `https-sso-logout`、`course-roles`、`private-original`、`personal-export`、`workers-converter`、`prompt-workshop`、`document-qa`、`retired-paths`、`adp-closed`、`payments-closed`。核对未购锁定、原件撤权、退役路径和 ADP 直达的服务端拒绝，以及支付宝、微信关闭和模拟支付 API 禁用。课程另记录提交、独立导师反馈、到期复测、迁移成果、本人 ZIP 和跨账号拒绝。

## 兼容回退

持同一环境锁，保全当前部署、运行失败和未决状态。复核回退制品接受当前 schema、作业、认证、权限和接口。停止新作业领取并核清终态。先切兼容提供端，随后切调用端，保留当前内容、撤权、删除和退役状态。常规部署关闭自动 DDL、内容回灌与权限回灌。

回读旧作业围栏、六单元与中央 Auth，复跑十项冒烟，归档回退 ID、时间与两套实际制品摘要。遇到未知结果时保留 `pending`、锁和原始日志，核明提交和作业状态后按审批处置。复验通过后才提交已确认运行指针。

## 证据与放行

`course` 与 `rehearsal` 绑定候选、目标、角色、窗口，以及镜像、配置和环境摘要。每步记录操作者、时间、原始证据相对路径和 SHA256。归档手册、SQL 计划、制品组合、六单元摘要、两轮冒烟和正式 P02 原生回执。P02 退出 0、`PASS_P` 2/2 后签收 G-P，生产准入沿用已演练手册和制品的摘要办理独立放行。
