# L1-F08-02 断言与移交

本次仅本地受控功能。`tests/delivery.test.ts`共12项，复用正式JS策略/CLI和实际本机Git/文件系统，不替换成另一份测试模型；完整learn旧断言继续回归。

| 断言 | 正反例与实际边界 |
| --- | --- |
| F0802-SCOPE | learn/tool/www/API认证、根锁/Workspace、共享包/脚本/tooling/发布配置传播；未知路径全量，明确无关才空集合；PR不成为发布候选 |
| F0802-MULTI | 临时真实Git仓库三次提交/改名/删除，各单元不同最近发布SHA；push.before不替代完整基准；CLI真实子进程执行 |
| F0802-FALLBACK | 首次、历史缺失、非祖先、Git错误全相关；非法候选拒绝，不fetch；未实现tool命中阻断 |
| F0802-MANIFEST | 多单元完整组合；源码/run/tag/digest/lock/config/base摘要和构建证据；未变单元必须等于实际运行版本，允许不同SHA |
| F0802-GATES | F→I→P→RELEASE证据依赖、准确结果/摘要/源码/组合/环境/配置；缺失、失败、换产物、陈旧均拒绝；前期RELEASE/DONE祖先及摘要 |
| F0802-STALE | 最新main候选与目标配置/当前发布变化、PR/feature及可变tag漂移拒绝；回滚必须显式独立控制 |
| F0802-CAS | 实际本机锁、持久revision、重复/并发拒绝；pending期间新候选不被旧完成覆盖；UNKNOWN跨重启保留且禁止自动清理/重试；不是多实例云锁 |
| F0802-PROBES | API accepted/缺探测/错结果不能成功；精确完整组合证据才提交；失败不改当前成功清单；此为合成输入状态机验收，非真实服务探测 |
| F0802-ROLLBACK | 显式批准绑定目标/当前摘要/旧产物组合；当前schema/jobs/auth/permissions及混合版本接口全部兼容；DDL/内容/授权回退拒绝 |
| F0802-CLI | 不支持deploy命令；缺/坏输入非零；正例本地validate；证据根/符号链接逃逸拒绝；无网络或真实凭据读取 |

GitHub签名服务连接、受保护来源/真实目标事实认证、Flow原生映射/共享持久锁、Node22/转换镜像实际构建扫描、ACR推送/当前tag观测、SAE运行与真实探针/发布单/兼容回滚均须I/P/RELEASE。合成Gate/build/probe文件只有策略输入意义，不签发任何真实Gate；www实际站点部署适配和tool实现未由本任务补齐。
