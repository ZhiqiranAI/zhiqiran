# L2-G-P 开发验收签收

2026-12-06（北京时间），候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d` 的 **L2-G-P 已签发 PASS**。本次核对新签同 SHA G-I、同 SHA G-F、六制品和开发运行摘要。P01、P02 依据用户人工签收结项。阿里云基础服务沿用用户人工签收 PASS。[签收回执](L2-G-P.json) · [证据索引](evidence-index.json)

| 前置 | 判定 | 原始证据 |
| --- | --- | --- |
| G-F | 同 SHA，941/941 | [功能验收签收](../../L2-G-F/signed-f1d356a-20261205/gate.json) |
| G-I | 同 SHA，I01 7/7，I02-01、I02-02、I02-03 各 1/1 | [开发集成签收](../../L2-G-I/signed-f1d356a-20261206/L2-G-I.json) |
| P01 | 用户人工 PASS。本轮按用户指示引用原 `5e90486` 签收，历史 runner 为 `FAIL_P` 1/2 | [人工签收原件](../../L2-P01/manual-pass-5e90486-20261205/receipt.json) |
| P02 | 同候选项目任务人工 PASS。历史 runner 为 `5e90486` 的 `FAIL_P` 1/2，本候选此前的 P02 定向验收为 `BLOCKED_NOT_RUN` | [人工签收原件](../../L2-P02/manual-pass-f1d356a-20261205/receipt.json) |

## 制品与运行摘要

六个 `linux/amd64` 制品的源码 SHA、镜像 ID 和归档 OCI manifest 摘要已逐一对齐，中央 Auth 为 `0.1.0`。整包 SHA-256 为 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be`。私有 OSS 原登记覆盖清单、镜像回执和校验和三份元数据，整包原件置于开发 ECS 私有制品路径。[制品原件](../fleet-f1d356a-20261205/image-readback.json) · [私有 OSS 登记](../fleet-f1d356a-20261205/oss-registration.json)

从 I01 原始对象复算配置摘要 `6bf1d766f278b742c32aaf3300243d822b36d83663be498c4efd5ab71edfc0d2` 与环境摘要 `1561a014072eae2a8f8e41838491a27ded67083fdccf37e82f09ab417f572f71`，与新签 G-I 一致。开发实跑的八个进程镜像和挂载一致，七个非 Auth 进程的有效配置及环境摘要一致。Auth 的临时隔离签名密钥造成的摘要差异沿用原始运行读回。I02-03 已按演练基线回退，四个 HTTPS 入口均为 200。[运行读回](../../L2-I02/recovery-f1d356a-20261206/startup.json) · [恢复读回](../../L2-I02/recovery-f1d356a-20261206/restoration.log)

## 待办

本次 G-P 签收所需证据和授权已齐。后续 `L2-RELEASE` 仍缺同候选通过演练的发布手册摘要，以及生产变更批准和正式目标执行输入。本轮只在原工作区 `main` 核对归档，P01、P02 未补跑，无云操作、推送或发布。
