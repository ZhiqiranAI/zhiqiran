# L2-I01 整包正式验收

**L2-I01 / DONE。正式 runner 退出 0，`PASS_I`，7/7 通过，0 失败，0 未执行。** 2026-11-29 16:32:00–16:32:33（北京时间），Codex 从候选 `806971bfd16edff268c232140d37dbd8db893a47` 的干净检出执行。目标为开发 ECS `i-uf6i1vsrq19akrpa10el` 和 RDS `pgm-uf6hs61s4ln82yw1` 的既有库 `zhiqiranxyztest`。[I02 前置回执](./predecessor.json) · [执行摘要](./execution-summary.json) · [原始 runner 回执](./native-receipt.json) · [原始 Vitest 报告](./native-vitest.json)

## 准入及交付绑定

| 绑定项 | 回读 |
| --- | --- |
| 同 SHA L2-G-F | `PASS`，GitHub Actions `46217145327`，F08 961/961，24/24 个入口。950 为历史分母。[封存 G-F](./same-sha-g-f.json) · [Actions](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46217145327) |
| `imageDigest` | `sha256:7d0686d5e0afb2d2d4bee0c6a555ee0ba9dc8aa77abd00364f0edf62dc51312f` |
| `configDigest` | `e3902382f01487fed01bf1d92da30aa93725f61adab8bdf54aeb932d83905222` |
| `environmentDigest` | `85043bd7c0a645cad39fdff04a99beaf7985c0bbc098075c729c01933dbd2389` |
| 封存 `i01Execution` | `092c76803f4f556f836feb38de9fbff9a947dfe39a7d0e6787c7dbb151a6ee9c`，绑定 6 个私有镜像、既有库迁移复核及 21/21 部署后探测。候选 SQL 输入集合摘要为 `9283d614991b1877b7c048275818051fec8593b19deda75947ca47003f197298`。[部署后证据](../../../../../../.artifacts/i01-03-20261129/package/admission/post-deploy.json) · [迁移复核](../../../../../../.artifacts/i01-03-20261129/package/admission/migration.json) · [I01-03 历史回执](../attempt-11/report.md) |
| 准入校验 | 本地和开发 ECS 均退出 0，返回 `ADMISSION_VALIDATED_NOT_RUN`。整包时窗及目标、只读 SQL、会话注销、临时原件审核和撤权按原授权执行。[开发 ECS 准入](../../../../../../.artifacts/i01-03-20261129/package/i01-package-prepare-output.log) · [目标及授权](../../../../../../.artifacts/i01-03-20261129/package/admission/i01-target.json) |

## 执行记录

在开发 ECS 的干净候选中，从 `apps/learn` 执行。Learn 和 Tool 使用各自的低权限账号与同一既有数据库。锁定依赖按候选锁文件验证后装入验收环境。临时认证使用同 SHA 镜像及目标 TLS，绑定回环地址。部署指针和常驻认证配置校验一致。[实际 Cloud Assistant 回读](../../../../../../.artifacts/i01-03-20261129/package/i01-package-native-and-revoke-readback.json)

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission /support/admission/l2-i01-admission.json --validate-only
LEARN_ADAPTER_MODE=real TOOL_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission /support/admission/l2-i01-admission.json
```

| 冻结断言 | 结果 |
| --- | --- |
| `L2I0101-APPROVED-TARGET` | PASS。复核隔离目标、授权时窗及同 SHA 绑定。 |
| `L2I0102-EXACT-FLEET` | PASS。校验现行制品组合及封存的迁移和部署后探测证据。 |
| `L2I0102-LEARN-PG` | PASS。内网 TLS 只读事务，低权限角色、允许的在线取流与 048/049 退役权限。 |
| `L2I0102-TOOL-PG` | PASS。内网 TLS 只读事务，低权限角色及运行表读取权限。 |
| `L2I0103-HTTPS` | PASS。Learn、Tool HTTPS、登录回跳 303 和 WWW SSR。 |
| `L2I0103-ORIGINAL` | PASS。获权学员对合成 PDF 的 GET、HEAD、Range 返回 200、200、206，校验字节及跨账号拒绝。 |
| `L2I0103-SSO-LOGOUT` | PASS。外部 Origin 注销拒绝，指定会话注销后 Learn 和 Tool 均拒绝旧会话。 |

合成 PDF 经独立审核，核对 2/2 页并临时批准。执行完成后撤权，旧链接的 GET、HEAD、Range 均返回 403。获权学员的第三节仍为 `ready`，游客返回 404，保持两名指定测试账号的私有试用范围。两条隔离会话和临时审核会话清理成功。[执行及撤权原始输出](../../../../../../.artifacts/i01-03-20261129/package/i01-package-native-and-revoke-output.log)

I02-01 的实际准入读取器已接受同 SHA 的 L2-G-F 和本回执，并核对镜像、配置、环境和两个证据文件摘要。课程实测当前为 `NOT_RUN`，等待课程、换源和阶段操作授权。[I02-01 准入记录](../../L2-I02/attempt-04/report.md)
