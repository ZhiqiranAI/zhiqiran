# L2-I01-03 开发目标执行回执

2026-11-29，北京时间。执行人 Codex，授权方为项目用户。候选为 `806971bfd16edff268c232140d37dbd8db893a47`。目标为开发 ECS `i-uf6i1vsrq19akrpa10el` 和 RDS `pgm-uf6hs61s4ln82yw1` 的既有测试库 `zhiqiranxyztest`。本次授权窗口按北京时间 2026-11-30 09:48:09 截止。开发目标业务验收 **PASS**，仓库正式 runner **BLOCKED**。[机器可读回执](./receipt.json)

## 目标与交付

| 项目 | 实际结果 | 证据 |
| --- | --- | --- |
| 同 SHA G-F | 托管 F08 测试 **961/961**、命令 **24/24**。950 为历史比较。 | [同 SHA 回执](../attempt-09/main-806971b-g-f.json) · [Actions 原始运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46217145327) |
| ECS 交付 | 私有 OSS 发布键 `46217145327-1`。加载镜像身份 **6/6**、同 SHA 运行单元 **8/8**、开发冒烟 **13/13**。四个 HTTPS 服务均返回 200，Tool 登录返回 303 并转向指定 Auth 域名。模拟支付 API 返回 404，ADP 学员入口返回 403。 | [交付原始回执](../../../../../../.artifacts/i01-03-20261129/next/i01-03-confirmed-deploy-readback.json) · [部署后回查](../../../../../../.artifacts/i01-03-20261129/next/i01-03-confirmed-readiness-output.log) |
| 迁移登记 | 既有测试库 SQL055 及低权限核查见前一回执。本次只登记 ECS 的 70 份 SQL 输入摘要，登记退出 0。 | [迁移验证](../attempt-09/report.md) · [登记原始回执](../../../../../../.artifacts/i01-03-20261129/next/i01-03-confirmed-approve-sql-readback.json) |
| 运行配置及制品 | OSS 镜像归档摘要 `801031ea12fdbb2b0eca8f374d09269eb4d75b4e0a4cc4aacc41183a5d9c53d1`，发布清单摘要 `69c73b9b45b836dd2c3c425311f6d51734fcf8e7c055824e4c4ca65f94402d12`，70 份 SQL 摘要 `9283d614991b1877b7c048275818051fec8593b19deda75947ca47003f197298`。机器回执记录配置文件及环境计划摘要。 | [OSS 发布清单](../../../../../../.artifacts/i01-03-20261129/next/manifest-on-oss.json) · [ECS 实际运行组合](../../../../../../.artifacts/i01-03-20261129/next/deployed-same-sha.json) |

## 同 SHA 目标实测

| 验证项 | 实际结果 | 证据 |
| --- | --- | --- |
| 第三节权限 | 学员与指定导师均返回 200 并读到课节，只有学员有续学权益。审核账号访问课节返回 404。匿名目录和课节的 SSR、API 共 **4/4** 返回 404，其他两节对学员返回 404，第三节结账入口返回 404。发布状态为 `trial`。 | [权益事务](../../../../../../.artifacts/i01-03-20261129/next/bind-receipt.json) · [私有发布](../../../../../../.artifacts/i01-03-20261129/next/publication-api-receipt.json) · [匿名入口](../../../../../../.artifacts/i01-03-20261129/next/i01-03-ecs-anonymous-scope-output.log) |
| 原件审批 | 审批前学员下载返回 403。指定独立审核人复用已渲染请求，通过应用读取 **2/2** 张 PNG 预览，登记下载审批成功。 | [审批前及审核操作](../../../../../../.artifacts/i01-03-20261129/next/i01-03-original-review-replay-output.log) · [脱敏审批回执](../../../../../../.artifacts/i01-03-20261129/next/original-approval-api-receipt.json) |
| 原件与拒绝 | 学员 GET 200，16301 字节完整摘要相符。HEAD 200，长度相符且空响应体。Range 206，`bytes 0-7/16301` 且首 8 字节与原件一致。响应带 `no-store`。导师 403、匿名 401。 | [开发运行原始观测](../../../../../../.artifacts/i01-03-20261129/next/i01-03-approved-graph-refresh-output.log) · [冻结原件探针](../../../../../../.artifacts/i01-03-20261129/next/frozen-assertions-final.json) |
| 撤权 | 独立审核人撤销本次原件审批。重新校验课节先修图后，学员旧地址 GET、HEAD、Range 仍为 **3/3** 返回 403，学员课节回到 `ready`。最终只读回查显示活跃原件审批为 0。 | [撤权结果](../../../../../../.artifacts/i01-03-20261129/next/revocation-api-receipt.json) · [校验后复测](../../../../../../.artifacts/i01-03-20261129/next/post-revocation-verification.json) · [数据库回查](../../../../../../.artifacts/i01-03-20261129/next/trial-state-final.json) |
| 续学和导师反馈 | 学员保存位置 650 毫秒、版本 1，重新登录后读回同一位置。学员提交任务，指定导师反馈为 `mentor_confirmed`，学员可以读到公开反馈。验证了导师内部备注对学员不可见。 | [学习闭环原始观测](../../../../../../.artifacts/i01-03-20261129/next/i01-03-business-after-revoke-output.log) · [业务回执](../../../../../../.artifacts/i01-03-20261129/next/business-exercise-api-receipt.json) |
| 冻结探针 | 从同 SHA 提取 `tests/integration/probes.ts`，在目标隔离认证中直接执行，HTTPS、原件、双身份 SSO 与指定会话注销 **3/3**。含两个辅助步骤共 **5/5**，退出 0。清理验证确认日常开发认证及运行指针正常。 | [冻结探针原始回执](../../../../../../.artifacts/i01-03-20261129/next/i01-03-frozen-probes-v3-readback.json) · [清理解码回执](../../../../../../.artifacts/i01-03-20261129/next/i01-03-frozen-probes-v3-output.log) |

首次发布因 `REVIEW_POLICY_REQUIRED` 返回 409。随后一次管理列表读取返回 503，一次导师策略请求因缺日历字段返回 400。使用同 SHA 应用接口补齐导师策略后发布成功。文件审核列表曾返回 503，已使用原请求重放取回同一审批预览。审批激活和撤销都会将先修图置为 `held`，执行时通过课程管理 API 用同一份已审核先修图恢复校验。首次标准业务测试与前两次隔离原件探针的失败保留在机器回执。隔离探针最终复用了开发 Learn 的当前安全归档挂载和原有互斥锁。通过本机对公网入口发起的匿名探测在连接阶段超时，匿名关闭断言来自 ECS 入口。[首次发布错误](../../../../../../.artifacts/i01-03-20261129/next/publish-rds-errors-redacted.log) · [审批后的先修图诊断](../../../../../../.artifacts/i01-03-20261129/next/approved-db-diagnostic.json)

## 实际命令与准入

ECS 交付使用已批准的固定 `aliyun ecs InvokeCommand`。迁移标记登记、目标回查、审核、撤权与业务验证使用 `aliyun ecs RunCommand`，结果用 `aliyun ecs DescribeInvocationResults` 读取。数据库权益使用 `node .artifacts/i01-03-20261129/next/prepare-target.mjs bind "$CANDIDATE_SHA" "$EVIDENCE_ROOT"`，使用指定库和事务。机器回执逐次记录云调用、退出码、原始路径和摘要。

以下命令从同 SHA 干净检出的 `apps/learn` 执行。使用的输入为机器回执中 `prebuildAdmission` 所指的文件。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01-03 --validate-only --admission "$I01_ADMISSION"
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01-03 --admission "$I01_ADMISSION"
```

第一条退出 0，结果为 `ADMISSION_VALIDATED_NOT_RUN`。第二条在准入阶段退出 1，错误为 `MISSING_IMAGE_DIGEST`。正式 runner 的目标套件 **NOT_RUN，0/3**。实际私有 OSS 交付可回查归档与镜像配置 ID，正式契约所需的私有镜像仓不可变 digest、绑定该 digest 的 `i01Execution` 清单和各交付单元的部署后证据仍缺。开发目标独立冻结探针已执行 **3/3**。[构建前原始结果](../../../../../../.artifacts/i01-03-20261129/next/prebuild-admission.log) · [正式 runner 原始结果](../../../../../../.artifacts/i01-03-20261129/next/formal-runner-admission.log)

下次复核由交付维护方补齐同 SHA 的私有镜像仓及部署后证据，执行人核对并绑定现有目标。正式套件重跑前，为同一合成原件和测试身份取得有效窗口，按需要重新创建会话及审批，并在复验后撤销。I01-01、I01-02、L2-G-I、I02、P 和生产发布在本次执行中均为 **NOT_RUN**。第三节持续关闭公开访问，私有权益受本次窗口限制。
