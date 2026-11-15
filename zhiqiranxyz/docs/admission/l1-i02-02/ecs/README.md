# 首批 ECS 候选与部署准入历史

现行安排为暂停 ECS 专项，后续购置目标主机后直接使用。以下保留 `170ea10` 候选及历史准备结果。[目标部署安排](../ecs-integration-plan.md)

2026-11-12。隔离候选 `170ea10` 基于 `1822acc`。候选加入 Web、ZIP Worker、回收三进程的 Compose、短期 STS 文件读取、关闭文件预览的 UI/服务端/Worker 开关。上海 RDS 已只读核对为运行中，目标 ECS 优先使用同 VPC。最终交换机、安全组、RDS 私网 TLS 域名与 CA 仍须按实际候选确认。候选补丁（归档 `./170ea10.patch`） · 开机准入草案（归档 `./admission-template.json`） · RDS 网络只读回执（归档 `../ecs-rds-topology.json`）

本机已通过 14 项相关测试、类型检查、Web 与 Worker fixture 构建、Compose 静态检查。Learn 全量为 328 通过、10 失败、42 跳过，另有转换套件加载失败。原生文档用例遇到外层沙箱禁止 `/bin/ps`。原 N-B/N-C 准入测试的两条失败由旧冻结清单中的运行时与预览 Worker 文件摘要变化触发，原 `1822acc` 的两项通过。旧证据原样保留，ECS 候选需要单独登记受影响范围及同 SHA F Gate。

状态为 `DRAFT_NOT_ADMITTED`。开机前须落实候选 F Gate、实际 Linux 镜像与兼容回退 digest、私有 ACR/Flow 主机部署、宿主机 STS 签发与容器 IMDS 拒绝、真实 HTTPS/SSO 测试入口，以及有预算和清理截止的时窗。Compose 按容器隔离凭据挂载，三个服务因共享归档权限使用相同的数值 UID。须在 ECS 上实测跨进程凭据读取拒绝、自动续签及各身份的对象权限。[部署与退出步骤](../ecs-integration-plan.md#ecs-execution)

2026-11-12 复核。干净工作树上的 `L1-F08` 正式入口对 `170ea10` 完成检查。类型检查通过，全量测试 378 通过、2 失败。两条失败均为 `I0202_PLAN_FILE`，历史准入清单中运行时和预览 Worker 的摘要与 ECS 候选不同。未签发通过的 F Gate。下一候选须使用明确绑定的 ECS 准入清单，并按新 SHA 复验。正式 F 回执（归档 `./170ea10-f-receipt.json`） · 测试结果（归档 `./170ea10-f-result.json`）

已冻结 `170ea10` 的源码包与 Node 22 Linux amd64 基础镜像摘要，并准备可在 Linux Docker Buildx 上运行的 OCI 构建入口。本机 Buildx 不可用，临时 Linux 构建器下载未完成，当前尚无候选镜像 digest。构建结果（归档 `./build-result.json`）上海 ACR 企业实例只读查询返回 0，私有仓库尚未确认。ECS 宿主机签发器和定时器已准备，本地模拟验证了三角色分别签发、刷新写入和错误签发身份拒绝。实际 IMDSv2 签发、续签及对象权限仍待 ECS 联调。构建输入（归档 `./build-inputs.json`） · OCI 构建入口（归档 `./build-oci.sh`） · 宿主机签发材料（归档 `./issuer/README.md`）

历史候选维持 `DRAFT_NOT_ADMITTED`。目标主机部署前仍需同候选 F Gate 通过、实际镜像和兼容回退 digest、私有部署路径及联调时窗。
