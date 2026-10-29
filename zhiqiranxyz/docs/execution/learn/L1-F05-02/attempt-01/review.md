# L1-F05-02 单文件HEAD/Range及委托ZIP受控验收

2026-10-30 Asia/Shanghai。输入main/clean，父HEAD `15cec2e286b86861dc4fe713dd7962bc8775ef66`；依据计划v2.3.15 L1-F05-02、技术2.1.11第6/11章、PRD1.4.1 R-CLASS-03/04/06/08与R-COURSE-07/08、线下规范1.5.1 AC05/06/15—18适用下载/任务切片。输出计划v2.3.16、技术2.1.12。owner/reviewer为Codex实现及本地自检，不虚构独立人工、真实教学或生产签收。

结论：**L1-F05-02 DONE / PASS_F_CONTROLLED，F05 IN_PROGRESS**。01历史证据保留，03/整包未验收；**9个Gate全NOT_RUN**。releaseScope=`L1-single-file-gateway-and-delegated-ZIP-jobs`。214/214测试、Web与独立ZIP Worker构建、34组本地HTTP及独立ZIP解析均通过，零真实云，无推送/部署/外部发布。

## 原子断言与实测

| assertionId | 实现及实际结果 |
| --- | --- |
| F0502-HEAD | 固定learner/teacher原件入口，先会话/AccessService/精确binding/当前批准再元数据；HEAD不取流、忽略Range，正确长度/ETag/attachment/no-store，无302或先行304 PASS |
| F0502-RANGE | GET闭区间/开放结尾/后缀、截上限返回206与精确Content-Range/长度/字节；If-Range失配当前全文200，多Range/无效/越界/数值溢出416，未鉴权先拒绝 PASS |
| F0502-AUTH | 每次HEAD/GET/Range重验中央会话、同事务当前身份/权益/绑定/审批及传递依赖。伪role、错binding/本人权益、无权teacher入口、旧Cookie、未知额外查询拒绝；未授权时不调用私有对象端口 PASS |
| F0502-TEACHER | 教师当前read职责加teacher/download绑定及批准后可在学员课次未开放时取原件并打包；管理预览/学员不能套用；关闭学员课次/撤别的学员权益不取消独立教师包，撤教师职责再恢复旧包仍canceled PASS |
| F0502-CANCEL-STREAM | 请求AbortSignal及响应body.cancel均关闭实际上游流，长度计量/大小不符拒绝；对象错误不泄漏私有键或原始栈 PASS |
| F0502-ZIP | 同一Worker代码真实流式生成ZIP STORE/CRC/data descriptor和manifest；[实际ZIP](./archive/actual.zip)由独立Python zipfile打开，CRC/每文件大小和SHA匹配[校验记录](./archive/acceptance.json)；ZIP没有对象键 PASS |
| F0502-LEASE | 默认单重ZIP槽，最长300秒且不超委托、最多3次尝试、重领generation递增；旧worker/代数读输入403、晚提交冲突；第三次后失败，不能重启无限重试 PASS |
| F0502-DELEGATE | 委托最长900秒且<=创建时会话期限，无Cookie；过期/取消/源替换拒绝输入和提交，幂等旧请求不续期/复活，完成后取包使用当次SSO及当前源授权 PASS |
| F0502-INPUT | 严格1—16个同科目确切asset/binding、总原件64MiB，浏览器不可写源键/URL/Cookie；重复binding/个人或错本人素材/篡改幂等参数拒绝；内部仅返回当前租约的固定清单 PASS |
| F0502-REVOKE | 当前批准、权益/成员/职责/班级课次/个人条件撤销使相关旧任务永久canceled；恢复旧事实也不复活；源generation/条件/nonce/依赖改变使旧包再次读取拒绝 PASS |
| F0502-OUTPUT | 每个原件流式SHA及大小匹配，输出固定job/generation不可变私有键、流式SHA与传输确认一致后再同事务登记完成；晚提交/任意输出键/错误源哈希不产生可读包；不建普通personal asset绕过源授权 PASS |
| F0502-PERSIST | 实际PGlite文件目录关闭重开保任务/代数/完成状态；HTTP服务重启同时保私有ZIP字节，重新SSO后Range获取ZIP签名；其他用户即使同科目也不能读取 PASS |
| F0502-SQL | Web仅enqueue/status/cancel/download/index，无表读/claim/input/complete；Worker不能enqueue/冒充浏览器，独立SET LOCAL ROLE learn_worker_runtime可实际生成并登记ZIP PASS |
| F0502-UI | 3个jsdom用例：挂载不发任务，固定角色文件链接仅binding/context；明确创建传CSRF/固定输入，刷新成功才显示ZIP，取消/失权清旧链接且不自动重放 PASS |
| F0502-HTTP | 新增3组、总34组真实回环HTTP：当前实际批准DOCX HEAD/Range、416和错角色/CSRF拒绝；异步实际ZIP与本人状态、私有字节；服务重启后重新登录Range仍有效、取消后HEAD/Range均403 PASS |

Web无浏览器claim/complete/任意对象URL入口。课次材料和师生当前课程页显示实时过滤清单，教师入口不接受前端切换管理权限。ZIP只组合已经逐件批准的原件及清单，不借网页/母稿批准导出新的PDF/DOCX。所有源按固定使用路径重检，不能借另一合法引用替被隐藏的包含项授权。已开始传输的获准响应不宣称可远程收回；新请求必须重检。

## 实际命令与结果

仓库根执行`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F05-02`：**exit 0 / PASS_F_CONTROLLED**。[机器回执](./runner/receipt.json)、[逐测试JSON](./runner/vitest.json)。

| 子命令（apps/learn工作目录） | exit | 结果 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 0 | TypeScript及生成路由通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt-dir>/vitest.json` | 0 | 214/214，25文件，0失败/跳过/todo；新增16个SQL/网关/Worker/持久/原件/ZIP测试与3个UI测试 |
| `node scripts/run.mjs build` | 0 | React/Start SSR/Nitro及独立.output/package-worker构建；依赖打包及.mjs chunks，非镜像或部署 |
| `node scripts/run.mjs test:smoke` | 0 | 34组实际本地HTTP，含原审批真实PDF/DOCX转换回归；私有ZIP服务重启及客户端SQL/认证/worker代码排除；realCloudCalls=0 |
| Worker产物/启动器检查（smoke中） | 0 | 复制产物到无node_modules临时目录后明确WORKER_REQUIRES_EXPLICIT_REAL拒绝fixture；生产启动器明确PRODUCTION_REQUIRES_REAL_WITHOUT_FIXTURE拒绝，无real启动 |
| Python stdlib zipfile（新增ZIP测试及证据归档） | 0 | 打开实际ZIP、testzip CRC正常、清单指向原件且大小/SHA一致，未测吞吐/时限达标 |

Node v24.12.0、PGlite0.3.14；原审批回归使用本机Poppler/LibreOffice。F启动器白名单环境、禁止.env与远端网络，只允许本地回环。SDK通过服务端显式OIDC桥接共享适配器，F只注入本地端口；没有真实凭据读取/刷新或云调用。部署仅PASS_STATIC_ONLY、flowEnabled=false、imageBuilt=false。www不消费新增core/courses/downloads独立子路径，publicConsumer=false、未重跑www；F05整包和03未登记/未验收。

## 缺陷及最终复核

[首轮日志与回执](./preliminary/receipt.json)保留：nullable lease在闭包的TypeScript缩窄和两条未用测试导入已修；首轮211/212通过，换源已触发取消而测试误期待完成接口返回canceled，已改验证旧租约冲突及SQL持久canceled。首次构建因Nitro中间产物路径导致credentials模块解析失败，Vite显式定位当前应用已安装模块后Web/Worker构建通过，根锁及依赖未变。复核将撤销定位缩小至相关用户/科目/班级/课次/权益/角色/绑定，补测独立教师包不受学员课次关闭影响；另补最小Worker角色实际执行和独立构建启动拒绝。

最终214/214、完整精确F及额外归档/文件/指纹复核通过；无01/02本切片未修复阻断。源码/配置/锁/fixture指纹见[fingerprints](./fingerprints.md)，源码/文档/证据由同一Git提交记录，不循环写提交自身SHA。

## 未决风险、Gate与下一项

- **下一可执行L1-F05-03**：串联真实审批图片→原件/ZIP下载→拒绝/撤销/重新批准与旧nonce、共享回收/跨科目，完善转换器无DB/OSS/元数据通路及超限不回退原件，并跑F05包级并集。本轮不把02局部反例当03或整包DONE。
- 失败或取消的输出始终私有、未登记或无可读普通asset，不交付；物理私有孤儿/已取消包回收仍待03/F08引用重检。此次没有删除真实对象，也不声称旧文件已物理删除。
- 实际RDS多连接/锁序、repeatable-read序列化/死锁恢复、Web与Worker独立角色、SSO/OIDC/OSS传输及取消/STS刷新、Node22干净安装/镜像/远端CI留I01/I02；本地PGlite单进程不等价。
- 当前010/permissions由独立管理身份应用；空L1完整001—010，真实现有数据前向兼容及生产身份配置留I。Web real只入队，独立Worker常驻入口已打包但未部署/real启动。固定本地对象目录不能当生产存储。
- F05-01本机转换器仍无生产容器/硬RSS/进程数/真实元数据隔离证据，留03/I；ZIP Worker打包通过不替代原件转换隔离。性能/并发/容量/恢复和真实教材教学在P；外部发布须RELEASE授权。
- **全部9个Gate NOT_RUN**，无阶段放行/工具启动/生产或外部发布授权。任务/文档已同步14子任务DONE，100未开始，F05 IN_PROGRESS。

[完整变更](./changes.md)、[移交义务](./handoffs.md)。仅修改zhiqiranxyz/，根pnpm-lock.yaml与历史验收证据不变，无推送/部署。
