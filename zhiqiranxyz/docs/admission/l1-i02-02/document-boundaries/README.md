# 首批文档正式验收入口

## 自动执行范围

Anray 已授权自动执行 RV04 和 RV07-CLOSED。执行候选为 `c9ea5a6eda888821c0d81233e736142817e97f4d`。在 `56cc049` 上增加按摘要绑定的回环 HTTPS 测试认证证书支持，在切换受限角色前核验 RDS TLS，并在连接建立时设置事务超时。合并同用途的教师审批和重复请求后，本轮 runner 最长 32 分钟，各组总时窗及清理时限见实际准入。每组用独立临时课程和身份，执行人按同 SHA 冻结 F 证据做技术签发。独立审批通过不同测试身份走真实发布服务，认证端点由本轮隔离会话服务提供。[执行候选 F 证据](./evidence/f-c9ea5a6/receipt.json) · [首轮候选 F 证据](./evidence/f-703a6df/receipt.json)

运行 B 槽位使用新编测试件 B′。原 B 的 PDF、源与签认记录保留。A′、B′ 和教师探针按本轮非生产测试许可登记，原 B 的成品与字体分发凭据仍待补。[测试材料许可](../rv04/selected-materials/test-material-permission.md) · 文件与源摘要（归档 `../rv04/selected-materials/selection.json`）

## 正式结果

RV04 已取得 `PASS_I_SLICE`，三班均完成 A′ 与 B′ 原件和 ZIP 校验。旧件、待批件、跨班请求和结课班撤权后的原件／ZIP 均拒绝。直接归档读取遇到 EPIPE，已从固定 A′ 字节和候选的确定性 ZIP 编码重建三份旧 ZIP，逐件与实测 SHA-256 一致。9 个 OSS 键、专用 RDS 库及登录、临时 RAM 授权和测试会话均已清理。[RV04 正式回执](./evidence/rv04/formal/rv04-live-0pzyPs/runner-receipt.json) · [旧件归档说明](./evidence/rv04/formal/rv04-live-0pzyPs/old-byte-recovery.json) · [清理回执](./evidence/rv04/formal/rv04-live-0pzyPs/execution.json)

RV07-CLOSED 使用同一候选独立取得 `PASS_I_SLICE`。两组清理均通过。关闭配置下管理 SSR 隐藏预览链接，历史页、待批原件管理直达和准备接口返回 404。三班的教师件和待批件访问均被拒绝。四次匿名 OSS 直读均为 403，转换领取和派发为零。经独立审批的 B′ 原件和 ZIP 三班均可用，撤权后结课班原件及 ZIP 再次拒绝。[RV07 正式回执](./evidence/rv07-closed/formal/rv04-live-oZmHVA/runner-receipt.json) · 事件（归档 `./evidence/rv07-closed/formal/rv04-live-oZmHVA/runner-events.jsonl`） · [清理回执](./evidence/rv07-closed/formal/rv04-live-oZmHVA/execution.json) · 执行登记（归档 `./registration.json`）

L1-I02-02 保持 `IN_PROGRESS`。L1-G-I 保持 `NOT_RUN`，还需 L1-I02-03 等验收输入。

## 原登记与执行约束

Anray 原确认候选为 `56cc0493815999cd42ff44b1294e199581c53c03`，该候选在隔离分支 `codex/learn-rv04-rv07-closure` 冻结。两个切片共用代码候选，各自绑定同 SHA 正式 F Gate、材料用途、资源、预检、批准时窗和独立清理。任一切片前置齐备后可独立执行。原登记对应的 `56cc049` 正式结果为 `NOT_RUN`。执行登记（归档 `./registration.json`）

同 SHA 的 F runner 为 `PASS_F_CONTROLLED`（Learn 383 项），冻结包源与证据复核通过。离线准入 25 项通过。两组也使用选定 A′、B 和同字节教师探针通过了本地场景。两组正式 F Gate 待获授权的审阅人签发。[F runner](./evidence/f-complete/receipt.json) · 冻结包复核（归档 `./evidence/f-frozen-review.json`） · 准入校验（归档 `./evidence/admission.tap`）

## 选用材料

Anray 已确认两个切片均按下列登记用途使用 A′、原 B 和教师探针。

| 运行位置 | 选用件 | 权限凭据 |
| --- | --- | --- |
| A | 新编英文 D02 初始指导 A′。使用标准 Helvetica 字体引用，保留 E/F/G、M02/M03、G-V0、M04 延后发放及独立 C 环节。 | 负责人已确认初始学员指导、指定班级及原件和私有 ZIP 用途。正式教学复核与各职责签认待归档。 |
| B | 原送审 PDF，逐字节保留。导入绑定既有规范源，原送审源也保留摘要。 | 负责人已确认指定班级及原件和私有 ZIP 用途。成品、嵌入字体分发依据及正式签认待归档。 |
| teacher | 既有合成教师 PDF，原件仅供指定教师。 | 负责人已确认教师原件读取用途。实际教师身份及正式签认待归档。 |

材料登记逐件记录 PDF 与规范导入源的完整 SHA-256、来源和授权字段。学员件只绑定本轮两个在课班和一个获准结课班，教师件只绑定指定教师。权利、教学、发布和独立复核须绑定最终字节、用途及切片。负责人指令和材料权属、分发许可分别取证。材料选择与摘要（归档 `../rv04/selected-materials/selection.json`） · 负责人指令（归档 `../rv04/selected-materials/owner-direction.md`）

## 两次执行

| 切片 | 精确资源与断言 | 当前结果 |
| --- | --- | --- |
| RV04 正式换源与交付 | `learn_i0202_rv04`，专用三登录、三班和九个完整 OSS 键。固定旧 PDF/ZIP 及链接，确认草稿期已批准 A 仍可用，旧代次退出后用 GET/HEAD/Range 拒绝 A，拒绝待批 B 原件及打包，再由独立审阅人按源、成品与目标指纹批准 B，校验三班原件和 ZIP。 | 本地合成通过，正式 `NOT_RUN`。[本地回执](./evidence/rv04/selected-learner-inputs/receipt.json) |
| RV07 关闭预览后的访问安全 | `learn_i0202_rv07_closed`，另一组专用三登录、三班和九个完整键。核对关闭时 SSR 界面隐藏预览入口，管理路由、准备接口、待批原件、历史页及教师件越权拒绝，OSS 匿名读取拒绝，转换计数和租约无变化，合法交付及撤权后的 PDF/ZIP 门禁有效。 | 本地合成通过，真实云对象 ACL 及正式会话结果为 `NOT_RUN`。[本地回执](./evidence/rv07-closed/selected-learner-inputs/receipt.json) |

每组使用本地隔离运行进程连接获准的非生产 RDS（`verify-full`）、私有且从未开启版本控制的 OSS 桶和非生产认证端点。现有上海测试资源为拟复用对象，实际端点、CA 和权限由资源所有人确认。每组角色分为导入、Web、ZIP Worker 和独立清理。导入身份只读写三份固定 PDF，并可读桶 ACL 和版本状态。Web 只读九个键。ZIP Worker 仅读 A′/B，只写预定六个 ZIP。清理身份只读删当次九个键。数据库初始化及撤销仅限登记的库和登录，运行身份检查共享库连接、基础表与相互切换权限。账号及短期凭据不写入归档。

各组分别批准开始、停止 runner 与清理截止时间，总时窗至多 60 分钟，runner 上限 300 秒，清理保留至少 20 分钟。记录实际执行人和独立清理复核人。先凭独立授权做只读预检，读取 TLS、库/登录和归属标记、桶 ACL/版本状态及九个键的初始不存在记录。核对教师探针、历史页种子与临时课程发布批准后，将已签 Gate、同环境 L1-I01、签认、批准及预检按 SHA-256 放进该组的正式 packet。执行截止后只在该组已批准的清理权限内工作。读回已登记九个键不存在、库与登录撤销、RAM 临时绑定已解除、STS 和测试会话已撤销或到期。结果不明时先只读核实归属及终态。

从干净候选的 `zhiqiranxyz/apps/learn` 执行。独立预检和签发齐备后，先对本组的正式 `admission.json` 运行离线校验。

```bash
env -i PATH="$PATH" TMPDIR=/private/tmp LEARN_ADAPTER_MODE=real \
  node scripts/verify.mjs I --task L1-I02-02 --validate-only --admission "$slice_admission"
```

在获准时窗内，使用执行人本机保管的绝对路径权限文件运行该组。正式断言、脱敏事件与外部清理复核分别归到 `evidence/rv04/formal/` 或 `evidence/rv07-closed/formal/`，再在 执行登记（归档 `./registration.json`） 回填 SHA 与结果。

```bash
env -i PATH="$PATH" TMPDIR=/private/tmp LEARN_ADAPTER_MODE=real LEARN_RV04_SECRETS="$slice_secrets" \
  node scripts/verify.mjs I --task L1-I02-02 --admission "$slice_admission"
```

## 原送审材料与原候选的前置缺项

- 材料职责人按已确认用途归档 A′、B、教师件的正式签认，补 B 成品及嵌入字体的分发凭据。
- 指定具备授权的 Gate 签发人，依据本候选的冻结 F 证据完成两份范围明确的同 SHA 正式签发。`189f3eb` 的 Gate 覆盖其本地合成候选。
- 资源所有人分别确认实际 RDS、私有 OSS、测试认证资源和各角色，独立批准两组时窗、临时发布、历史页写入及精确清理。按组补齐短期凭据签发、只读预检及 L1-I01 绑定。

N-B、N-C 和 RV06 引用原候选回执，保留 N-C 原失败及 RV06 后续定向结果。A 批不重跑。ECS、在线转换和 D1-0 后置。L1-G-I 还需 L1-I02-03 等首批适用验收证据。覆盖与原回执索引（归档 `./registration.json`） · [首批验收范围](../../../release/first-batch.md#l1-document-scope)
