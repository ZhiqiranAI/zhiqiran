# L2-P02 开发环境发布演练执行单

本轮目标为上海 G 区开发 ECS、既有 `zhiqiranxyztest` 与私有 OSS。使用 `target-binding.json` 的六制品和中央 Auth，按受控云助手入口执行。先补齐 `authorization-pending.json` 中的批准，批准正文绑定本执行单字节、课程角色、SQL 计划和内容摘要。所有角色凭据沿原受控交接。

## 准入和执行

在干净候选 `apps/learn` 运行下列预检，保留完整 SHA、准入文件 SHA-256、退出码和结果。退出 0 且结果为 `ADMISSION_VALIDATED_NOT_RUN` 后开始执行。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P02 --admission "$P02_ADMISSION" --validate-only
```

| 顺序 | 实际操作和取证 |
| --- | --- |
| `backup-drain` | 固定当前制品、运行指针、进程配置、发布及权益范围。将数据库与必要的私有对象快照写入批准的私有恢复位置，记录备份与恢复点。暂停旧 Worker 领取，核对已知在途终态和旧租约为 0。 |
| `forward-sql` | 在受限身份下只读核对已应用 SQL、schema、ACL 及实际迁移登记。基线一致时保存空计划、迁移记录号和前后摘要。发现未应用的 SQL 或未知提交状态时暂停，登记实际差异。 |
| `restricted-start` | 锁定单环境，使用原受控制品与 Compose 入口受限启动。逐一读回六个部署逻辑单元、中央 Auth、实际进程、权限、健康以及候选、制品、配置、环境摘要。 |
| `smoke` | 对启动后的实际运行组合执行十项冒烟。工作坊与资料问答各提交一项单模型运行，核对结果可回取及供应商账本。收款、模拟支付和 ADP 的关闭从服务端取证。 |
| `open-workshop` | 将两个工具临时限制在批准的测试席位内，先开放提示词工作坊，回读批准席位与隔离账号的状态。 |
| `open-document-qa` | 再开放资料问答实验台，回读批准席位与隔离账号的状态。 |
| `content-and-handoff` | 归档课程、原件、受众、开放期限和发布状态摘要。回读告警入口，登记当班、替补和回退责任人。 |
| 兼容回退 | 停止新 Worker 领取并核清在途状态。使用已回读的原指针及配置，按依赖顺序还原兼容组合，保持删除、撤权及旧作业围栏。记录回退 ID、时间和真实组合，复跑十项冒烟。 |
| 收尾 | 撤销临时试读、审批、测试权益和会话。恢复 collector、工具配额、配置和既有发布指针，复核实际恢复的进程、目标状态及模型账本。 |

### 课程回归

用 `prompt-basics.what-is-a-prompt` 验证游客读 Markdown。对 `prompt-basics.rewrite-a-prompt` 验证游客及无权益账号均为 404、独立获权学员为 200，并从第二会话续学。完成学员提交、独立导师反馈、实际到期复测、改换情境后的迁移实践及成果对照。本人导出 ZIP 并核对字节与内容，另一账号拒绝。样本 PDF 保存已批 GET 200、HEAD 200、Range 206 的请求、字节和摘要，确认越权拒绝、换源使审批失效、重批可读和最终撤权拒绝。

### 两轮冒烟及账本

每轮各记录 `https-sso-logout`、`course-roles`、`private-original`、`personal-export`、`workers-converter`、`prompt-workshop`、`document-qa`、`retired-paths`、`adp-closed`、`payments-closed` 十项。每项附实际请求、操作者、时刻和原件摘要。两工具各轮使用不同 run ID，记录请求 ID、供应商回执、Token、正常派发、原生重试、人工重试、费用和未决状态。到达额度、窗口截止、摘要不符、旧租约非零或围栏失效时，停止继续推广并按获准动作恢复。

### 正式回执

为 `course` 和 `rehearsal` 分别写入授权范围内的实际观测、来源和 SHA-256，在同一干净候选运行正式入口。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P02 --admission "$P02_ADMISSION"
```

归档两组断言的原始输出、退出码、实际分母、交付步骤、回退前后冒烟、费用账本和收尾结果。取得 `PASS_P` 2/2 后提交发布阶段复核。生产工单和放行继续单列。
