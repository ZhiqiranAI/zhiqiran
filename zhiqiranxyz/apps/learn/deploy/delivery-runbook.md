# L1-F08-02 本地交付判定与后续接入

> 2026-11-12 首轮部署目标改为 ECS。现有 SAE 步骤契约及启用单元说明保留为本地实现现状。ECS 主机部署、实际身份和首批关闭预览的配置待纳入候选。[ECS 测试与准入](../../../docs/admission/l1-i02-02/ecs-integration-plan.md)

本轮实现范围分析、产物清单校验、阶段门禁、陈旧候选栅栏和兼容回滚配置，入口仅计算/本地持久化，无任何Flow、ACR、SAE、GitHub网络、镜像构建/拉取/推送、真实凭据加载或DDL路径。`flow-contract.json`仍enabled=false，是待映射的步骤契约，不是可导入的原生Flow。真实门禁均NOT_RUN。

## 范围与单元

`units.json` 登记 Learn Web、Worker、转换器、www 及 Tool Web/Worker。L2/L3 按六个单元做影响与兼容性校验。Tool 使用两个独立镜像构建目标和生产入口，Learn Worker 登记当前预览和回收进程。转换器没有 DB/OSS 身份。www 沿用独立站点产物，实际目标适配留 I。 [L2-I01 隔离目标](../../../docs/admission/l2-i01/README.md)

范围输入：`candidateSha`为本地存在的完整40位提交、`event`为push/pull_request/manual、`ref`、`phase`（默认L1）、`baselines`为**该目标环境各单元最近成功发布SHA**。不要传push.before作为发布基准。脚本按每个单元分别读取`git diff --no-renames --name-only -z base candidate`，因此覆盖全部提交、删除和跨目录改名两端。某单元首次、SHA不在本地、非祖先（包括强推）、Git失败或无法判断时，只能扩大为本期全相关检查/构建；不执行fetch来补历史。目标来源本身不可确认则拒绝。

共享包、根锁/Workspace、共享认证、公共脚本、tooling和发布配置扩散到相关消费者；tool变化含learn/www，learn变化含Worker/转换器/www。未知路径保守全量。仅登记的无关项目/文件可PROVEN_UNRELATED并无部署单元。普通PR/开发分支只能检查，`publishBranch`只在main Push为真，仍不能跳过门禁。

仓库根命令：

```sh
node zhiqiranxyz/apps/learn/scripts/delivery-cli.mjs scope push-and-target-baselines.json .
node zhiqiranxyz/apps/learn/scripts/delivery-cli.mjs validate candidate-and-target.json evidence-root
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F08-02
```

前两项只产生判定JSON，不执行JSON中的命令、目标或路径。输入路径由操作者显式给出，不能把不可信PR产出的context当作目标权威。未命中不代表运行过功能检查，也不产生PASS Gate。

## 冻结清单与证据

validate输入含`manifest`和`context`。manifest记录version=1、phase、stage=I/P/RELEASE、operation=deploy/rollback、candidateSha、runId、environment、configDigest、lockDigest、expectedDeploymentDigest、contentDigest、authenticationRevision、targets、scopeDigest、affectedUnits、全运行组合artifacts及receipts。三个标记autoDDL/restoreContent/restoreGrants必须false。

每个artifact保存实际sourceSha/runId、唯一`<sha>-<run>`tag、repository、不可变sha256镜像/站点产物digest、lock/config/baseDigest、提供的接口摘要及accepts兼容矩阵、buildEvidence。未变单元必须与当前运行清单逐字段一致，允许不同SHA；有变单元必须属于候选及本次构建，拒绝把旧单元换成伪造的全平台同SHA。所有单元均须完整证据，缺脚本/无实现由相应阶段runner或注册表阻断。Node构建镜像改为显式ARG NODE_BASE，必须在I提供审核的固定摘要；未查询/捏造任何真实基础镜像摘要。本机Node版本不是Node22镜像验收。

context来自受信目标登记：环境/配置/当前发布摘要、最新候选SHA/main ref、冻结scope、fleetUnits/phaseUnits、runningArtifacts、各unitConfigs/baseDigests/targets、实际authenticationRevision、当前schema/jobs/auth/permissions摘要、单元dependencies及当前registry tag→digest观测tagDigests。本地CLI的JSON只是合成输入；I适配器必须从受保护分支、目标和注册表重新读取这些事实，不能由候选自报。测试用build/Gate文件明确是合成策略输入，不是镜像或真实Gate签认。

每项证据引用 `{file,sha256}`，文件内容绑定 id、结果、源码、产物集合、配置和环境，读取限制在证据根内。I 部署要求 G-F，P 要求 G-F/G-I，RELEASE 要求 G-F/G-I/G-P。GI/GP 绑定整个产物集合。L2 校验空库或既有库的实际目标基线，包含 `targetBaseline`、`context.baselineSchemaDigest`、目标映射和当前部署摘要。L3 校验 L2-RELEASE/DONE 的摘要与祖先关系。真实批准和观测证据须来自登记的受信来源。

## 并发、失败和实际健康

`delivery-state.mjs`是本机参考协调器：独立环境目录、mkdir排他锁、持久revision CAS、私有文件、fsync与rename；recordDesired、beginDelivery和completeDelivery分别保存意图、pending票据与结果。发布前校验当前部署摘要/最新候选/全部门禁/tag摘要，完成前再次核验，过时完成不写成功。重复同源码/阶段/操作的成功部署拒绝，阶段推广不是重建。重启保留pending；UNKNOWN不清除、不自动重试、不自动回滚。崩溃遗留锁也保持拒绝，需I通过真实发布单核对后按受审流程解决，本轮不提供强制清锁入口。

真实 post-deploy 回执绑定整个运行组合、摘要、环境、配置和完整探测。探测覆盖 SSR、同源 API、SSO、在线私有原件、Worker 租约和幂等、优雅停止、转换隔离、www 及 Tool 取回。失败记录 FAIL 并停止推广。当前仍停留在本地验证。

**本机锁不是多实例Flow/SAE锁。** I01须实现共享持久协调器/单环境并发映射、注册真实目标/单元角色、重检/探测适配和未知发布单恢复，再经实际竞态/故障验证。环境目录损坏、不可写或锁不确定均阻断，不重置发布状态。

## 兼容回滚

rollback仅RELEASE控制路径，需独立显式approval文件，绑定目标环境、当前发布摘要、回滚候选SHA、整个产物集合、配置与当前内容摘要；普通旧Push不走该路径。每个旧产物仍须有构建和阶段证据，并接受**当前**schema/jobs/auth/permissions及混合版本提供端接口；缺兼容项或不匹配即拒绝。先提供兼容提供端、再切调用端的具体顺序须在I冻结目标流程。

代码回滚继续使用当前内容、审批、授权和撤销状态，不自动DDL、初始化、清库、恢复旧教材或回退权限。回滚后仍需完整post-deploy探测才能完成；不兼容则停止，保留当前失败/未知记录，不能通过降低契约版本强行放行。实际目标SQL准备、身份/镜像构建与扫描、配置注入、跨服务混合运行、发布单/探针和回滚演练均留I/P/RELEASE。
