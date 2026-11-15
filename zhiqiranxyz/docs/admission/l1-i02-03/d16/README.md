# D16 岩汀谷预制件非生产验收入口

本入口单独登记 `L1-I02-03/D16_PREBUILT`，应用候选固定为 `c9ea5a6eda888821c0d81233e736142817e97f4d`，基线摘要为 `a6102f0ca916570eceeaa3f4b93bf7ed7ed7dec59e92cfe909999b454767a6dc`。Anray 授权十件学员成品及源稿用于本轮非生产验证，限获准在课班和结课班下载及打包。教师题证表仅准教师读取。L1-G-I 为 `NOT_RUN`。材料授权（归档 `./owner-authorization.json`） · 登记（归档 `./registration.json`） · [基线原回执](../../../execution/learn/L1-I02-03/attempt-03/receipt.json)

现行汇总已核对 `c9ea5a6` 的三班原件和教师隔离，以及 `9e2ba96` 的三班 ZIP 和 ZIP 撤权。第一在课班旧原件撤权在 `9e2ba96` 的独立窗口通过，十个入口从 200 转为 403。[逐件回执](../../../execution/learn/L1-I02-03/attempt-10/receipt.json)D16 岩汀谷基线的非生产验收按登记范围收口。实际首批选用及审批见[三样章首批实际交付核对](../first-batch-delivery-audit.md)。下文保留原入口及历史记录。[D16 验收汇总与 L1-G-I 剩余输入](../../../execution/learn/L1-I02-03/d16-acceptance-and-gate-inputs.md)

## 已完成的验证

- 复核十件成品和源稿、教师表与历史回执摘要。复核同 SHA 的冻结 F 证据。D02/RV04 与 RV07 原切片的签发范围继续保留。冻结 F 复核（归档 `./f-evidence.json`）
- 登记独立 launcher、真实 PostgreSQL 和私有 OSS 适配器及 D16 断言。业务路径走候选的课程导入、发布审阅、班级发放、文件授权及 ZIP Worker。撤权按班级权益、结课访问及教师授权分别执行，回查旧原件与 ZIP 和重新入队均拒绝。
- PGlite 和本地对象适配器复跑 D16 场景，三班 30 次下载、三份十件 ZIP、教师隔离及撤权全部通过，转换请求为零。正式入口缺少审批时在读取凭据、创建执行目录或连接资源前拒绝。本地场景（归档 `./local-scenario.json`） · 准入校验回执（归档 `./local-admission-final.json`） · 正式前置拒绝（归档 `./preflight-refusal.txt`）

## 独立签认与执行

独立审阅人须与材料编写、发布账号分开。审阅人提供受委托资格凭据，复核十件规范源与成品、教师表边界、同候选 F 证据及非生产资源，再在签认包中明确决策。签认草案已经填入十一条固定文件和规范源摘要，实际发布候选指纹在执行时由发布服务产生并逐件绑定审批事件。审批草案（归档 `./approval-draft.json`）

已有可核实签认可登记为 `{"approval":{…},"decisionEvidence":"…"}`，绑定独立审阅人、归档原文及 SHA-256，并绑定审批对象 `JSON.stringify(approval)` 的 UTF-8 字节摘要。使用 Ed25519 签名时提交 `{"approval":{…},"signature":"…"}` 并登记审阅人公钥。资格字段包括实名、材料编写人、资格证据文件及 SHA-256。目标资源填独立课程、两个在课班、一个结课班、教师和三个独立 RDS 登录。对象范围只含十件学员件、一份教师件和三个 ZIP。窗口包括启动、停止业务写入和清理截止时间。

```sh
node entry.mjs --validate-only /absolute/frozen/apps/learn /absolute/signed-approval.json
LEARN_ADAPTER_MODE=real NODE_EXTRA_CA_CERTS=/absolute/loopback-ca.pem \
  node entry.mjs --run /absolute/frozen/apps/learn /absolute/signed-approval.json \
  /absolute/private-secrets.json /absolute/new-evidence-directory
```

只有独立签认、适用 F 签发和实际资源与时窗全部绑定后才进入实测。权限按导入、Web、ZIP Worker 和清理分别签发。测试会话只用独立回环 HTTPS 端点。完成后以初始对象不存在、已知字节及写入证据校验归属，核对 14 个精确键、临时库、登录、RAM 角色与策略清理，归档清理回执后才登记正式结果。出现未知写入结果时先按精确键只读回查。

Anray 委托 Howell 独立审阅，并转达 Howell 已在线下签认。Codex 归档转达原文，按立即执行的授权登记实际时窗，并绑定 D16 同 SHA F Gate、十一件材料、非生产资源和 14 个清理键。历史签认草案和未准入回执保留其原始状态。签认转达原文（归档 `./howell-signoff-relay.json`） · 委托依据（归档 `./reviewer-delegation.json`） · [D16 同 SHA F Gate](../../../execution/learn/L1-I02-03/attempt-04/f-gate.json) · 本轮准入（归档 `../../../execution/learn/L1-I02-03/attempt-04/admission-check.json`）

正式实测已归档。十一件材料经独立审批发布，首个在课班通过原件与教师隔离检查，首个 ZIP 发生 OSS PUT 超时。其余班级的完整断言和撤权仍待补。[正式实测与清理回执](../../../execution/learn/L1-I02-03/attempt-04/report.md)

`attempt-05` 已在新时窗补证第二在课班五件原件哈希和教师账号的题证表下载。RDS 与 OSS 超时使本轮未进入 ZIP 和撤权，14 个对象键及临时身份均已清理。逐班结果与原始事件已归档。[正式复验](../../../execution/learn/L1-I02-03/attempt-05/report.md)
