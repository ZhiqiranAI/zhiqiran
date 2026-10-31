# 共享 AI 事务执行域

L2-F09-02实现公共`xyz_ai_*`权威表和事务服务，供tool及未来learn教练共用同一物理PostgreSQL数据库；没有模型SDK、fetch、浏览器接口或内存计数器。教练仅做受控契约消费者验证，不声明L3业务已实现。

`Driver.transaction`必须把所有query固定在同一连接并正确COMMIT/ROLLBACK。所有额度/作业变更先锁`xyz_ai_control(id=1) FOR UPDATE`，使用READ COMMITTED；多进程一致性依赖数据库行锁而非Node进程锁。不可把不同应用指向不同数据库后声称共享额度。该粗粒度锁用于正确性，吞吐/跨实例/RDS角色与TLS交I/P验证。

`createExecution`由域钩子提供当前权限、领域创建、步骤顺序、有效输出持久保存和安全事件，派发与成功结算仍在共享域。成功保存、父终态、预留释放/结算与领域步骤/事件在同一事务；钩子内不得发模型或其他外部副作用。trusted server输入不会直接暴露给浏览器。租约claim绑定engineBuild/owner/epoch，原排队与执行截止各120秒，续租/重领不延长期限。持有未确认结束attempt的租约到期后进入uncertain，只能查询/对账，不能自动重排。

金额为整数最小货币单位，价格版本与每次保守费用上限冻结于请求。`xyz_ai_policies`预算必填，不由生产启动器设默认预算。default/evaluation必须显式分开，评测scope不能由浏览器选择；全局执行5/排队100及用户6次/分钟仍跨scope保护。工具每天10成功/30派发、教练20/60，工具与教练各最多1个活动父请求/用户，两类合计最多2个。日界为Asia/Shanghai。各toolId不分拆余额。

`dispatch`是一个逻辑供应商操作与唯一provider_key；`attempt`是每次准备发送/传输恢复。normal最多1次（compare两步），父请求最多1次追加尝试。已知临时未受理或配置明确保证同键不会重复执行时，传输恢复复用dispatch/key并新增attempt。仅optimize/iterate正常完成但结构无效时可格式修复，新dispatch关联原输出摘要；与传输恢复共用追加上限。unknown、截断、空输出/变量缺失、语义不满意不可触发修复。

SQL提交与外部发送无法原子完成，因此attempt先保存send intent/席位/费用预留，回执再确认send。未知发送窗口保留为未确认意图，按派发上限保守占用，不能冒充实际发送已确认或0次调用。`send_intent`、`transport_send_confirmed`、`provider_receipt`分别记账；只有可信Worker在调用transport前证明尚未调用时，才可`notSent`释放该意图。`sendOnce`每次调用注入传输一次，不实现SDK隐式重试；F10传输适配器仍须证明底层SDK重试关闭。已向供应商发出的请求不返还派发次数。

费用按逻辑供应商操作结算，provider+operation ID唯一；重复同内容receipt幂等，冲突拒绝，同操作不同用量回执不重复记费用。未知用量保留cost_reserved，`usageUnknown=true`不能把账本amount占位0当实际0费用。已知结束但用量缺失可释放执行席位，费用仍保守占用；迟到实际费用完整保存，超预留/超预算不截断，阻断后续派发。父取消/超时/uncertain/撤权仅释放成功预留及父请求席位，不能释放供应商席位/未知费用。AbortSignal、HTTP断开、租约过期或进程重启均不是供应商结束证据。`reconcile`仅消费可信结束/用量证据，不发模型、不交付迟到输出、不恢复父状态或成功次数。

[SQL](./db/001-execution.sql)是显式追加变更，不建迁移历史表、不DROP/清库；已存在同名表须在隔离I中先验证兼容差异再前向应用，不能盲目重跑。运行角色不是browser或全局admin；仅可信域服务持表权限，部署前显式授予最小权限并验证撤销PUBLIC访问。当前本地PGlite验证正式SQL与事务路径，不代替原生PG并发、RLS/角色、网络或真实供应商证据。
