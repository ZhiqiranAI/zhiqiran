# L1-F02-01 执行与受控复核回执

日期2026-10-29（Asia/Shanghai）；输入代码SHA为`dd199b0`（完整值由指纹清单记录），初始clean，本轮检查为代码与文档dirty候选，最终提交由Git记录。执行/复核为Codex实现与本地自检，不虚构独立人工签收。来源：实施计划2.3.5、技术2.1.2、PRD1.4.1及L1-F01的范围/34契约/阶段断言。前序F01证据不修改。

实际源码/锁及本机构建产物摘要见[fingerprints](./fingerprints.md)。本地文档状态检查通过：依赖不变、4子任务DONE/110未开始、F01 DONE/F02 IN_PROGRESS/36包未开始，9Gate仍NOT_RUN；前序证据及需求/AC原文未变，本次本地链接与锚点有效。

## 1. 交付及验收

| assertionId | 交付/通过条件 | 实际结果与证据 | 结论 |
| --- | --- | --- | --- |
| F0201-SSR | apps/learn可生成路由、类型检查及构建，真实本地SSR可返回页面 | 新包@zhiqiranxyz/learn；Start1.168.34/Router1.170.18、React19.2.7、Vite8.0.16、Nitro固定既有构建；HTTP首页正文与已登录工作台均在SSR HTML出现，404及匿名跳转正确 | PASS_F_CONTROLLED |
| F0201-AUTH | 中央认证真实适配器走既有协议，受控登录/注销/撤销/过期/故障正确 | 固定Origin及会话/注销路径、Cookie转发、有效期/结构验证、登录回跳白名单、清理中央Cookie及已知注销fanout；real协议用注入传输验证，拒绝fixture入口及故障回退；fixture撤销后下一请求拒绝，旧Cookie注销后重放拒绝 | PASS_F_CONTROLLED |
| F0201-API | 同源API与服务端loader独立鉴权，不靠导航隐藏 | /api/workspace直接无身份401、跨站注销403且不改变会话；POST要求Origin+会话绑定CSRF，工作台/认证响应private/no-store；全局admin字段不进入本人DTO、不推导业务权 | PASS_F_CONTROLLED |
| F0201-BOUNDARY | fixture与real分开，F不加载真实.env/凭据、不真实出站 | Vite/Vitest envDir:false，Nitro createNitro dotenv:false；F启动器环境白名单/fixture固定及Socket出站拒绝。父进程注入虚构DATABASE_URL/AUTH_SESSION_SECRET后子测试不可见；实际远端fetch/Socket在本地被拒绝；未发出真实认证/云/模型请求 | PASS_F_CONTROLLED |
| F0201-CLIENT | SSR/API服务端实现不泄漏客户端，工作入口不冒充已交付业务 | 构建客户端JS/map检查无CSRF服务端密钥、fixture authority、认证Origin及node:crypto；UI测试覆盖建设中入口/注销表单与跨窗口失效重验；课程/教师/管理均明确未开放 | PASS_F_CONTROLLED |
| F0201-LOCK | 复用根锁，影响限制在learn初始化 | 新增learn importer，所有依赖解析与www既有相同，原importers/packages/snapshots语义不变；无共享包/认证中心/www改动 | PASS_F_CONTROLLED |

认证是本人身份边界，课程/班级/职责/对象/数据授权与持久事务仍由F02-02及后续业务任务实现。本次不宣称F02整包DONE，也不将此受控切片视为任何组合AC或Gate通过。

## 2. 实际验证

工作目录`zhiqiranxyz/apps/learn`；本机Node v24.12.0。使用已安装锁定依赖，本地新包node_modules链接复用同版本缓存（不进入提交）。本轮没有修改根packageManager或全仓升级依赖。

| 实际命令/检查 | 结果 | 证据范围 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 退出0 | 路由生成、src/tests与配置TS类型检查 |
| 父进程设置虚构凭据值后`node scripts/run.mjs test` | 退出0；3文件25测试通过 | Node认证/网络与jsdom工作台功能，真实协议仅注入传输，无真实服务 |
| `node scripts/run.mjs build` | 退出0 | client/SSR/Nitro node-server产物；构建用时不是性能验收 |
| `node scripts/run.mjs test:smoke` | 退出0；PASS_FIXTURE_HTTP_ONLY | 临时127.0.0.1:3020，SSR、登录、API/CSRF、注销重放、404、注销中继与客户端泄漏检查共10组断言；结束关闭服务 |
| 根锁YAML结构检查 | 退出0 | package.json specifier一致、解析结果复用、原锁全部既有数据不变 |
| `git diff --check` | 退出0 | 补丁格式 |

失败/修正记录：初次类型检查发现配置字面量类型与测试Headers联合类型不匹配，修正后重跑通过；首次HTTP启动因沙箱对本机listen返回EPERM，未计通过。随后仅对回环监听申请额外执行权限，保持同一fixture启动器和出站拒绝后通过，并已关闭临时服务。无自动审批拒绝、无真实云授权扩展。

依赖安装限制：本机默认pnpm与仓库固定版本不一致，未修改仓库指定pnpm11.17.0。使用现有pnpm11.21.0尝试`--offline --frozen-lockfile --lockfile-only --ignore-scripts --filter @zhiqiranxyz/learn`时，安装器缺少其缓存依赖@reflink/reflink@0.1.19，退出1；没有转为联网安装、没有记录安装成功。应用本身使用既有锁定缓存完成全部类型/测试/构建/HTTP验证；额外YAML检查确认新importer与既有解析完全相同。全新环境依赖安装与目标Node22验证留CI/环境准备，不以本轮缓存验证宣称干净安装或Node22实测通过。

## 3. 移交与下一步

| 移交ID | 来源 | 接收任务 | 状态 / 缺少前置 |
| --- | --- | --- | --- |
| F0201-H01 | AUTH/USE/EVID契约、公共数据库/对象/作业要求 | L1-F02-02 | NOT_RUN；通用SQL/事务、AccessService、对象及持久作业端口尚未实现 |
| F0201-H02 | 阶段runner/测试发现/镜像/Flow与模式门禁 | L1-F02-03 | NOT_RUN；本轮只是最小check/test/build和零出站保护，完整F/I/P runner、构建/部署配置及受控持久层贯通待实现 |
| F0201-H03 | AC-OPS-03、AUTH-01/06与中央会话协议 | L1-I01/I02 | NOT_RUN；L1-G-F、真实中央账号/HTTPS/域/Origin/注销中继、目标Node22及环境身份；无真实服务凭据也不倒改本轮F结论 |
| F0201-H04 | 页面/同步/并发/故障及体验 | L1-P01/P02 | NOT_RUN；L1-G-I与实际候选、设备/网络/参与者，不把构建计时或本地HTTP当性能/教学通过 |

结论：L1-F02-01 DONE（受控功能范围），所属L1-F02 IN_PROGRESS；下一项L1-F02-02，02/03仍NOT_STARTED。L1-F01已DONE，其他包/子任务状态不提前推进，9Gate保持NOT_RUN。形成独立本地Git提交，不推送、不部署。
