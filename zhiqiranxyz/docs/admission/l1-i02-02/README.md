# L1-I02-02 当前执行入口与历史审批草案

**当前执行安排（2026-11-13）**见[首批 L1 文档交付与验收边界](../../release/first-batch.md#l1-document-scope)。待批 PDF/DOCX 在线预览与转换关闭，D1-0、D1 与 RV07 转换专项后置，A 批退出当前执行安排。

RV06 已归档真实 RDS 两种事务顺序与 OSS 保留、删除和 deleted 终态。候选 `c9ea5a6` 已使用获准非生产测试件，独立完成 RV04 换源交付及 RV07 关闭预览的上海 RDS/OSS 验证。RV01/RV02 和 L1-I02-03 的首批适用证据按实际环境登记。ECS 相关测试待购置目标主机后随首次部署执行。当前完整 I 结果为 `NOT_RUN`。[RV06 RDS 与 OSS 复验](../../execution/learn/L1-I02-02/attempt-18/report.md) · [RV04 / RV07 现行执行入口](./document-boundaries/README.md) · [部署验证安排](./ecs-integration-plan.md)

1822acc 的 N-B 防休眠复验通过，N-C 的 RV06 失败，两组清理均已复核。旧 A/B/C 审批与窗口作为历史保留。[N-C 实测](../../execution/learn/L1-I02-02/attempt-14/report.md) · [N-B 复验](../../execution/learn/L1-I02-02/attempt-15/report.md) · [后置的 D1-0 探针](./d1-0/README.md)

`9e2ba96` 的 RV01/RV02 独立本地 Chromium 切片已补测会话切换、CSRF、SSR/hydration/历史返回及 D06 R01 分支隔离，结果为 `PASS_LOCAL_BROWSER_ONLY`，临时资源清理通过。已获准的隔离 HTTPS、真实测试 SSO、适用同 SHA F Gate 和独立准入时窗仍缺，正式 RV01/RV02 保持 `NOT_RUN`。[本地实测与边界](../../execution/learn/L1-I02-02/attempt-37/report.md)

`f43602a` 已在本地修复两个越权页面。直接访问和切换账号后的历史返回均为 403，含 `private, no-store`。实际 BFCache 恢复为 0/2。[定向回归与候选](../../execution/learn/L1-I02-02/attempt-38/report.md)

## RV01/RV02 本地收口与正式准入

本地验证在 `f43602ac0fb17a06f15a0f32f41e14ba4979bbf1` 收口。Chromium 对照页可以恢复 BFCache。应用两条路径在注销并切换账号后均因 HttpOnly Cookie 变更而放弃恢复，CDP 记录 `CacheControlNoStoreHTTPOnlyCookieModified`，实际恢复 0/2。恢复页泄漏断言保持 `NOT_RUN`，本地浏览器补测停止。正反结果、候选产物摘要及清理已归档。[BFCache 观测与清理](../../execution/learn/L1-I02-02/attempt-39/receipt.json)

| 正式前置 | 核对结果 | 归档所需输入 |
| --- | --- | --- |
| 隔离 HTTPS | 未找到本切片获准使用的目标记录。 | 非生产 Learn HTTPS Origin、服务归属与访问授权、证书信任、`f43602a` 部署摘要及首批预览关闭配置。 |
| 真实测试 SSO | `AUTH-SSO` 为 `NOT_GRANTED`。RV04/RV07 的回环认证覆盖其原切片。 | 测试租户、认证 Origin、回调与注销白名单、获准的合成教师和两班学员账号及临时凭据引用。 |
| 同 SHA 切片 F Gate | 沿用 `f43602a` 的 `PASS`，复核 26 项定向 F 结果、716 个提交输入、143 个构建产物及 attempt-38/39 原回执。 | [签发回执](./rv01-rv02-f43602a-f-gate.json) · [冻结证据](./rv01-rv02-f43602a-frozen-evidence.json) |
| 独立准入与时窗 | 已登记 [RV01/RV02 独立入口](./verify-rv01-rv02-formal.mjs)。目标浏览器驱动、授权与时窗待绑定。 | 独立批准人和凭据、两班及 D06 R01 合成数据范围、实际目标浏览器驱动摘要、带时区的开始/停测/清理截止时间、清理人和精确会话及数据范围。 |

齐备后只执行 RV01/RV02 正式浏览器切片，归档 HTTPS/SSO、会话切换、CSRF、SSR/hydration/历史返回及 D06 R01 隔离的逐项结果和退出复核。正式 RV01/RV02、L1-G-I 保持 `NOT_RUN`。A 批和 D16 沿用原回执，首批未发放，ECS、在线转换及 D1-0 后置。[历史 AUTH-SSO 授权登记](../l1-i01/authorization-request.json) · [同 SHA 定向 F 结果](../../execution/learn/L1-I02-02/attempt-39/f-targeted-tests.json)

从工作区根目录检查正式准入。入口位于准入目录，复用冻结校验，候选提交为 `f43602a`。只有本切片 `formalAdmission` 获批且各绑定有效时，入口才接受 `--execute`。

```sh
node zhiqiranxyz/docs/admission/l1-i02-02/verify-rv01-rv02-formal.mjs \
  .artifacts/learn-i02-02-document-boundaries-candidate --validate-only
```

`registration.json` 的 `rv01Rv02.formalApproval` 绑定实际批准文件的 `path` 和 `sha256`。批准文件登记 `decision`、`scope`、`profile`、`candidateSha`、`fGateSha256`、`assertions`（`PRE`、`RV01`、`RV02`）、`approvedBy`、`runId`，以及 `target`、`sso`、`resources`、`cleanup`、`driver` 和 `window`。文件引用相对于本准入目录或使用绝对路径。`target` 包含 `learnOrigin`、`environment`（`ISOLATED_NONPRODUCTION`）、`previewEnabled`（`false`）及 `deploymentEvidence`。`sso` 包含 `origin`、`tenant`、`credentialRef` 与 `authorization`。登记中的 HTTPS Origin、SSO 批准状态及独立时窗与批准文件同步，时窗使用 `startsAt`、`stopTestsAt`、`cleanupBy` 三个字段。

目标浏览器驱动通过 `--run <批准文件>` 执行 PRE 和两个目标断言，通过 `--cleanup <批准文件>` 执行清理和独立读回。PRE 确认真实 HTTPS 证书、部署版本、首批配置与测试 SSO；驱动负责在停测前关闭浏览器及子进程。RV01 记录同一浏览器的登录、注销和账号切换，旧会话拒绝，SSR/hydration/缓存和常规历史返回隔离，拒绝页的 403 与 `private, no-store`，以及 CSRF 拒绝前后状态。RV02 对照 R01 在发放前、仅保存检查点后及获准 X01 班课显式发放后的表现，核对另一班和正常、X02、X03 分支仍拒绝。只归档脱敏观测和清理读回。驱动退出成功后复核证据再登记实际结果，恢复页泄漏断言维持 `NOT_RUN`。

## 历史草案

草案按原范围留档。原冻结范围见 [A–C 审批单](./final-approval.md) 及 最终摘要索引（归档 `./approval-index.json`）。

本轮复用干净候选 `23f1dfda29704bf5a89cd76768cad8b00b356fe0`，已复核同 SHA F Gate 和 L1-I02-01 的 `PASS_I`、清理回执及 21 份证据摘要。当前 L1-I02-02 为 `IN_PROGRESS`，正式准入 `BLOCKED`，实测 `NOT_RUN`。[逐项断言](./assertions.md) · [准入登记](./registration.json) · [本机验证回执](../../execution/learn/L1-I02-02/attempt-01/report.md) · [前序实测](../../execution/learn/L1-I02-01/attempt-10/report.md)

## 本次请复核的操作范围

申请 Howell 在每批单独批准的北京时间起止内，从本机既有白名单对同一非生产 RDS 和上海私有 Bucket `zhiqiranxyz` 执行。三个批次各 60 分钟，计划前 10 分钟预检和准备，runner 至多 30 分钟，最后至少 20 分钟清理和独立复核。以批次回执计时，实际准备时间超出预算时缩短验证范围或将未验子项另排时窗，逐项保留 `NOT_RUN`。短时 STS、测试登录和策略到期不得晚于当批批准截止，签发和预检也计入时窗。

| 批次 | 范围 | 操作与授权 |
| --- | --- | --- |
| A | RV01、RV02、RV07 的浏览器、数据及预览部分。临时库 `learn_i0202_a`，7 个固定键。 | 本机隔离启动 Web、预览 Worker 和打包 Worker，使用合成身份做会话切换、分阶段发放和 PDF/DOCX 预览。转换器受控处理固定输入，页图入临时库；打包身份仅可写两份固定 ZIP。预览 Worker 只读原件，转换子进程只接收输入字节。真实测试 SSO 和目标 Linux 转换切片另列。 |
| B | RV03、RV04、RV05。临时库 `learn_i0202_b`，6 个固定键。 | 双连接验证 A→B→A 和发布冲突。对一份旧派生件及其 ZIP 保持原字节，实测拒绝、重新生成及独立审批。文档身份只可写两份固定 PDF，打包身份只可写两份固定 ZIP。允许一次向测试进程注入提交前失败。 |
| C | RV06、RV08。临时库 `learn_i0202_c`，5 个固定键。 | 按可重复顺序交错新增绑定与回收。受控撤权、取消和停启一个打包 Worker，核对旧租约、晚提交、输出及实时会话门禁。独立回收身份只可对 `shared.txt` 和 `package-orphan.zip` 发起删除，且须先取得临时库中的对应回收票据。 |

每批最多两门合成科目、两个在课班和一个获准结课班、八个合成身份。只启动该批所需进程，争用用两个独立连接，停启限于本轮 Worker。单输入不超过 1 MiB、单产物不超过 8 MiB且服从应用更低限额，单批对象总量上限 48 MiB。18 个完整键、12 个临时登录名、库与角色的归属标记、每个身份的读写删除清单均列在资源和权限草案（归档 `./scope-draft.json`）。这些是拟用上限，正式签发前还须以最终固定样例和键映射复核必要性。

## 数据面和身份权限

| 权限 | 允许的操作 |
| --- | --- |
| RDS 预检 | 仅以 `verify-full` 在 `postgres` 只读检查 TLS、版本、临时名称无冲突、八个既有 `NOLOGIN` 角色及正式／开发两库双向 CONNECT 隔离。正式／开发业务表不进入本轮查询范围。 |
| RDS 初始化和清理 | 独立非生产角色管理员只对当批库及四个临时登录执行创建、授予限定角色成员资格、撤回和删除。以临时 owner 执行固定的 001–016 与 `permissions.sql`，初始化后 owner 仅用于审核过的合成数据种子、脱敏审计及必要的库归属操作。临时库撤销 PUBLIC CONNECT。控制 SQL、种子 SQL 和清理 SQL 必须另以 L1-I02-02 名称与摘要冻结，L1-I02-01 的 `6dab27e4` 只提供已验证的初始化参考。 |
| RDS 运行身份 | Web、打包、转换、文档及回收按各批需要单独登录，`NOINHERIT`，仅能 `SET LOCAL ROLE` 切到对应既有 `learn_*_runtime`。业务走该角色已有函数，检查直接读业务表拒绝、既有两库不可连接。回收、转换、文档不借用 Web 身份。 |
| OSS 操作身份 | 仅当批对象读、精确删除及固定输入上传，另可查询桶版本状态。对两个先决条件分别取证，桶版本关闭，所有拟用精确键初始 `404 NoSuchKey`。上传私有、禁止覆盖。 |
| OSS 运行身份 | 仅按草案中完整键分配 `GetObject`（含 HEAD／Range）、必要的 `PutObject` 与专属回收 `DeleteObject`。不授予桶枚举、ACL 管理、改版本设置、全桶或通配前缀访问。动态任务键必须映射到该批确定的固定键并留存映射。暂不申请分片权限。 |
| RAM／STS | 复用非生产签发用户 `zhiqiranxyztest` 作为拟用主体，先核对无遗留附加授权和临时 AccessKey。每批只绑定可扮演本批临时角色的授权，角色权限限制完整对象键与截止时刻。若采用本机签发临时 AccessKey，签发后立即删除；只把最短有效期 STS 交给相应进程，权限文件为 `0600`。转换子进程不接收密钥或 DB 登录。 |

## 单独审批的目标切片

| 切片 | 所需权限、拟用窗口与退出检查 |
| --- | --- |
| 真实测试 SSO、浏览器和 Linux 转换 | 对 RV01、RV07、RV08，另列隔离测试租户、客户端、合成身份和回调域名，只授权登录、切换及撤销测试会话或测试职责。对 RV02，在该环境重复 SSR／hydration／缓存及 D06 对照。若需 Linux/SAE 转换，列现有隔离目标、转换镜像 digest、网络边界、运行身份和费用上限后再批准。拟独立 60 分钟，末 20 分钟退出，复核测试会话撤销、进程停机、临时绑定解除、对象及日志按范围归档或清理。 |
| GitHub／Flow 与非生产目标，RV09 | 对隔离仓库或演练项目授权读取并核验签名事件、触发指定验证流、查询工件和执行结果。若要受控触发写事件、生成镜像、做非生产 SSR/API 探测与兼容回退演练，先列仓库、流水线、目标、镜像／回退摘要、凭据范围、费用和回退负责人。拟单独 60 分钟，末 20 分钟取消试运行、解除临时授权并复核目标与协调记录。目标和实际权限尚未核实，本草案不授权 Git push、开通资源、部署或回滚。 |

## 清理与准入条件

1. 到达停止点或出错后停止发新请求，关浏览器和 Web／Worker，确认在途作业及租约状态。读取当批脱敏审计、作业代次与必要的 SQL 对账。遇到未知结果先按运行号、请求 ID、哈希、版本状态和作业台账做只读对照。
2. 用角色标记、库 owner、运行号和精确对象键确认归属。清理当批 OSS 样例、已知关联派生件及临时库和登录。若归属或事务结果不能确认，保留现状并登记，禁止按前缀删除、删除非本轮样例或强制终止非本轮会话。
3. 另开会话核对两库隔离、既有八角色及当批库和登录均符合清理条件。用仍有效的受限读身份逐键签名 HEAD，要求 `404 NoSuchKey`，`403` 只用于随后验证撤权。再解除并删除当批 RAM 角色和策略，确认签发用户无本轮 AccessKey 或附加策略，两套或多套旧 STS 均被拒，移除本机秘密文件、临时 ZIP 和浏览器资料。
4. `23f1dfd` 当前缺少 `L1-I02-02` 的正式断言注册和可验证的独立准入入口。现有 `-01` 准入在任务不匹配时拒绝，单改任务名仍过不了 `-02` 的入口检查。要走仓库正式 runner，需在该基线上补测试和注册，冻结新执行 SHA 并绑定对应 F Gate。随后提交当批测试清单、SQL、样例摘要、运行配置及权限策略摘要，独立复核准入再确认时窗。上轮回执可作为前序依据，本草案只供审核范围，不能直接用于签发或连接。
