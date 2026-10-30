# L1-F08-01 断言与证据

完整任务runner执行313项/42文件，0失败、跳过或todo；包含新增25项及所有既有适用回归。HTTP为44既有组+F07-02四组+F07-03四组+F08-01六组，共58；www21测试/check/build另行执行。额外的已发布当前课程原生恢复有7项独立检查，不混入313或58的分母。

| 断言 | 覆盖 | 证据 |
| --- | --- | --- |
| F0801-OPS / SUPPORT | 独立运营职责、汇总/去标识审计、默认正文拒绝、本人逐问题7天授权、CAS、处理状态 | runner/vitest.json、http-browser |
| F0801-EXPORT / DELETE / ACCOUNT | 本人记录与文件/来源隔离，显式后果确认，删除立即不可读、相关作业取消；本人恢复不复活旧授权 | runner/vitest.json、HTTP实际原字节SHA及导出JSON |
| F0801-IDENTITY / ERASE | 可信单调/幂等事件、旧Cookie停用；30天清理、物理字节回收、外键完整、删除墓碑、旧邀请重建及失败日志重新关联拒绝 | runner/vitest.json、recovery/restore-receipt.json |
| F0801-RETENTION / ORPHAN | 失败物理删除保持pending可重试、90天最小日志、7天仅无引用个人临时文件，保存草稿不误删；错误个人资产指向课程对象也不回收课程字节 | runner/vitest.json |
| F0801-PERMISSIONS | 实际SET ROLE，Web/ZIP无身份/恢复/清理/角色表权；独立恢复角色通过具名RPC完成删除票据读取及清理 | runner/vitest.json、permissions.sql |
| F0801-RECOVERY / RESTORE-RESTORED / IDENTITY-REPLAY | 实际dump/load与文件字节；最新删除/停用及已合法恢复状态、旧许可/邀请/期限暂停、原账号不可复活 | recovery/restore-authority.json、原生备份及receipt |
| F0801-FENCE / BACKUPS | 错head、缺口、当前教材不符/损坏/过期拒绝；不完整备份不可恢复，版本变化也按30天清理部分字节 | runner/vitest.json |
| F0801-JOURNAL / UNKNOWN / REAL-ARCHIVE | 独立文件/目录fsync、提交前pending/提交后确认、未知结果闭锁；事务回滚不留假序号缺口；无归档的real协议安全变更回滚 | security-archive、runner/vitest.json |
| F0801-MAINTENANCE / DAILY | 单日持久租约/代次、5分钟退避/最多三次、重启不重复；真实原生每日备份及独立权威清单 | recovery/daily-receipt.json、daily-backup |
| F0801-UI / HTTP / BROWSER | 显式操作/CSRF、失败ID与状态、权限丢失隐藏正文、实际两角色页面、本人文件和账号注销/恢复 | http-browser/receipt.json、两个截图、visual-review.json |
| 当前已发布课程独立恢复 | 实际导入/审核/发布和学员DTO，3对象字节、恢复同摘要；再实际发布新修订，旧备份恢复保持quarantined | inspect-current-recovery.mts、current-course/receipt.json及真实原生快照 |
| 最终完整性 | 源/配置/锁/夹具/原件、快照/对象/日志SHA、114任务/38包/9Gate与相对链接、范围和历史完整 | meta-check.mjs / meta-checks.json |

所有身份、课程内容和数据均为明确合成夹具；独立合成角色不是独立人类审核。没有真实云、外部身份投递、性能/RPO/RTO、师生教学或生产发布通过结论。
