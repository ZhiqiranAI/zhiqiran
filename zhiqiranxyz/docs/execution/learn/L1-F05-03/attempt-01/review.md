# L1-F05-03及文件包整包受控验收

2026-10-30 Asia/Shanghai。输入main/clean，父HEAD `867c4ac8d0096c9a72dae26930500bf555fd63b3`；依据计划v2.3.16 L1-F05-03及包级标准、技术2.1.12第6/7/11章、PRD1.4.1 R-CLASS-03/04/06/08与R-COURSE-07/08、线下规范1.5.1 AC05/06/15—18适用切片。输出计划v2.3.17、技术2.1.13。owner/reviewer为Codex实现及本地自检，不虚构独立人工或真实教学/生产签收。

结论：**L1-F05-03与L1-F05整包DONE / PASS_F_CONTROLLED**。实际执行01/02/03已登记断言并集；[01](../../L1-F05-01/attempt-01/review.md)、[02](../../L1-F05-02/attempt-01/review.md)历史证据不改。230/230测试、Web及ZIP/preview/collector三个入口构建、36组回环HTTP通过；真实4页PNG逐页视检、两份原件ZIP独立CRC/清单/SHA校验。releaseScope=`L1-file-review-download-ZIP-sharing-collection-isolation-controlled`；**全部9个Gate NOT_RUN**，无真实云/模型、性能、推送/部署/发布。

## 03原子断言与实际证据

| assertionId | 实现与实测 |
| --- | --- |
| F0503-FLOW | 实际Poppler PDF全页PNG→拒绝/原件拒绝→新预览取页明确批准→GET/HEAD原件字节及真实ZIP→撤销→旧命令回执不复活→新nonce重批，原件恢复而旧包继续拒绝；独立zipfile校验 PASS |
| F0503-CROSS | 同字节跨科目必须显式share登记、独立逻辑asset/binding及批准；A批准不能放B，B新批准nonce不同，撤A不撤B；错科目/资产/绑定及学员套用教师入口拒绝 PASS |
| F0503-CLASS | 教师源按对象及已知SHA保留分类，跨科目换ID/MIME、复制新键及替换哈希都不能降为学员原件；无法审阅批准learner用途或打学员包 PASS |
| F0503-SHARED | 隐藏一条路径使该原件/包含该路径的旧ZIP拒绝，另一当前获准引用继续；隐藏最后一处停止交付，字节仍保留，不以“文件存在”授权 PASS |
| F0503-GC | 全科目asset/隐藏绑定/工作稿/当前/派生引用与作业保守重检，明确最后退休后freeze；新asset/binding/draft引用拒绝；真实临时PDF副本删除、幂等重复；临时删除失败保留同ticket并恢复，无未知键删除 PASS |
| F0503-ORPHAN | ZIP上传前限定job/generation登记，1天隔离与活跃租约保护；取消后在规则到期点冻结并实际删私有输出，晚提交无法复活。使用SQL控制时间规则，没有等待1天或测时延 PASS |
| F0503-PREVIEW | Web real模式只排队；独立父端使用受限租约取准确源字节并真实转换/登记2页；旧generation不能读取/提交，新代数只读本任务；批准仍需角色/全页确认 PASS |
| F0503-FAIL | 转换失败状态不登记页面，不授原件或ZIP，不返回原件替代；既有真实加密/超页/危险DOCX反例一并回归 PASS |
| F0503-SQL | Web/ZIP Worker无共享/退休/回收/转换领取或表权限；conversion只有4租约函数且实际完成真实PNG，collector只有next/prepare/finish并保留仍引用对象；SQL/对象身份不注入原生子进程 PASS |
| F0503-ISOLATION | 实际沙箱子进程无DB/OSS/STS环境，FD3关闭、私有文件与父进程探测拒绝、本地socket拒绝；network*拒绝也覆盖元数据通路，仅探回环哨兵，未接触真实元数据地址。见[实际环境证据](./artifacts/isolation.json) PASS |
| F0503-LIMIT | CPU20秒/文件64MiB/FD128实际读取受限值；聚合RSS/进程数/截止监控分别以受控较小阈值真实触发，杀进程组且统一exit124，无原件回退。见[三项拒绝记录](./artifacts/limit-probes.json) PASS（本机控制，非内核硬RSS/逃逸或性能证明） |
| F0503-CONTAINER | Linux固定本地镜像摘要/pull=never/network=none/read-only/cap-drop/nonroot/memory/swap/pids/ulimit及限定job挂载，未知二进制/标签/UID0拒绝；Converter.Dockerfile无应用/DB/OSS SDK。配置断言PASS；实际容器/SAE兼容隔离执行端NOT_RUN |
| F0503-UI | 待转换只有状态，无img/原件fallback；明确刷新后才查看真实页、确认重新清空，原01/02失权/失败清旧视图回归 PASS |
| F0503-HTTP | 构建服务新增2组、总36组：撤DOCX后HEAD/Range/旧预览拒绝，旧成功命令不复活；真实重新转换→拒绝→新预览新nonce批准、旧nonce409、新原件Range和新ZIP可读、旧包仍403；新ZIP独立打开 PASS |
| F0503-PERSIST | 实际PGlite文件目录关闭重开保deleting ticket、继续成功删除、再重开保持deleted且不重复物理删 PASS |
| F0503-FENCE | 引用写入/退休/删除准备修改同一独立reference epoch；添加跨科目引用后原批准仍有效，不污染文件语义指纹。REPEATABLE READ真实多连接竞争/死锁重试留I，本地状态断言PASS |

跨科目复用的是物理不可变字节，不是另一科目的逻辑资源或审批。教师分类保留针对已知原件字节/已登记来源，不声称自动识别任意文件的全部内容或发现未声明来源；后续实际生成器须继续完整登记依赖。只隐藏的资源仍属引用，需受信管理身份明确退役且无当前/工作稿/派生引用后才回收；个人成果不走此退休函数。引用围栏使并发写入触及同一物理行，旨在将旧快照竞争转为可重试序列化错误，未以单进程结果签发RDS竞争通过。

## 01/02整包回归

| 范围 | 本次执行 |
| --- | --- |
| 01 当前文件用途/受众/交付条件、真实PDF/DOCX图片审批 | 13项SQL/API/转换与原4项UI全部回归；本轮另有排队状态刷新UI；全部实际PNG已生成并视检4页 PASS |
| 02 原件HEAD/Range/取消、限输入/委托/租约ZIP、教师备课与持久恢复 | 原16项网关/SQL/Worker及3项UI、原3组HTTP全部回归，实际ZIP独立解析、三服务最小权限与当前重检 PASS |
| 管理审核→学员真实字节交付 | HTTP沿用同账号会话/重启后重新SSO，完整重批新原件/ZIP；取消/撤销/旧nonce/错误角色拒绝，不以按钮隐藏或固定元数据代替字节链路 PASS |

[真实预览视检](./visual-review.json)、[原件ZIP独立解析](./archive-review.json)。www不引用本包新增独立core子路径，publicConsumer=false，本轮未重跑www。

## 实际命令与结果

仓库根：`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F05`，exit 0 / **PASS_F_CONTROLLED**。此命令实际取01/02/03并集；[机器回执](./runner/receipt.json)、[逐测试JSON](./runner/vitest.json)。

| 子命令（apps/learn工作目录） | exit | 结果 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 0 | TypeScript及路由检查通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt-dir>/vitest.json` | 0 | 230/230、27文件，0失败/跳过/todo；新增12项生命周期/回收/父端/持久/围栏测试、3项隔离测试及1项UI |
| `node scripts/run.mjs build` | 0 | React/Start SSR/Nitro，以及ZIP index.mjs、preview.mjs、collector.mjs三独立构建入口通过；非镜像/部署 |
| `node scripts/run.mjs test:smoke` | 0 | 36组真实回环HTTP；独立复制构建后三入口拒绝fixture，客户端无SQL/凭据/Worker代码；realCloudCalls=0 |
| Python stdlib zipfile（测试/HTTP及归档复核） | 0 | flow.zip为实际批准PDF原件，reapproved-http.zip为实际重批DOCX；CRC、清单、原件大小/SHA匹配 |

Node24.12.0、PGlite0.3.14、本机Poppler26.05.0/LibreOffice26.8；F启动器白名单环境/远端网络拒绝。部署仅PASS_STATIC_ONLY，flowEnabled=false、imageBuilt=false。未读取生产凭据、real启动、构建或拉取容器镜像、使用真实元数据服务或新增云服务。没有吞吐/实际时限达标或教学性能结论。

## 缺陷与最终复核

[首轮失败证据](./preliminary/receipt.json)保留：测试夹具grant位置列序错误、两条unknown结果类型、回收审计漏必填服务身份和沙箱探测未捕获PermissionError已修正；首轮222/227通过。第一次整包HTTP误期待被撤销旧记录变stale，实际设计保留revoked决定历史；改断言不改授权。归档检查发现超限后重复killpg导致清理诊断错误（之前测试仅检查拒绝），已做幂等并要求三项exit124；最终证据无清理异常。

复核还加入跨科目已知教师SHA分类（含复制新键/源替换）、全域引用围栏、退休原件自动候选及输出预登记/隔离、最小conversion/collector角色、实际删除和重启恢复。最终源码/配置/锁/fixture与回执已对齐，见[fingerprints](./fingerprints.md)。源码、文档与证据同一提交记录，不循环写自身SHA；无本任务/包级受控范围未解决阻断。

## 未决风险、Gate与下一项

- **下一可执行L1-F06-01**，F04/F05依赖DONE；讲义阅读、双窗口/翻页/工具切换回位、学员材料实训及项目续作。本轮不自动继续。
- **所有9个Gate NOT_RUN**；本机F包DONE不代替L1-G-F、工具启动或生产/发布许可。计划已同步五包/15子任务DONE，其余33包/99子任务未开始。
- 本机macOS资源监控不是内核硬RSS、容器逃逸或任意恶意解析器安全证明；Linux容器只验证命令/镜像定义，本机无运行时。真实OCI/镜像/内核边界及SAE兼容受控执行端仍NOT_RUN。现有Web/Worker镜像不因此自动有容器执行能力；I若无法提供符合既定SAE架构的隔离端，保持阻断并复核适配，不无隔离回退或新增云服务。
- 真实RDS多连接竞争/序列化和死锁重试、独立Web/ZIP/conversion/collector身份、001—011或已有数据前向SQL、SSO/OIDC/OSS私有传输/删除和元数据策略、Node22干净安装/镜像/远端CI仍交I01/I02。旧fixture鉴权定义不兼容时保留数据并另选目录，不仅补011沿用旧001/004/005/009。
- 本地实际回收通过不授权生产删除；生产保留期限/引用恢复/孤儿列表及运维调度在F08/I/P复核。仅处理已登记对象或固定作业输出，未知文件不扫描删除；本轮没有删除真实云对象。
- 容量/传播/恢复指标、全部性能和真实教材/教学在P；推送/部署/外部发布在RELEASE。F03遗留固定审批不追认为图片审阅证据。

[变更清单](./changes.md)、[移交义务](./handoffs.md)、[本地最终审查](./final-local-review.json)。仅改zhiqiranxyz/，根锁与历史回执不变；无推送/部署/对外发布。
