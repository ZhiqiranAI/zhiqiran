# SAE 文档转换能力探针

> 2026-11-12 首批调整后，D1-0 为 `DEFERRED / NOT_RUN`。构建包和探针留作上线后按需评估时的输入。[首批验收边界](../../../release/first-batch.md#l1-document-scope)

2026-11-12。方案已选定，探针源码和五份固定输入已准备。镜像构建和上海 SAE 实测均为 `NOT_RUN`。本轮已固定 Linux AMD64 基础镜像清单摘要并生成构建包。实际阻塞为 Cloud Shell 缺可用 Docker daemon、无特权 daemon 无法挂载 `/proc`，以及尚未确认可供 SAE 拉取的上海私有镜像仓库。[构建回执](../../../execution/learn/L1-I02-02/attempt-14/report.md)

D1-0 采用独立 SAE 一次性 Job，以非 root UID 65532 启动专用镜像，转换器直接在 Job 容器里运行。Job 以镜像内的合成样本为输入，临时文件留在容器内，输出仅为结构化诊断日志。SAE 官方支持从镜像创建一次性 Job。账号是否已开通 SAE Job 与所需服务关联角色仍待核对。[SAE 任务模板](https://help.aliyun.com/zh/sae/job-template-management-2-0)

现有 Linux 转换路径调用内层 Docker。当前应用镜像缺少 CLI、daemon 和已加载的转换镜像。SAE Sidecar 支持独立命令、资源上限和共享临时卷，官方文档没有提供本场景所需的独立出站与凭据隔离证明。因此探针采用独立 Job。若以后需要把真实业务文件交给转换 Job，应另行验证每文档的输入输出传递、读写边界和父端鉴权。[SAE Sidecar](https://help.aliyun.com/zh/sae/add-a-sidecar-container/)

## 构建与提交参数

从仓库根目录执行以下命令，输出目录必须不存在。

```sh
python3 zhiqiranxyz/docs/admission/l1-i02-02/d1-0/prepare-context.py /private/tmp/rv07-sae-probe-context
docker build --platform linux/amd64 \
  --build-arg "CONVERTER_BASE=debian@sha256:<已核对的基础镜像摘要>" \
  -t rv07-sae-probe /private/tmp/rv07-sae-probe-context
```

构建后记录架构、基础镜像摘要、Poppler、LibreOffice、Python、libseccomp 包版本和产出镜像摘要。若控制台只接收 tag，使用专用不可改写 tag，并在部署前后回读其 digest 与 Job 实际拉取的 digest。

| 参数 | 拟用值 |
| --- | --- |
| 区域与执行方式 | 上海 `cn-shanghai`，独立命名空间，一次性 Job，单实例，单次触发，失败重试 0 |
| 实例资源 | 1 vCPU、2 GiB 起，外层最长 3 分钟。以控制台支持的规格及截止时间冻结 |
| 身份 | 不绑定业务 RAM/RRSA 角色。镜像拉取使用平台已有、仅用于镜像仓库的身份。作业内检查凭据环境、已知令牌挂载、运行时 socket 和有效 capabilities |
| 网络 | 拟用独立安全组及无公网 IP、无 NAT 的执行路径。控制面触发方式、有效出站和所需平台基础设施规则在目标核对后冻结 |
| 数据 | 仅镜像内五份固定样本。无 NAS、业务配置、RDS 或 OSS 资源 |
| 成本与退出 | 记录报价、实际窗口、费用上限、任务模板及镜像清理范围。容器退出或超时后检查 Job 终态与活动实例数，保存脱敏日志 |

镜像入口使用 libseccomp 约束探针和子进程，只允许容器内 Unix 域 socket，保留 LibreOffice 初始化所需的本地 IPC。子进程验证 IPv4、IPv6 和 netlink socket 返回 EPERM，且本地 Unix socket 能创建。Job 须独立运行，执行前确认无共享 IPC、外部 socket 挂载或转发服务。探针还检查 no-new-privileges，限制进程数、文件尺寸、地址空间和 CPU 时间，清理每个样本的临时目录，用超时对照验证子进程组回收。目标内核是否允许非特权加载、LibreOffice 是否能完成转换，仍待实测。[LibreOffice IPC 启动源码](https://github.com/LibreOffice/core/blob/master/desktop/source/app/officeipcthread.cxx) · [libseccomp Python 实现](https://github.com/seccomp/libseccomp/blob/main/src/python/seccomp.pyx)

## 通过条件

Job 日志应记录 PDF 和 DOCX 各两页、PNG 签名和尺寸有效、三个异常输入拒绝、子进程网络 socket 拒绝、本地 IPC 可用、超时回收与最终 `D1_0_PROBE_PASS`。同时回读目标 UID、镜像摘要、实例退出、无业务身份和部署网络配置。任一关键项失败时，保留阶段和短错误码，停止进入 RV07 云业务验证。只有在获得具体证据后才评估运行条件变更。

当前探针针对固定合成输入。真实文件转换接入前，仍需验证任务间文件隔离、允许的写路径、文件格式前置验证及结果传递。单次 Job 的成功不等于预览、文件审批或真实业务链路通过。
