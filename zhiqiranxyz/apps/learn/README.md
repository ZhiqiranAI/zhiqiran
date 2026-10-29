# @zhiqiranxyz/learn

L1-F02-01/02：TanStack Start / React / Nitro 学习应用入口及公共持久层。当前交付SSR、路由、同源认证API、中央认证适配器，以及SQL/事务、AccessService、私有对象和持久作业端口。课程业务尚未开放；应用接入持久层与完整阶段runner由F02-03接续。

在本目录运行（也可使用仓库配置的pnpm 11.17.0执行相同包脚本）：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/run.mjs test:smoke
node scripts/run.mjs dev
```

dev及构建后start绑定`127.0.0.1:3020`；smoke临时启动构建产物并在结束后关闭。普通环境需允许监听本地端口。构建不是性能或发布验收。

F启动器仅接受fixture，白名单继承环境、剔除真实云/认证凭据，给子进程预载非本机TCP出站拒绝。Vite/Vitest关闭.env读取，Nitro显式以`dotenv:false`创建，避免自动读取已有工作区真实配置。不要绕开启动器直接运行Vite/构建产物；部署及real阶段runner尚属L1-F02-03和I阶段范围。

本地登录使用`/auth/login`→`/auth/fixture-login`的合成账号流程，不创建真实账号或密码。fixture会话只存在本进程内存，重启失效；它不是业务持久层或真实认证通过证据。real适配器使用固定HTTPS认证Origin、中央`/login`、`/api/auth/session`及`POST /api/auth/logout`，每请求校验结构、有效期与当前认证结果，不缓存正向身份，不使用全局角色授予课程权限。real下不提供fixture登录。

认证服务端配置仅限`LEARN_ADAPTER_MODE`、`LEARN_ORIGIN`、`LEARN_AUTH_ORIGIN`、`LEARN_CSRF_SECRET`；real必须显式完整配置，不能以fixture默认身份降级。`LEARN_LOCAL_FIXTURE=1`由F启动器为本机构建运行设置；不能作为生产发布配置。当前没有生产部署回执。

路由：`/`公开入口、`/workspace`受保护SSR；`/api/health`本地健康、`/api/auth/session`当前身份、`/api/workspace`本人工作入口、`POST /api/auth/logout`同源及会话绑定CSRF保护；`/auth/frontchannel-logout`广播界面失效并重新查询中央状态，广播本身不撤销中央会话。AccessService已交付服务端工厂，工作台业务接入待F02-03及后续任务，因此仍只返回建设中入口和最小本人身份。

公共服务入口为`src/server/services.server.ts`，注入数据库、当前会话验证及对象端口；不在导入或应用启动时初始化数据库。身份事务先设置REPEATABLE READ，再绑定事务局部actor/surface；固定learner/teacher/management工厂调用数据库策略函数。reviewer/operator当前默认拒绝。个人目标/文件无需班级；toolRunId跨域事实尚未实现时拒绝，不接受伪造班级。对象键只用于内部取流，不进入页面DTO。

数据库初始化与显式角色授权见[db/README](./db/README.md)。作业端口具备入队幂等、租约/代数、最多3次领取、限定输入读取、取消、撤权/来源摘要重检及产物依赖原子提交；没有常驻Worker/转换器或浏览器领取接口。F03—F06继续内容写入、发布、审批、课次发放及预览/导出网关业务。

对象适配复用`@zhiqiran/platform/node-entry`的OSS私有流、哈希及刷新逻辑，显式使用`@alicloud/credentials`的`oidc_role_arn`提供者；共享钩子名仍为`ecs_ram_role`，已覆盖为OIDC来源，不使用ECS元数据或SDK默认凭据链。fixture必须注入凭据和客户端传输，无真实令牌文件/STS请求；real还需模式门禁，并由I01配置SAE令牌挂载、RAM角色/OIDC提供者及私有桶权限后验证。实际云支持和配置尚未验收。

F02-02新增测试专用`@electric-sql/pglite@0.3.14`（Apache-2.0，无依赖），实际执行初始化SQL/策略/事务，并验证关闭后重开本地目录的作业持久性；只供测试，不作运行数据库。它是单连接嵌入式PostgreSQL，不能证明RDS多连接争用、网络、生产角色或性能。`platform`及凭据SDK复用既有锁版本，无共享源码修改。完整干净安装尚未验证；本轮本地Node 24.12.0验证，目标Node22及真实HTTPS/Cookie域/跨应用注销/SSO/RDS/OSS留I01，不将本机结果推广为目标环境验收。
