# @zhiqiranxyz/learn

L1-F02整包交付TanStack Start / React / Nitro学习入口、公共持久层和阶段runner。SSR与同源工作台API读取本人有效授权/个人目标数量；课程、授课与工具页面尚未开放，由后续任务接续。

在本目录执行：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/run.mjs test:smoke
node scripts/run.mjs dev
node scripts/verify.mjs F --task L1-F02
```

dev/start绑定127.0.0.1:3020，smoke临时启动/关闭服务并清理数据库。F启动器白名单继承环境、剔除真实云/认证凭据，预载远端TCP/fetch、DNS与UDP拒绝，localhost固定为回环地址；本机IPC保留给工具链。Vite/Vitest关闭.env读取，Nitro以dotenv:false创建。此为受控进程保护，不冒充真实容器网络/转换器隔离验收。

F02-03的fixture-bootstrap仅由F启动器为dev/start/smoke加载，延迟创建本地PGlite及合成账号/目标。开发数据在.artifacts/development-db，可显式设置LEARN_FIXTURE_DIRECTORY；smoke使用独立临时目录。认证fixture会话仍在内存，重启须重新登录，业务SQL状态独立保留。PGlite仍为devDependency，bootstrap/seed不进入生产镜像；build/test不启动开发数据目录。

路由：/公开入口、/workspace受保护SSR；/api/health健康、/api/auth/session当前身份、/api/workspace本人工作入口、POST /api/auth/logout同源且会话绑定CSRF。/auth/frontchannel-logout广播界面失效并重新查询中央状态，广播不撤销中央会话。工作台共用统一认证、身份事务和learn_workspace_summary，返回本人有效自学/班级授权与未删除个人目标数量，不暴露正文、对象键、其他用户或岗位权。数据库失败返回503，不回退内存空结果。

real认证适配器固定HTTPS Origin和中央会话/注销路径，每请求复验，不缓存正向身份、不把全局角色转换为业务授权。生产以start:production进入，显式real及完整认证/RDS/TLS配置后才导入SSR，拒绝fixture、本地标记/目录、NODE_OPTIONS和DIRECT_DATABASE_URL；不在导入/启动时执行真实DDL或云探测。当前没有真实生产部署回执。

公共服务工厂位于src/server/services.server.ts，身份事务采用REPEATABLE READ与局部actor/surface。learner/teacher/management入口固定；reviewer/operator与未实现的toolRunId跨域事实默认拒绝。个人目标/文件无需班级，对象键只用于内部取流。SQL与权限步骤见[db/README](./db/README.md)。

对象端口复用共享OSS私有流/哈希/刷新逻辑，显式桥接SAE OIDC角色提供者；共享钩子名ecs_ram_role已被覆盖，不假定存在ECS元数据。fixture必须注入凭据/客户端，无默认链或env/static回退；实际SAE令牌挂载、RAM/STS、ACL和网络留I验证。持久作业已有幂等、限3次领取、租约/代数、限定输入、取消/撤权/来源重检和产物依赖原子提交；常驻执行、转换器和领域HTTP入口由F03—F06/F08接续。

阶段runner、测试收集、生产配置及关闭的Flow契约见[deploy/README](./deploy/README.md)。当前F仅注册L1-F02及其01—03选择；I/P/RELEASE具备执行框架，尚未注册真实业务集合，明确非零退出。receipt不自动签发Gate。

本地测试使用PGlite0.3.14实际执行SQL、回滚与文件目录重开，不证明RDS多连接、连接池、生产角色、云网络或性能。依赖与根锁未新增/升级，本轮Node24.12.0；完整干净安装、目标Node22、Docker构建、远端CI和真实I/P/发布仍未验收。
