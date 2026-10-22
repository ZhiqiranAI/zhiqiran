# OSS 服务端适配器本地检查

日期：2026-10-22。父提交：`5913ebf`。本记录与对应源码由同一个Git提交收录。

本次范围：同步xyz根环境模板，添加共享OSS配置校验和服务端适配器，接入xyz API/www的开发环境加载器，固定SDK依赖并同步两份锁文件。FDE业务应用未初始化，FDE-004仅共享底层部分完成，不表示该任务或网站Gate通过。

## 检查结果

| 检查 | 实际命令/操作 | 结果 |
| --- | --- | --- |
| 平台类型 | 根目录`node_modules/.bin/tsc --noEmit --rootDir zhiqiran-shared -p zhiqiran-shared/packages/platform/tsconfig.json` | PASS |
| 平台声明构建 | 根目录`node_modules/.bin/tsc -p zhiqiran-shared/packages/platform/tsconfig.json` | PASS |
| shared测试 | shared目录`../node_modules/.bin/vitest run --config vitest.config.ts` | PASS，21文件/112项，其中新增OSS测试55项；见[输出](./shared-tests.txt) |
| xyz API类型 | API目录`../../../node_modules/.bin/tsc --noEmit -p tsconfig.json` | PASS |
| xyz API测试 | API目录`../../../node_modules/.bin/vitest run --config vitest.config.ts` | PASS，8文件/21项，其中新增环境加载2项；见[输出](./api-tests.txt) |
| xyz www类型 | www目录`../../../node_modules/.bin/tsc --noEmit -p tsconfig.json` | PASS |
| xyz www测试 | www目录`../../../node_modules/.bin/vitest run --config vitest.config.ts` | PASS，10文件/19项；见[输出](./www-tests.txt) |
| xyz API/www构建 | 分别在应用目录执行`../../../node_modules/.bin/vite build` | PASS；见[API](./api-build.txt)、[www](./www-build.txt) |
| 冻结锁文件 | 根目录及components目录分别用本机pnpm 10.25.0执行`install --lockfile-only --offline --ignore-scripts --frozen-lockfile --config.manage-package-manager-versions=false --config.package-manager-strict=false` | PASS；仅补SDK依赖图，不重解其他latest依赖；未验证全新环境安装 |
| Node入口 | Node+tsx loader导入`platform/node-entry.ts`，使用固定假STS配置构造适配器并生成对象键 | PASS；未执行对象操作 |
| 浏览器产物 | 扫描API/www `.output/public`，检查构建时注入的假凭据标记及OSS凭据变量名 | PASS，分别10/18个产物，无标记；不代表FDE网关验收 |
| 静态基线 | `node scripts/check-rds-baseline.mjs`、文档相对文件链接检查、`git diff --check`、变更TS/JSON的Prettier检查 | PASS |

测试总计152项，均为本地测试。OSS专项使用注入的模拟客户端/角色提供器；另有一项使用真实SDK请求组装并替换HTTP传输，验证私有ACL与禁止覆盖头，没有向OSS发送请求。覆盖显式凭据选择、角色刷新回调、失败不降级、前缀校验、SHA-256、大小限制、HEAD/Range、上传与下载取消、消费者断开、SDK错误及流错误脱敏、受限删除和分片中止。

构建时显式置空`DATABASE_URL`、`DIRECT_DATABASE_URL`、`FDE_STORAGE_PROVIDER`，三个STS字段仅注入固定测试标记。未修改真实`.env.local`。路由生成器的非任务文件差异已移除；移除后再次检查API/www类型通过。保存的构建/测试输出已去除终端控制符和尾部空白，整理为纯文本。

## 修复过程与限制

首次平台类型检查失败：`@types/ali-oss`将运行时可选的上传回调/元数据标记为必填，并将响应头标记为`object`。核对已锁SDK实现后，仅在上传选项处添加有说明的类型断言，响应头经字符串筛选后投影；修正后类型检查及声明构建通过。

www构建仍有URL静态解析与既有skill模块Node内置包浏览器外部化提示（输出中保留），构建退出码为0。本次没有修改这些模块，也不据此声称它们的运行时验收通过。

以下检查均为 **NOT_RUN**，由本次任务范围排除：云资源创建；真实OSS上传/下载、匿名及未授权身份拒绝；ECS元数据、真实RAM身份、STS过期与刷新；桶ACL、阻止公共访问、RAM/Bucket Policy、生命周期；FDE审批、撤销、引用安全回收、业务网关和部署验收；RDS初始化、连接、业务和权限验收。没有读取或迁移旧数据库数据，没有创建迁移记录表。

适配器只提供存储原语；业务鉴权、引用重检、发布失败补偿、HTTP状态和重试由FDE后续接入实现。下载在等待SDK响应头期间收到中止时，会在响应返回后关闭流，单次SDK请求超时配置30秒；不声称能立即取消尚未取得响应的请求。
