# RV07 目标环境准入清单

> 2026-11-12 首批调整后，D1-0 与 D1 均为后置专项。以下为恢复在线转换时的目标环境准备参考。[首批验收边界](../../release/first-batch.md#l1-document-scope)

2026-11-12。D1-0 已选用独立 SAE 一次性 Job，探针构建上下文已准备。目标镜像与 SAE 运行仍为 `NOT_RUN`。上海 RV07 业务 D1 为 `BLOCKED_ENVIRONMENT / NOT_RUN`。上海 Cloud Shell 已连接，但现有 Docker daemon 不可用，无特权启动被拒绝挂载 `/proc`。上海 SAE 控制面只读核验通过，私有镜像仓库待落实。[D1-0 方案及探针](./d1-0/README.md) · 本轮构建前置证据（归档 `../../execution/learn/L1-I02-02/attempt-14/evidence/d1-0-environment.json`）

## 固定目标和待核对项

| 项目 | 准备值/已知证据 | 执行前要求 |
| --- | --- | --- |
| 地域与资源 | 上海 `cn-shanghai`；RDS 实例，资源标识见本地拓扑记录；OSS 私有桶 `zhiqiranxyz` | 只进入新的临时库/固定键，不读写正式或开发业务表 |
| 网络候选 | 历史 VPC 和 vSwitch，资源标识见本地拓扑记录 | 当前状态尚未实查，不能将历史记录当作现行准入；核对 RDS 私网端点、CA 和主机名匹配、路由、白名单及必要出站 |
| 旧安全组 | `learn-i01-probe`，资源标识见本地拓扑记录，历史仅有 STS/OSS HTTPS 与 DNS 出站 | 不自动复用或改动。历史规则没有给本诊断证明 RDS 5432 出站可用；只形成新的精确规则差异，再绑定执行范围 |
| SAE | 拟隔离命名空间 `learni0202diag`，Web/转换父端分别独立应用，各最多一个实例；没有公网入口、EIP、自动扩容 | 当前 appId、实际服务账号、资源规格、可信身份及运行镜像摘要为空；不得借用旧 I01 读探针扩大权限 |
| 数据库 | 拟 `learn_i0202_diag`；owner/web/conversion 三个临时登录，复用对应 NOLOGIN 运行角色的函数权限 | 先核验无同名对象与隔离，冻结 provision/initialize/seed/cleanup/reconcile SQL；无需 ZIP、文档生成或回收权限 |
| 对象 | 拟 `learn/i02/l1-i02-02-diag/` 的 `source.pdf`、`source.docx`、`overpage.pdf`、`encrypted.pdf`、`invalid.pdf` 五个固定输入 | 管理操作身份精确上传/回读/清理；转换身份仅精确 GetObject；Web 不取得原件权限。不得给整桶/通配前缀权限 |
| 时间/成本 | 拟 60 分钟，准备预算 20 分钟，诊断最多 20 分钟，至少 20 分钟清理 | 准入时绑定实际起止、冻结资源规格及费用上限；准备不足则不启动。当前无新的运行时窗或费用授权记录 |

历史定位来源：[I01 网络和探针记录](../l1-i01/formal-preparation/console-readonly-review.md)。原 A 批审批明确不包含 SAE、ECS、镜像或部署；原到期窗口不适用于此 D1。[历史 A/B/C 范围](./final-approval.md)

## D1-B01：先证明目标转换运行方式

静态核对 `c89cd5f` 发现 Linux 的 `convertDocument` 会调用 `runContainerNative`，后者执行 `/usr/bin/docker run`，要求本机已加载固定 digest 的转换镜像，并使用无网络、只读根文件系统、资源限制和任务目录挂载。当前应用 Dockerfile 仅额外安装 PostgreSQL 客户端，没有安装 Docker CLI，也没有配置 daemon/socket；独立 Converter.Dockerfile 只是转换器镜像定义，不能证明父端可以在 SAE 内启动它。

这是一项**已确认的部署配置缺口、尚未验证的目标平台运行能力**，不是历史本机至云失败的根因。官方关于[SAE 运行镜像](https://help.aliyun.com/zh/sae/how-to-run-images-in-sae-1)的说明不能单独证明应用容器内可以再次启动 Docker。D1-0 方案采用一次性 Job 启动专用镜像，容器内直接转换固定样本，由 libseccomp 限制子进程网络。当前待构建目标镜像和验证目标内核、文档转换及容器清理。

执行顺序必须先增加 D1-0：在获准的目标隔离环境中，用固定本地 PDF/DOCX、无 DB/OSS 凭据，验证实际转换启动方式、无外连/元数据访问、资源上限、临时目录和进程清理。D1-0 不通过则不创建 RV07 业务测试库或申请业务 STS，不用已有 PNG 假装转换通过，也不通过开放宿主机 Docker socket 或取消隔离绕过。

若平台无法满足当前内层容器调用方式，先形成独立转换服务/任务沙箱的明确适配方案，或另行评估受控预生成预览。不得直接扩展到 ECS、ACK/ACS 等新资源，或把 Linux 中直接 exec 且含凭据的进程作为等价方案。选定方案后修改实现、定向验证和重新冻结候选；不在此轮文档中预签通过。

## 其余关闭条件

1. **D1-B02 镜像：** 固定 Node/Linux 架构、应用/转换镜像 digest、已验证的启动方式、依赖与输入摘要，记录构建来源；当前 `NOT_BUILT`。
2. **D1-B03 网络身份：** 只读核对网络/证书/SAE 服务身份及既有资源，形成精确变更单。当前 `NOT_VERIFIED`。
3. **D1-B04 取证：** D0 已验证 SQLSTATE/取消原因和 HTTP 结果关联；目标仍需连接/池等待、源流结束、租约预算、独立进程退出/沙箱及服务端日志关联。当前 `PARTIAL_LOCAL_ONLY`。
4. **D1-B05 真实入口：** D1 业务入口待目标验证。N-B/N-C 已在独立候选登记选择、前置和最小资源范围，实际前置与时窗仍待落实。[独立切片准入](./independent-slices.md)
5. **D1-B06 执行单：** 上述就绪后生成具体资源/镜像/SQL/键/身份/清理摘要及实际时窗，完成该范围准入。当前 `NOT_READY`；现阶段不请求批准一个仍缺镜像和运行方案的部署包。

N-B（RV03→RV05）与 N-C（RV08→RV09→RV06）无需等待 D1-B01 转换能力，但各自仍须落实真实前置、资源范围和实际时窗。N-C 的连接重建只覆盖连接生命周期，真实独立 Worker 重启另列；不能由本机通过取消这项义务。
