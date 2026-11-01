# L2-F01-01 个人自学权益

本文说明01个人授权切片；F01权益、三种媒体及个人前置/结果契约已在03受控完成，实际提交/评价/导师任务闭环仍由F03接入。`/workspace/courses`提供登录后的课程起点和本人权益；`/manage/enrollments`由当前课程people_admin管理领取规则、授予、续期与撤销。无需创建班级、课次、成员或统一开班日。WWW既有公开目录仍保持准备中，不因个人授权切片宣称课程上线。

SQL017显式增量扩展，授权仍使用现有learn_enrollments及自学访问解析器。自学offering可以配置人工授权（默认拒绝领取）或登录领取、首次领取后1—3650天；一天为24小时。领取前展示期限规则，截止时刻不再有效。仅当前已发布的自学正文起点可领取：有当前self_paced课程、可见无环路径、published学员read绑定和非trial正文、入口没有个人前置。不会隐式创建offering或将线下课程改成自学。实际内容生产/批准仍由后续任务完成，完整个人前置图校验已在03受控实现。

重复领取只查询当前有效的既有授权，不延长期限；到期、撤销或尚未生效的授权不能靠再领取重置。规则修订有CAS，旧规则不能被无提示接受，规则变更不修改已有期限。人工授予按具体账号、课程范围和生效/到期时间；恢复复用同一enrollment ID，个人目标与记录不删除，不借用班级进度或发放。存在多个历史自学授权身份时失败关闭，交人工核对，不自动合并/删记录。

管理写入带requestId与expectedRevision；持久请求摘要绑定完整命令。未知提交仅确认原请求，响应标记replayed并重新查询当前状态；旧grant/policy请求重放不会重新执行，后续撤销/恢复不会被覆盖。当前职责撤销后连旧请求也拒绝。所有写入按offering→policy→enrollment锁顺序，避免外键锁与advisory锁反转；生产PG竞争和序列化重试留I，不能将PGlite串行测试作为多实例证明。

API均private/no-store，必须当前会话，写入同源CSRF及16KiB受限JSON，严格拒绝owner、class、session、clock等客户端字段：

- `GET /api/self/courses`：当前可用的自学起点及本人授权，其他人的ID不返回，正文/对象地址/教师资料不返回。
- `POST /api/self/claim`：offeringId/expectedPolicyRevision，时间和owner均来自服务端。
- `GET/POST /api/manage/enrollments`：仅当前课程人员管理员。policy、grant、revoke命令分别使用严格schema；编辑/教师/运营身份不会自动获得授权管理权。

有效期和撤销由既有服务端SQL访问解析器检查，原件下载另需文件用途批准。权益变更取消同enrollment的旧后台/ZIP任务，续期不复活旧任务。现有课程AI/provider编排尚未接入，不将本项的作业撤销测试声称AI服务验收。授权到期本身没有删除作业：Worker取源与最终提交仍按当时授权检查；续期也会取消旧请求。

授权及规则写入沿用现有安全日志与独立归档包装；真实模式无法归档则失败关闭。恢复流程原有规则会停用全部授权，新钩子将所有登录领取规则关闭为manual_only，必须重新人工核对开启，防止旧备份回滚撤权。Web/Worker无表写权限、无恢复/受控时钟helper权限。

`learn_self_claim_at`是撤销PUBLIC执行权的DB owner受控时钟切口，Web只获无时间参数的learn_self_claim；生产路径始终使用statement_timestamp。7天验证在owner受控调用中令A的领取时刻为当前时刻减7天、B为当前时刻，验证个人起止差7天及当前真实SQL读权限；不伪造审计时间、不代表真实日期学习观察。另以真实数据库当前时间边界验证到期拒绝。浏览器演练使用同日真实本地领取，另进程重开持久目录，不能冒充7天真实试点。

运行 `node scripts/verify.mjs F --task L2-F01-01`：全learn受控回归、Web/Worker构建、原HTTP及本项真实浏览器与重启。只登记01，F01整包/02/03与真实I/P仍拒绝。前置仅接受039cd733原L1-G-F的精确PASS/READY回执，不改写Gate或旧证据；F11候选不充当L2-G-F。


## F01-03接续状态

F01-01/02/03与整包已完成受控复核，当前个人前置图和三类结果契约见[接口说明](./personal-prerequisites.md)。旧回执保留原切片边界。F03实际提交/评价/导师工作流、F02账号跨设备进度及所有真实I/P/发布仍未验。
