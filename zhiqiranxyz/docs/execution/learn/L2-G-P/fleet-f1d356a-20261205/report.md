# f1d356a 六制品重建与登记

2026-12-05（北京时间），候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d` 在原上海 G 区开发 ECS 完成重建，续建任务退出 0。**六制品 6/6** 均通过源码标签、`linux/amd64`、镜像 ID 和归档 OCI manifest 摘要核对。整包为 **443,883,888 字节**，SHA-256 为 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be`。中央 Auth 为 **0.1.0**，源码树为 `47d86820d3a7e9bc6ff134fff90616f4c08d01fd`。[终态输出](completed-build.stdout) · [机器可读镜像回执](image-readback.json)

## 原构建与续建

19:24 启动的原构建最后于 19:34:32 写入日志，停在 Learn 依赖安装。原任务无退出码，查询时已无运行单元，21:22:27 出现后续开机记录，具体中断原因未确认。第一轮重建达到磁盘保护阈值，退出 143。续建核对并复用已产出的 Learn、WWW，分阶段回收私用 BuildKit 缓存，完成其余四件。原构建日志末次读回复核仍为原摘要。[原中断记录](original-build-diagnosis.stdout) · [重建磁盘保护记录](disk-guard-stop.stdout) · [最终运行读回](running-binding.stdout)

## 制品身份与登记

| 单元 | 镜像 ID | 归档 OCI manifest 不可变摘要 |
| --- | --- | --- |
| learn | `sha256:62fa3626eb3a5ab2f19b4dad61dba71d65ce06f905e50ea5f094e385afc8dfd7` | `sha256:d7fd1e8018ed94c22d0fa3dba3c57caabce9ac8caf67674df78ec3e103d14bf1` |
| www | `sha256:218a2e27dfadd2a051210b229dc2b16cc6f3cabd4e82d642f7d751ca752d3eb8` | `sha256:b2cc8fef99efd3b6ac9989b9df3a108a4b8b2a3383cbd2c28ae172f17f3a2057` |
| auth | `sha256:a3b6b75466c9bf5119329f3661c3ce2d6abb1e9ace2cf6fbb7d977ef8ddbb2ab` | `sha256:77f666f518bbdc8877c7776aa2f1ba748fa0b5696bca3b9c25aa4811aa792ace` |
| converter | `sha256:a9bab4f88a91b7068d07be18fe29a0512044406a87a39ec052d8f8a98a3f5ff9` | `sha256:2f15901f6ac585644bd8434f016ba7c7160f6d33310de0c5bfe910af16fc4a58` |
| tool-web | `sha256:8539880096b0b54c336295b27324e5d63205b03be8b4fb4e59af168121131e36` | `sha256:e5783839a1f0bc12b83d112053429eb31c33642d4a6f0cca7a34f4353b827368` |
| tool-worker | `sha256:b609d4f63570fb4f6dd40dd685054bb9a99e77ef5fc60e66fa4bbd460dffcee2` | `sha256:0c8a6a94730fd4d255df531934a2dfdc0b16bfd116720ea32e59382d712cf67e` |

整包原件保存在 ECS 私有摘要路径 `/srv/zhiqiran/.build-input-001a9023-20261201/artifacts/f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d/846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be/images.tar.gz`。清单、镜像回执、校验和已登记到私有 OSS 制品前缀，ACL 为 private，读回逐字节相符 **3/3**。回执同时保存 BuildKit 导出摘要。[清单](manifest.json) · [私有登记回执](oss-registration.json) · [ECS 原件校验和](ECS-SHA256SUMS)

## G-I 与运行摘要的缺项

| 缺项 | 证据及需补授权 |
| --- | --- |
| 同 SHA 运行摘要 | 开发实例仍运行 `001a9023` 的 8 个服务，无待切换指针。需批准 `f1d356a` 的 I 阶段执行窗口、操作者、开发目标受限启动和回退及 Worker 停切。在批准后从实际运行实例取得镜像组合、有效配置与环境摘要。[运行原件](running-binding.stdout) |
| 同 SHA I01、I02 与 G-I | 需 I01 正式回执，以及 I02-01 课程与 PDF、I02-02 两工具质量、I02-03 撤权和恢复的正式证据。补齐指定测试身份与会话、临时权益、私有样本和 PDF 批准及恢复、模型用例和引擎切换等实际操作授权。涉及真实模型的任务需分别批准供应商、区域、价版、正常派发、原生重试、人工重试和金额上限。正式 G-I 绑定本候选与制品、配置和环境摘要。[同 SHA G-F](../../L2-G-F/signed-f1d356a-20261205/gate.json) · [旧候选 G-I](../../L2-G-I/signed-5e90486-20261205/L2-G-I.json) |

G-P 仍为 `BLOCKED`。P01 和 P02 引用人工签收，两项未补跑。阿里云基础服务沿用用户人工通过。候选未部署，模型派发 0，未发布。[签发状态](stage-readiness.json) · [P01 人工签收](../../L2-P01/manual-pass-5e90486-20261205/receipt.json) · [P02 人工签收](../../L2-P02/manual-pass-f1d356a-20261205/receipt.json)
