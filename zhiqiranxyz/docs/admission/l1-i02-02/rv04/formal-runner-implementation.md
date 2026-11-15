# RV04 独立正式 runner 候选

候选 `189f3ebcb7a4ef3d2c6bd952a201c97eda454559` 基于 `bbb06edef34331b68ecae383e11c42379646760e`。正式派发、适配器和断言已实现，本地合成运行已通过。正式批准为 `NOT_GRANTED`，正式 RV04 和 L1-G-I 均为 `NOT_RUN`。[原离线登记](./formal-runner-offline.md) · [候选与本地取证](../../../execution/learn/L1-I02-02/attempt-27/report.md)

## 入口和运行边界

- `verify.mjs I --task L1-I02-02 --validate-only --admission <绝对路径>` 先验证正式 profile、冻结计划、独立批准、签认、时窗、资源和同 SHA 正式 F Gate。正式执行入口在校验后只收集 `tests/integration/l1-i02-02-rv04.test.ts`，要求 PRE、RV04 各一项。子进程在读凭据前重新校验准入摘要、干净 SHA 与 Gate。N-B/N-C 继续使用原切片准入和测试入口。
- 正式适配器在获准的临时库内使用 PostgreSQL `verify-full`、固定所有者／Web／ZIP Worker 登录，核对角色与数据库标记。真实 Web 请求处理器通过获准的非生产认证端点核验各身份会话。对象适配器分别注入导入、Web 和 Worker 短期 STS。导入身份可读桶 ACL 和版本控制，仅可读写三份已批准 PDF。Web 只读九个固定键。Worker 仅读 A/B、只写六个预留 ZIP 键。PRE 核对私有桶、版本控制、九个键不存在，清理身份单独绑定。
- `LEARN_FILE_PREVIEW_DISABLED=true` 关闭在线文件审核入口、管理页、取页和转换领取。固定发布候选的独立复核保留。正式 runner 对专用临时课程使用原有候选、审阅及发布服务，复核许可、源、对象、审批目标、指纹及审阅会话。课程发布许可绑定本轮批准摘要并限专用临时库。runner 结束关闭连接，外部对象、登录与临时库清理仍需由独立人员读回。
- 合成本地运行复用正式两项场景断言，使用 PGlite、本地文件存储和 fixture 会话。非生产 OSS 未授权直读、实际 RDS TLS、RAM 角色与清理读回保留给正式轮次。

## 本地复跑

在已安装依赖的干净候选中执行，合成准入包会重新绑定当前 SHA 与时窗。

```bash
cd zhiqiranxyz/apps/learn
rv04_packet=$(mktemp -d)
rv04_admission=$(node acceptance/i0202-rv04/synthetic-packet.mjs "$rv04_packet")
env -i PATH="$PATH" TMPDIR=/private/tmp LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 \
  node --import=./scripts/fixture-guard.mjs scripts/verify.mjs I \
  --task L1-I02-02 --local-run --admission "$rv04_admission"
```

## 正式准入待补

| 范围 | 待补 |
| --- | --- |
| A/B | 两版各自的已签许可及权利、教学、发布、独立审阅凭据。按现有 B 送审 PDF、源摘要及三班用途冻结清单。 |
| 教师探针和历史页 | 新增独立签准的教师专用 PDF 及源，SHA 与 A/B 均不同，许可绑定教师身份和原件读取。冻结历史测试 PNG 摘要。 |
| 运行配置和身份 | 冻结正式执行 SHA、同 SHA 正式 F Gate、L1-I01 运行绑定、实际专用课程及三班 ID、获准认证端点、七个会话身份、专用库标记、预览关闭及专用临时库内发布许可。 |
| 资源和只读预检 | 签准 RDS 主机、CA、专用库、三个登录、私有 OSS 桶及区域端点。对 A/B、教师探针和六个 ZIP 精确键签准权限及初始不存在的证据。四个 OSS 身份分权，导入身份须能读桶 ACL 和版本控制。 |
| 窗口与清理 | 绑定执行人、独立批准、停止写入及清理时限、短期凭据期限、操作账本和独立清理复核。凭据文件由执行人临时保管，路径通过 `LEARN_RV04_SECRETS` 提供。 |

新增的正式 Gate 仍待签。上一轮 `bbb06ed` 的本地 Gate 继续覆盖其原本的本地合成候选。D02 A/B 待签，B PDF 的 SHA-256 为 `e187867995398bc382d87e39b40c295fccab69db6af21eab9f8cd06ced24027c`。[签认包](./d02-guide/README.md) · [上一轮本地 Gate](../../../execution/learn/L1-I02-02/attempt-26/f-gate-bbb06ed-local.json)
