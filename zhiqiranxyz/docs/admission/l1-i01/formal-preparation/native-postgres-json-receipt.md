# 正式 I 候选的原生 PostgreSQL JSON 回归

2026-11-10。正式库的建表与授权输入绑定 `039cd7331af6616e2c1eb9e3745164743489be14`。在隔离检出以该版本为基线修复两个 Learn 原生 PostgreSQL 入口，并生成本机提交 `ee72b2d5460483f05698a30e24cde6ee293841e4`。本次补丁涉及连接适配、生产入口和一项回归，候选 SQL 保持原字节。[适配器](../../../../../.artifacts/learn-i01-formal-candidate/zhiqiranxyz/apps/learn/src/server/platform/database.server.ts) · [回归](../../../../../.artifacts/learn-i01-formal-candidate/zhiqiranxyz/apps/learn/src/server/platform/database.test.ts)

Learn 调用方将 JSON 序列化为文本。`postgres.js` 在显式 JSON 类型位置会再次序列化未指定类型的字符串。两个原生入口现在共用同一连接适配器，将显式 `::json` 或 `::jsonb` 位置的预编码字符串以 PostgreSQL `text` 绑定，由服务端转换。普通文本、对象和空值沿用原参数。

用 `postgres.js` 3.4.9 在开发库 `zhiqiranxyztest` 进行 `verify-full` 只读对照。原入口的合成对象和数组均被 PostgreSQL 识别为 `string`，修复后分别为 `object` 和 `array`，普通文本一致。会话使用 TLS 1.3，以回滚结束。测试只查询合成常量。定向 fixture 回归 4 个文件、44 项通过，覆盖适配器、生产操作、基础权限和下载路径。

干净工作树以 `node scripts/verify.mjs F --task L1-F08` 完成完整 fixture 复验。类型检查、Learn 359 项、www 21 项、58 组 HTTP 检查和构建通过，F 运行对云资源调用为 0。依赖复用了本机已安装的锁定版本，工作区包解析至隔离检出。首次默认沙箱运行无法为转换器检查调用 `/bin/ps`，完整复验在清空凭据的 fixture 环境重跑，项目自身的转换器隔离照常启用。封存摘要为 `e85e88d46c4639497948964dc182c6fb8b17c5e2050a6aaa18e6454bcd67b0c3`。[F 运行回执](../../../../../.artifacts/learn-i01-formal-candidate/zhiqiranxyz/apps/learn/.artifacts/verify/L1-F08/2026-11-10T07-27-20.464Z-adc6e162-02d3-4b9a-89e6-c5e86028b3dc/receipt.json) · [F 封存候选](../../../../../.artifacts/learn-i01-formal-candidate/zhiqiranxyz/apps/learn/.artifacts/verify/L1-F08/2026-11-10T07-27-20.464Z-adc6e162-02d3-4b9a-89e6-c5e86028b3dc/l1-candidate.json)

正式 I 的 4 个文件和 11 项断言仍待接入执行入口。当前 runner 报 `MISSING_STAGE_ASSERTIONS:L1-I01`，最终候选的同 SHA Gate 待登记后复验并绑定。正式 I 为 `BLOCKED`，真实集成为 `NOT_RUN`。[现行准入清单](./resource-admission-v2.json)
