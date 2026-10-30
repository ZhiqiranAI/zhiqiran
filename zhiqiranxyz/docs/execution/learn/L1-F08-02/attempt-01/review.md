# L1-F08-02 范围、清单、门禁与兼容回滚

结论：`DONE / PASS_F_CONTROLLED`，F08包保持IN_PROGRESS，下一可执行L1-F08-03，9个网站Gate及课程G0—G4均NOT_RUN。仅允许范围内的本机fixture/合成输入、真实临时Git仓库、本地磁盘状态机与localhost回归；没有连接真实云、读取生产凭据、执行镜像构建/拉取/推送、Flow/SAE、外部发布或下一任务。

执行基线`70675d7359073903c6ea495890bcfb0d3c516dce`加dirty工作树；最终源摘要`21d46e958cb11da5d3ddd9f7722533aa5c3fe60687e312518f83a4d0111617b9`由[正式回执](./runner/receipt.json)保存，提交后meta再次核对相同源码/配置/锁/夹具。没有将dirty基线回执改写成最终提交SHA已执行。完整变更见[文件清单](./change-files.json)，[本地校验](./meta-checks.json)。

## 实现及证据

- `delivery-scope.mjs`在每目标每单元最近成功发布SHA与候选之间分析全部提交，而不是push.before。实际三提交Git仓库检验改名旧/新路径、www较新独立基准；首次/缺历史/非祖先/Git错误/未知路径扩大范围，只有证实无关才空集合。检查与构建/部署清单显式列出learn Web/Worker/转换器、www及未实现tool单元，不静默漏消费者。[范围结果](./policy/scope-multi.json)。
- `units.json`与`delivery-policy.mjs`保存全运行组合清单。变更单元绑定候选SHA/run/tag/digest/lock/config/不可变基础镜像摘要，未变单元保留实际运行版本；配置包括各Worker角色目标和实际认证修订。构建/阶段/探针读取独立文件字节并验摘要，缺、失败、陈旧或组合变化均拒绝。CLI仅返回ELIGIBLE_LOCAL_POLICY_ONLY，不能签发真实批准。
- 阶段门禁按GF→I、GF/GI→P、GF/GI/GP→RELEASE，F不要求云端条件，L2/L3还核对前期实际RELEASE/祖先与摘要。普通PR/非main、最新SHA或当前目标变化、可变tag与digest不一致拒绝。正式阶段原runner仍缺真实断言，不能凭本地策略结果执行I/P/RELEASE。
- `delivery-state.mjs`实际本机私有文件/fsync/rename、环境排他锁及revision CAS。pending期间新意图使旧完成拒绝，重复成功候选拒绝；未知结果持久保留，独立Node进程重开后也拒绝重试，不自动清票据。[旧候选持久拒绝](./policy/stale-state.json)、[实际独立进程重开](./policy/unknown-restart.json)。本机锁不是共享Flow/SAE协调器。
- 整个运行组合的精确健康证据满足后才提交本地PASS；API accepted/缺探针不成功，失败不改当前成功清单。[本地状态](./policy/delivery-state.json)。回滚须独立显式approval，接受当前schema/jobs/auth/permissions与混合提供端接口，保留当前内容和撤权状态，禁止DDL/教材/授权回退；实际通过完整本地begin/complete，[回滚状态](./policy/rollback-state.json)、[判定](./policy/rollback-policy.json)。这些均是合成输入状态机验收，不是实际部署或探测。
- Docker取消默认浮动Node基础标签，改为I显式提供审核的NODE_BASE；Flow版本2仍关闭，登记范围/冻结清单校验步骤及待配置项，不冒充云效原生配置。转换器仍无DB/OSS凭据，www实际站点适配留I，tool未实现保持阻断。

[交付手册](../../../../../apps/learn/deploy/delivery-runbook.md)详列输入模式、信任边界和移交；[逐项断言](./assertions.md)、[最终复核](./final-review.md)。合成Gate/build/probe文件只用于测试策略，不能作为真实放行文件或对其真实性背书。

## 测试命令与结果

仓库根：

| 命令 | 实际结果 |
| --- | --- |
| `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F08-02` | 最终类型检查、learn **325/325（43文件，0失败/跳过/todo）**、构建、**58组既有HTTP/浏览器**及www **21/21/check/build**全部exit0 |
| `node zhiqiranxyz/apps/learn/scripts/deployment-check.mjs` | PASS_STATIC_ONLY，Flow关闭，镜像未构建 |
| `node zhiqiranxyz/apps/learn/scripts/delivery-cli.mjs validate zhiqiranxyz/docs/execution/learn/L1-F08-02/attempt-01/policy/synthetic-inputs/candidate-and-target.json zhiqiranxyz/docs/execution/learn/L1-F08-02/attempt-01/policy/synthetic-inputs` | ELIGIBLE_LOCAL_POLICY_ONLY；真实Gate NOT_RUN，无外部动作 |
| 同上，将两个`synthetic-inputs`换成`rollback-inputs` | 获批兼容回滚输入通过本地策略，真实回滚未执行 |
| `node zhiqiranxyz/docs/execution/learn/L1-F08-02/attempt-01/meta-check.mjs` | 源/配置/锁/夹具、文件摘要、12新断言、真实Git范围、独立进程/状态机、既有HTTP、状态/链接及历史完整性通过 |
| `git diff --check`、`git diff --cached --check` | 通过 |

专项命令在`zhiqiranxyz/apps/learn`执行：`env -i HOME="$HOME" PATH="$PATH" LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 NODE_OPTIONS="--import=$PWD/scripts/fixture-guard.mjs" node node_modules/vitest/vitest.mjs run --config vitest.config.ts tests/delivery.test.ts`，12/12通过；另与runner联合19/19通过。325分母是313既有+12新项，58组为44既有+F07-02四组+F07-03四组+F08-01六组，没有凭本任务新增UI而虚增浏览器分母。

首次完整运行通过后，追加独立进程重开、本地回滚完成及可重复CLI输入封存，再重新完成最终全套。较早通过回执保留在[开发运行](./development-runs/earlier-scope-pass/)且仅原范围有效。一次直接Vitest命令错误地在Git根运行，报告无测试文件并exit1；纠正为应用cwd后12/12通过，不把空套件称作成功。原始日志逐字节存[压缩包](./raw-logs.tar.gz)，可读副本仅规范ANSI/控制符/行尾空白，摘要见[日志格式记录](./log-format.json)。构建保留既有chunk体积提示，不改阈值或省略检查。

## 文档、风险与后续

并行认证课程规划在本任务开始前已有5个文档脏改动。工作区保留该规划并同步本任务完成；Git提交仅基线上的本任务文档快照，见[文档输入](./document-inputs.json)和[原有文件摘要](./preexisting-worktree.json)，不将并行PRD/新增认证规划混入提交。提交文档为计划v2.3.25/技术2.1.21，114项基线中23DONE/91未开始；工作区扩展计划另有126项，不能混用两种分母。原67来源、学员版/Word/PDF及历史证据字节不改，发布权UNKNOWN和真实教学P清单NOT_RUN保留。

真实GitHub签名/受保护来源、Flow原生映射与共享持久协调、真实Node22/基础/转换镜像构建扫描、ACR/SAE目标及tag事实、www既有产物适配、真实发布单/探针和混合版本回滚仍待I/P/RELEASE；本地文件可读不等于真实Gate来源可信。未知发布结果必须查真实发布单核对，不自动清状态；已下载资料无法远程收回。没有自动审批拒绝，无额外云服务或基础设施变更。

下一项 **L1-F08-03**：汇总线下端到端和RV01—RV09的适用F切片，冻结L1候选与后续未验清单，保留无班模型但发布范围仅线下。F08整包、L1-G-F和后续工具准入均尚未授予。
