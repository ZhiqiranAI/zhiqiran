# 人工目标、可用时间与原始基线（L2-F02-01）

本项完成本人手工建立目标、逐步补充场景/受众/成果/完成标准/时间容量，以及追加本人原始基线文本。独立工具用户无需课程授权；保存目标不会创建enrollment、班级、课次、能力结果或课程解锁。F02-02账号阅读/播放/草稿/任务状态、F02-03暂停恢复/多客户端续学冲突仍未实现，不以本项目标CAS及持久化测试代验这些完整工作流。

## 页面与最少人工输入

登录工作台进入“个人目标与原始基线” `/workspace/goals`。最少只需本人填写目标；每周可用分钟留空保存为null（未知），0明确表示当前没有可用时间，不自动推算计划或欠课。其他场景、受众、成果、本人完成标准和时间说明可稍后补齐。既有legacy目标保持原目标文字且profile=null，只有本人主动填写后才形成结构化计划，不把缺失时间默认为0。

默认不关联课程。用户可以显式选择已经拥有的当前自学权益，后台检查本人/开设模式/有效期及当前课程。它不领取、授予或恢复权益。原关联课程失效后，本人仍可查看和修改个人记录、保留或解除原关联；不能借此访问失效课程或取得新授权。

基线为本人自选任务、本人选择的状态（自述已完成/不会/未完成）、原始文本、本人记录耗时、允许工具、实际工具说明及显式未由AI代写/回填的声明。表单不从目标或课程自动生成基线，不预选完成状态或勾选声明。不会/未完成可保存空文本与未知耗时；自述已完成要求非空原文和本人填写耗时。未填写实际工具仅表示未填写，不推断未使用工具。

原文按输入精确保留换行，不截断、不按Markdown执行；显示为转义文本。当前只保存文本，不上传、下载或抓取任意附件。每条基线追加保存，并冻结当时目标/可用时间/关联及goal_revision；目标改写不覆盖旧原文或快照。自述状态不代表能力验证，也不写learn_task_outcomes或可信前置回执。

`self_reported_manual`表示本人声明和人工表单输入路径，不是内容溯源鉴定。服务端拒绝source/model/owner/coach等代写字段，Worker/评价角色无该写入口，但无法检测站外AI文本被用户粘贴并错误声明。实际教练、评价、任务成果和人工复核属于后续F03/L3/I/P。

## API、并发与未知结果

所有端口固定learner本人，当前SSO会话、账号状态和写入同源CSRF复验，响应private/no-store、nosniff、no-referrer。

- `GET /api/personal/goals[?before=goalId]`：本人目标列表，每页50条；nextCursor继续读取旧目标；包含最多100项当前可选自学权益的安全标题/身份。列表不返回基线原文。
- `GET /api/personal/goals/:goalId[?before=seq]`：当前计划及基线，每页20条；nextBefore继续读取最早原始版本。先校验本人目标，不能使用另一账号的游标/ID读取正文。
- `POST /api/personal/goals`：64KiB UTF-8 JSON、严格schema。create为服务端分配目标ID；update/baseline要求goalId与expectedRevision；所有写操作必须requestId。其他方法/owner/source/class/session/AI字段拒绝。

profile字段：objective最多2000字符；minutesPerWeek为null或0—10080整数；scenario/deliverable/criteria/timeNotes最多2000，audience最多1000。基线prompt最多4000，work最多20000，elapsedMinutes为null或0—10080整数，允许/使用工具各最多2000。字符上限和JSON字节上限独立适用，不以截断适应请求。

账号行锁后锁本人目标，避免与账号停用/删除及同账号并发编辑冲突；关联新权益时锁定当前本人enrollment。基线追加不改目标修订；旧目标版本不能无提示附加新基线。结果原文只有append端口，Web不能UPDATE原始行。相同requestId/摘要返回同一目标/基线；不同正文重用ID冲突，重放不覆盖后来改写。已删除目标不通过旧命令恢复。

页面对409/校验失败保留填写，显式读取最新修订不替换未保存草稿；未知结果只能确认完全相同的原请求，禁用切换与新写入，成功后重新查询当前本人状态。未保存填写只在当前组件内存，既不自动上传也不落localStorage；离开页面会丢失，保存前有提示。会话/访问变化移除私有原文、填写和未确认payload；旧异步结果不能重新填回另一身份。此处是目标写入的安全基础，不宣称已完成F02-03的全部恢复/跨设备流程。

## SQL、角色、隐私与恢复

SQL020是显式、可重复的增量；真实启动不执行DDL/种子。沿用learn_goals的owner/可选enrollment/revision/deleted与既有目标读取、作业取源和删除协议，新增learn_goal_plans、learn_goal_baselines、learn_goal_commands。新表启用RLS、撤销PUBLIC与直接Web/Worker表权限；Web仅可执行带当前身份检查的index/detail/command/export facade，原始data/actor/purge helper不开放。实际角色测试从事务入口SET LOCAL ROLE，再经正式createDatabase身份初始化调用服务。

本人账户导出增加personalGoalPlans，包含本人计划、原始文本/快照/来源声明，不含他人数据。软删除即隐藏并取消相关作业，30天内本人恢复保留原始基线；到期清理或注销时，目标objective被既有协议清空并deleted，触发清除计划、基线原文/快照和命令响应/摘要。无新user FK阻断既有账号匿名化。恢复重放purged删除也触发清理；未准入恢复保持失败关闭。

新行复用安全日志/独立归档，仅记录摘要，不在安全日志放原始基线。真实PG并发/事务重试、多实例、SSO、角色部署、恢复备份与目标容器留I；目标/基线真实有效性、使用观察和性能留P。文档/本地fixture不提升Gate。

## 本地复现

Node24.22.1，在apps/learn：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/run.mjs test:goals
node scripts/verify.mjs F --task L2-F02-01
```

阶段runner要求原F01整包sourceBound回执和候选的精确SHA/摘要及祖先关系，并回归权益、实际媒体、个人前置三个浏览器，再执行本人目标/原始基线浏览器。新浏览器只允许localhost，观测夹具仅读取账本；所有目标/基线/领取/撤销写入均走正式页面/API。未知响应演练先让真实POST提交再丢弃响应，随后确认相同请求，验证只有一条原始记录；另有双用户、原文转义、不会/未知耗时、目标修订、实际服务器/PGlite目录重启、课程撤销、导出、窄屏和当前会话失效检查。无真实云、模型或外部发布。
