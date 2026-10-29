# @zhiqiranxyz/learn

L1-F02-01：TanStack Start / React / Nitro 学习应用入口。当前交付SSR、文件路由、受保护工作台、同源认证API及可注入传输的中央认证适配器。课程、业务授权、SQL、对象网关、持久作业和阶段runner由后续任务实现，尚未开放。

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

路由：`/`公开入口、`/workspace`受保护SSR；`/api/health`本地健康、`/api/auth/session`当前身份、`/api/workspace`本人工作入口、`POST /api/auth/logout`同源及会话绑定CSRF保护；`/auth/frontchannel-logout`广播界面失效并重新查询中央状态，广播本身不撤销中央会话。业务权限仍待AccessService实现，因此工作台只返回建设中入口和最小本人身份。

依赖新增仅为根锁文件learn importer，版本/解析结果复用现有www；无共享依赖升级。本轮本地Node 24.12.0验证，目标Node22运行及真实HTTPS/Cookie域/跨应用注销/SSO部署留I01，不将本机结果推广为目标环境验收。
