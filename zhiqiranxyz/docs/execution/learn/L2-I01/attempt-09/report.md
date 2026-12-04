# I01-03 私有试用交接

2026-11-29，北京时间。执行人 Codex。最终候选为 `806971bfd16edff268c232140d37dbd8db893a47`，目标为开发 ECS `i-uf6i1vsrq19akrpa10el`、RDS `pgm-uf6hs61s4ln82yw1` 的 `zhiqiranxyztest`。沿用本次单节测试范围及 24 小时窗口的保守截止时间 2026-11-30 09:48:09。正式 I01-03 **BLOCKED**。[机器可读回执](./receipt.json)

## 实际完成

| 验证项 | 结果 | 证据 |
| --- | --- | --- |
| 课程和 Tool 代码 | PR #8 已合并。私有试用按单节草稿摘要、指定学员、指定导师与有效期校验，审批走独立原件审核。真实模式 Tool 登录页接入已有服务端 303 回跳。私有学习功能回归覆盖指定身份、第三方拒绝、续学、到期及原件批准的前置条件。 | [PR #8](https://github.com/ZhiqiranAI/zhiqiran/pull/8) |
| 同 SHA G-F | main 托管 F08 **961/961**，命令 **24/24**，回执、断言和候选摘要逐项复算。前两次本地全量执行因 WWW 共享包缺失失败，安装锁定依赖后，本地第三次 **961/961**、**24/24**。历史比较 950。 | [G-F](./main-806971b-g-f.json) · [主分支运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46217145327) |
| I01 构建前准入 | 从最终 SHA 干净检出的 `apps/learn` 执行 `node scripts/verify.mjs I --task L2-I01-03 --validate-only --admission "$I01_ADMISSION"`，实际退出 0，输出 `ADMISSION_VALIDATED_NOT_RUN`。 | [准入原始日志](../../../../../../.artifacts/i01-03-20261129/next/prebuild-admission.log) |
| 数据库 | `pg_dump --schema-only --format=custom` 已生成架构快照，并用 `pg_restore --list` 回查。仅在 `zhiqiranxyztest` 事务应用 SQL055，退出 0。确认 SQL054/055 存在、TLS 1.3、Learn Web 运行角色无表级访问。两名独立身份各自在课程管理或原件审核范围生效，已创建课程壳。 | [迁移前](../../../../../../.artifacts/i01-03-20261129/next/target-baseline.json) · [迁移回执](../../../../../../.artifacts/i01-03-20261129/next/migrate-receipt.json) · [迁移后](../../../../../../.artifacts/i01-03-20261129/next/target-after-055.json) · [角色配置](../../../../../../.artifacts/i01-03-20261129/next/roles-receipt.json) |
| 私有材料 | 第三节三项关联媒体在开发 OSS 私有前缀写入、签名读回，逐字节核对 **3/3**。原合成 PDF 沿用上次已验证私有对象。单节草稿的公开清单为空。 | [三项媒体](../../../../../../.artifacts/i01-03-20261129/next/oss-media-receipt.json) · [单节草稿](../../../../../../.artifacts/i01-03-20261129/next/third-lesson-review-ready.json) · [原件存储回执](../attempt-08/receipt.json) |
| 私有镜像制品 | 同 SHA 六镜像构建完成，提交给固定发布流程。运行键 `46217145327-1` 的私有 OSS 清单与 GitHub Actions 原始制品清单逐字节一致。OCI 归档及 70 份 SQL 输入的摘要均已登记。 | [期望指针](../../../../../../.artifacts/i01-03-20261129/next/main-desired-readback.json) · [私有 OSS 清单](../../../../../../.artifacts/i01-03-20261129/next/manifest-on-oss.json) · [GitHub 清单回执](../../../../../../.artifacts/i01-03-20261129/next/main-oci-range-receipt.json) |

## 阻断与下次复核

自动审批拒绝在开发 ECS 写入新候选的已批准 SQL 摘要，判定现有授权仅绑定 `8d6f666`。随后补齐了新候选的实际私有 OSS 指针、逐字节匹配的清单、同 SHA G-F 和已执行迁移记录，审批仍拒绝。首次自动交付调用退出 1，ECS 只读回查显示当前版本为 `8d6f666`、旧 SQL 标记仍在、无挂起部署。第三节匿名访问实际返回 404，证书校验正常。[交付失败日志](../../../../../../.artifacts/i01-03-20261129/next/main-deploy-initial-failed.log) · [ECS 只读回查](../../../../../../.artifacts/i01-03-20261129/next/i01-03-read-blocked-state-readback.json)

草稿导入、指定学员权益、导师指派、应用原件审批、Tool 目标 303、GET/HEAD/Range、撤权、续学和导师反馈均为 **NOT_RUN**。正式 runner 的目标断言 **0/3**，无正式 runner 退出码。

由用户明确授权将这台开发 ECS 切换到 `806971bfd16edff268c232140d37dbd8db893a47` 并登记 SQL 输入摘要 `9283d614991b1877b7c048275818051fec8593b19deda75947ca47003f197298` 后，执行人复核实际部署与配置，导入第三节，实测私有权益、原件审批和撤权及学习闭环。持续关闭样课公共访问。
