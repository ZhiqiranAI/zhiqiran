# L1-F05-01 当前文件审批与真实本地审阅受控验收

2026-10-30 Asia/Shanghai。输入main/clean，父HEAD `b0e5df719c88961dc38a7e95ac62e692e66cd5fe`；依据计划v2.3.14 L1-F05-01、PRD1.4.1的R-CLASS-03/04/06/08及R-COURSE-07/08适用切片、线下规范1.5.1 AC05/06/15—18、技术2.1.10。输出计划v2.3.15、技术2.1.11。owner/reviewer为Codex实现及本地自检，不虚构独立人工、教学或生产签收。

结论：**01 DONE / PASS_F_CONTROLLED，F05 IN_PROGRESS**；02/03未开始，包级未验收，所有9个Gate **NOT_RUN**。releaseScope=`L1-current-file-approval-real-local-document-review`。零真实云，不推送/部署/发布。源码、文档、测试与本证据由同一提交记录；最终指纹见[fingerprints](./fingerprints.md)。

## 断言、实现与实测

| assertionId | 受控实现与实际结果 |
| --- | --- |
| F0501-CONVERT | PDF由真实Poppler栅格，DOCX由真实LibreOffice转PDF再Poppler；两份双页合成源全部4页PNG有效、原始字节未直接返回、非HTML；[四页视检](./visual-review.json) PASS |
| F0501-APPROVE | 审批索引展示当前文件SHA/用途/受众/原文件交付/条件摘要；未批准时学员原件许可拒绝。必须同一审批者取回全部页并attested=true和说明，再以精确fingerprint/previewDigest/approvalNonce决定；批准后现有AccessService许可通过，决定人/时间留存 PASS |
| F0501-SCOPE | 独立逐科目artifact_review；teacher/editor/preview/isAdmin、跨课程、伪字段、改delivery方式都拒绝；不支持的用途/文件不误批 PASS |
| F0501-NONCE | revoke/reject退役目标，旧审批命令仅返回历史回执不恢复许可；新准备/取页/确认产生新nonce后可重新批准 PASS |
| F0501-ABA | 文件/用途/可见性A→B→A使预览和审批失效；file_approval_current核对captured generation，即使旧target.active尚在也拒绝 PASS |
| F0501-ROLE-ABA | 待审者职责撤销再恢复不复活旧预览；每次取页重新校验当前账号/科目职责 PASS |
| F0501-FAIL | 格式/大小/解析异常拒绝，转换失败标记且无原件回退/成功伪装 PASS |
| F0501-SANDBOX | 实际sandbox-exec子进程尝试读取任务外合成凭据文件和curl回环均被拒；清理环境、限定写目录、CPU/文件/FD及超时；硬RSS/进程数与云元数据生产隔离尚未验收 PASS（限本机断言） |
| F0501-SQL | SET LOCAL ROLE Web不能读输入/PNG表或登记成功；独立preview角色可登记实际转换PNG而不能决定审批，函数/表PUBLIC撤权 PASS |
| F0501-PARSER | 实际加密PDF及13页PDF被拒，无静默截页/原件回退 PASS |
| F0501-DOCX | 外部关系含数字实体、DDE、路径穿越、解压扩张炸弹等在原生转换前拒绝 PASS |
| F0501-API | 固定管理API/SSR及PNG网关；未登录401、无职责403、CSRF403，raw=true或Accept PDF仍只PNG；原件预览路由404；元数据无对象键 PASS |
| F0501-PERSIST | 实际PGlite落文件关闭/重开后保留批准指纹及PNG，受信登记角色不获得决定权 PASS |
| F0501-UI | 4个jsdom测试：只用img、全页加载+确认+说明后批准、精确nonce/CSRF、失权清旧页及失败无原件回退 PASS |
| F0501-HTTP | 构建服务实际SSR/API转换PDF/DOCX共4页；缺取回拒批准，错角色/原件绕过拒绝；批准后当前材料列表出现，撤销及旧命令不恢复，SQL重开保4页且PDF撤销/DOCX批准 PASS |

取页回执证明服务器交付了图片，页面加载加明确确认构成人工审阅声明，不声称自动证明人已理解内容。管理预览不授teacher/learner阅读；下载审批不替代课次发放。当前支持PDF/DOCX download/original_file，其他用途/交付方式不新授许可。网络预览只有PNG，无PDF iframe/embed/object、清理HTML或原件链接。

## 命令与结果

仓库根执行`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F05-01`：exit 0 / **PASS_F_CONTROLLED**。[机器回执](./runner/receipt.json)、[逐测试JSON](./runner/vitest.json)。

| 子命令（apps/learn工作目录） | exit | 结果 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 0 | TypeScript及路由检查通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt-dir>/vitest.json` | 0 | 195/195，23测试文件，0失败/跳过/todo；新增13个转换/SQL/API/持久及4个UI测试 |
| `node scripts/run.mjs build` | 0 | React/Start SSR/Nitro构建通过，非镜像/部署 |
| `node scripts/run.mjs test:smoke` | 0 | 31组本地回环HTTP/SSR，含3组新增F05断言；持久SQL重开，realCloudCalls=0 |

Node v24.12.0、PGlite0.3.14、Poppler26.05.0、LibreOffice26.8、python-docx1.2.0/reportlab4.4.9；实际工具来自工作区bundled runtime，CJK用系统Heiti TC。部署仅PASS_STATIC_ONLY、imageBuilt=false、flowEnabled=false。www不引用新增core/courses/file-review子路径，此次publicConsumer=false，未重跑www。F05包、02/03精确集合尚未登记，runner测试确保拒绝提前通过。

## 失败、修正与最终复核

[初始失败回执](./preliminary/receipt.json)及完整日志保留。初始sandbox过严使原生Poppler SIGABRT、后续LibreOffice DeploymentException，178既有测试通过但9个新增hook未能运行；调整file-read-data策略及原生运行目录后真实转换通过，未提供无沙箱重试。字体缺字及DOCX继承标题边框经重建、重渲染并逐页视检修正。首次HTTP夹具把排序targets[0]误当smoke-input，增加PDF后SHA断言失败；改按assetId查找，最终31组通过。提交检查将PDF当文本报告其合法xref尾空格，新增限定fixture路径的binary属性保留原始字节；归档日志去末尾多余空行后重新检查通过。修正后完整195/195+check/build/HTTP最终精确F入口通过；无未解决的01阻断缺陷。

## 风险、Gate与移交

- **下一可执行L1-F05-02**：原件HEAD/Range逐请求授权、ZIP作业/租约代次/输入及取消/源替换/委托期限/撤权重检。本轮没有原件字节网关或实际材料包交付。
- F05-03继续完整下载/拒绝/撤销/重批、共享回收/跨科目和生产转换器隔离。macOS本机sandbox不是生产容器；尚无硬RSS/进程数、真实云元数据或SAE/Worker部署证据，不能用网络拒绝单项代替全部隔离验收。
- real模式默认受信输入/登记端口未配置返回503，不读取本地fixture或连接云；部署须显式接入独立最小权限父端，转换进程仍只收文件/无DB或OSS凭据。当前可信父端/fixture owner不等于生产Web身份。
- 空L1库须独立完整001—009→permissions；001/005鉴权定义也更新，旧fixture不自动升级/清库，兼容性失败保留数据并换目录。真实已有数据前向SQL/角色部署在I验证。F03 legacy固定审批并未转为真实图片审阅证明，真实准入前须盘点重批。
- 真实SSO/RDS多连接/角色/OSS/SAE、Node22干净安装/镜像/远端CI在I；性能/容量/恢复及真实教材/教学在P；对外发布RELEASE。以上全NOT_RUN。
- **9个Gate全NOT_RUN**，01受控通过不签发L1-G-F或F05包级通过，不授工具启动或外部发布授权。

[变更文件](./changes.md)与[移交义务](./handoffs.md)。仅修改zhiqiranxyz/，根锁和既有验收证据保持。
