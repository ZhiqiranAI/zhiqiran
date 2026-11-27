# L2-P02 业务回归与发布演练状态

2026-11-25（Asia/Shanghai）。**P02 准入 `BLOCKED`，目标演练 `NOT_RUN`，L2-G-P 未提交。** 干净检出为 `b80397520477bf18463015dc94f112c019faa431`，同 SHA G-F 为 `PASS / READY`。G-I `PASS` 与 P01 `DONE` 均未签发，目标方的实际交付入口仍待确认。重新执行离线 `--validate-only`，退出 1，返回 `FAIL_CLOSED / MISSING_ADMISSION`，无目标回执目录。[同 SHA G-F](../../L2-G-F/attempt-09/gate.json) · [P01 实测状态](../../L2-P01/attempt-02/report.md) · [实际准入日志](./preflight.log)

## 目标运行与证据复用

两组真实断言已注册，本轮执行 **0/2**，可复用的同候选、同目标通过证据为 **0**。本轮无目标操作或模型调用，目标失败及遗留故障尚无执行记录可统计。第 3 项登记的目标部署、证据采集、生产冒烟及兼容回退路径待实际交付方确认。仓库中的 Flow 契约、角色 fixture 和静态健康注册可供准备演练。[任务 3 交付清单](../../../../admission/l2-p/first-batch-delivery-checklist.md) · [结构化执行状态](./execution-status.json)

| 待采观测 | 必测结果与留证 | 本轮 |
| --- | --- | --- |
| `course` 角色路径 | 游客免费节可读、未购付费节保持锁定，已获权学员续学。串联学员提交、独立导师反馈、复测到期及调度、迁移成果和本人导出，核对另一账号拒绝。验证获准原件 GET/HEAD/Range、换源及撤销。留课节、角色、尝试及脱敏请求结果。 | `NOT_RUN` |
| `rehearsal` 工具 | 分别完成提示词工作坊与资料问答，记录两个独立的成功 run ID 及原始结果。 | `NOT_RUN` |
| `rehearsal` 部署 | 按实际路径演练前向迁移、受限启动及兼容回退。留迁移与回退 ID、时间、实际前后制品和配置、schema/ACL、备份点及六单元健康结果。 | `NOT_RUN` |
| `rehearsal` 边界和值守 | 关闭收款、禁用模拟支付，核对免费与受限课节、原件撤权、退役路径拒绝、旧作业领用数和 ADP 服务端封闭。归档监控、告警、值守交接和实际遗留故障。 | `NOT_RUN` |

实际准入需同候选 G-I `PASS` 和 P01 `predecessor.json` 的 `DONE` 记录及文件摘要，两者应与 P02 的制品、环境及配置摘要一致。另需批准的 `P02_ADMISSION`、`course/rehearsal` 范围授权、测试身份和实际演练窗口。目标方采集原始数据后，通过 `stageEvidence` 交给同候选的正式 runner 复核。适用项通过后签出 G-P。[P02 证据格式](../../../../../apps/learn/docs/online-stage-verification.md) · [断言实现](../../../../../apps/learn/scripts/online-stage-evidence.mjs)

已形成[生产发布单草案](./production-release-draft.md)，状态为 **`NO-GO / 演练 NOT_RUN`**。草案保存操作顺序、证据要求和待填的生产信息。待目标演练有实际结果后回填并复核。
