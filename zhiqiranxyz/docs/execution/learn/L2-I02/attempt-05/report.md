# L2-I02-01 课程与原件真实联调回执

**正式结果 `FAIL_CLOSED`，退出 1，0/1 通过。** 同 SHA 的 L2-G-F 和 L2-I01 / DONE 通过准入，`--validate-only` 退出 0。唯一正式断言 `L2-TARGET-COURSE` 读取目标观测后失败，第一节游客响应为 `404 / not_found`，要求为 `ready`。[汇总回执](./receipt.json) · [runner 原始回执](./native-receipt.json) · [Vitest 原始报告](./native-vitest.json)

执行人 Codex。候选 `806971bfd16edff268c232140d37dbd8db893a47`，目标为开发 ECS `i-uf6i1vsrq19akrpa10el` 和 RDS `pgm-uf6hs61s4ln82yw1` 的 `zhiqiranxyztest`。目标请求在 2026-11-29 16:46:33–16:49:49（北京时间）完成。24 小时授权及现有第三节试用资格在实测时均有效。准入文件绑定同 SHA G-F、I01 整包回执及镜像、配置和环境摘要。[阶段授权](./i02-01-authorization.json) · [G-F](../../L2-I01/attempt-12/same-sha-g-f.json) · [I01 / DONE](../../L2-I01/attempt-12/predecessor.json)

| 摘要 | 实际绑定 |
| --- | --- |
| `imageDigest` | `sha256:7d0686d5e0afb2d2d4bee0c6a555ee0ba9dc8aa77abd00364f0edf62dc51312f` |
| `configDigest` | `e3902382f01487fed01bf1d92da30aa93725f61adab8bdf54aeb932d83905222` |
| `environmentDigest` | `85043bd7c0a645cad39fdff04a99beaf7985c0bbc098075c729c01933dbd2389` |

## 目标实测

| 项目 | 结果 |
| --- | --- |
| 第一节游客试读 | **FAIL**。实际 `404 / not_found`。目标只读 SQL 核对确认当前试用计划拒绝登记游客课节。 |
| 第二节未购锁定 | **FAIL**。无权益身份和现有试用学员均收到 `404 / not_found`。正式套件要求无权益分支返回 `purchase_required`。 |
| 第二节临时授权和合成视频 | **NOT_RUN**。目标只读 SQL 核对确认当前试用计划拒绝加入第二节，临时权益和视频投放均未执行。 |
| 第三节访问和续学 | **PASS**。学员与指定导师均为 `ready`，游客和无课节权限的审核人均为 404。学员保存 1,010 ms 及草稿，在独立的新会话读回相同内容和修订号。 |
| 提交与导师反馈 | **PASS**。尝试进入 `submitted / pending_mentor`，指定导师评审后学员获取 `mentor_confirmed`，内部备注对学员不显示，无关账号的导师入口返回 403。 |
| 复测 | **PASS**。真实时钟到期前为 `inactive`，到期为 `due`。学员提交独立复测，导师确认并关联原尝试，读回 `recorded`。后台提醒投递为 `NOT_RUN`。 |
| 本人导出 | **PASS**。学员下载 `personal-evidence.zip`，HTTP 200，1,456 字节，校验 ZIP 文件头及 SHA-256。导师访问该学员的导出返回 403。 |
| 私有原件 | **PASS**。v1 和 v2 独立审核，并由获权学员分别验证 GET、HEAD、Range 为 200、200、206，字节摘要一致。换源后旧审批的三种请求均返回 403。v2 撤权后三种请求均返回 403。恢复 v1 对象指针后再验三种请求均为 403，数据库活动审批为 0。 |
| 收款及 ADP | **PASS**。课节收银和模拟支付运营入口均为 404，游客和学员访问 ADP 均为 404。 |

合成 PDF v2 以私有 ACL 上传并逐字节读回，审核预览 1/1 页。回退后 v2 作为未绑定的私有测试对象保留。各阶段新建的测试会话已注销，ECS 本次临时审核凭据副本及审批材料已清除。[目标观测](./course-observations.json) · [换源事务回执](../../../../../../.artifacts/i02-01-20261129/db-switch.json) · [撤权及恢复回查](../../../../../../.artifacts/i02-01-20261129/db-final.json)

## 执行与后续

从同 SHA 的干净检出在 `apps/learn` 运行。初次第三节执行已实际提交，采集脚本把导师必审的待评状态当成了自动提交结果。重试复用该尝试，并用尝试状态及导师队列分别复核。[首次目标调用](../../../../../../.artifacts/i02-01-20261129/i02-01-business-output.log) · [重试目标调用](../../../../../../.artifacts/i02-01-20261129/i02-01-business-mentor-recheck-output.log)

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission "$I02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission "$I02_ADMISSION"
```

阻塞责任方为 Learn 课程发布。SQL055 的既有试用要求合成内容只有第三节、游客课节为空，并限制现有发布范围。对目标 RDS 的只读试算验证了两种不合规计划均被拒绝。下次复核需先批准新候选，在开发测试面支持第一节游客试读、第二节锁定和临时视频权益，同时保留第三节双账号限制与到期撤权。新候选需复核同 SHA 的前置后补齐前两节，重跑课程断言。[目标 SQL 读回](../../../../../../.artifacts/i02-01-20261129/db-baseline.json) · [候选 SQL055](https://github.com/ZhiqiranAI/zhiqiran/blob/806971bfd16edff268c232140d37dbd8db893a47/zhiqiranxyz/apps/learn/db/initialization/055-i01-private-online-trial.sql#L23-L42)
