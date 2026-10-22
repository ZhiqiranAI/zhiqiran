# FDE课程教学网站技术方案

> 文档版本：1.5｜制定日期：2026-10-19｜复核日期：2026-10-22\
> 需求基线：[FDE课程教学网站PRD v1.3](./FDE课程教学网站PRD.md)\
> 开发目录：`/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps/fde`\
> 配套文件：[开发实施计划](./FDE课程教学网站开发实施计划.md)\
> 状态：设计方案；尚未进行FDE代码实现、目标环境联调或网站验收

> 2026-10-21 平台数据库调整：数据库统一为阿里云 RDS PostgreSQL，复用服务端标准 PostgreSQL 连接和事务。当前未购买 RDS，本次只同步设计与平台代码，不转移旧数据、不创建迁移记录表，不以初始化、连接、业务或权限运行验证作为本次完成条件。后续 FDE 功能开发仍须完成各任务原有的真实环境验证。配置依据：[RDS 环境指南](../../docs/阿里云RDS-PostgreSQL环境配置指南.md)。

> 2026-10-22 存储与文档基线：本目录的PRD、技术方案和开发实施计划是FDE的现行依据，不再同步仓库外副本。受限文件统一使用阿里云OSS私有存储，服务端通过RAM身份取流；现已补齐共享OSS适配器、xyz模板/服务端加载和本地模拟检查；FDE业务接入仍待实现，不创建云资源、不执行云环境验收。RDS新库初始化且不登记迁移历史的约束继续有效。

> 2026-10-22 自动部署基线：采用**云效基础版 + ACR个人版 + SAE + RDS PostgreSQL + OSS**。GitHub发布分支更新后，由云效Flow执行检查、镜像构建和SAE发布，Web镜像同时承载SSR与同源后端接口；团队不承担ECS主机运维。本次仅同步设计与实施任务，未创建云资源、未配置GitHub Webhook或云效流水线、未执行真实部署；云环境验收均为 **NOT_RUN**。

## 一 方案结论与范围

在现有 zhiqiran pnpm Workspace 中新增 `@zhiqiranxyz/fde` 应用，沿用 **TanStack Start + React + TypeScript + Vite + Nitro** 工程方式。FDE提供服务端渲染页面、同源业务接口和独立后台作业进程，身份认证接入现有统一认证中心，业务数据使用阿里云 RDS PostgreSQL；文件统一使用阿里云对象存储OSS的专用私有桶，通过FDE服务端适配层管理。部署采用SAE托管容器，GitHub持续交付链路采用云效基础版和ACR个人版，具体流程见第十二章。

讲义、审批、目录编排和内容发布的业务逻辑、数据库初始化、脚本及测试均放在 `apps/fde`。仓库外层仅做必要的锁文件、CI、认证回跳和部署登记；不把FDE业务塞入现有 `apps/www`、`apps/api`，不新增另一套认证中心或独立后端框架。

首版覆盖完整课程目录模型，以D02、D06、D16试用；保留五阶段、27单元、45日、315小时、33任务、四项目的课程基线。搜索、内容历史列表、版本对比、班级版本绑定、历史内容回退、作业上传和成绩计算均不进入本方案。文档修订记录、当前文件校验值、操作审计及运行备份不构成课程内容版本管理。

### 1.1 四项规则的实现落点

| 规则 | 实现方式 | 首要验证 |
| --- | --- | --- |
| 讲义仅教师可见 | 身份认证与FDE授权分开；教师、学员、管理路由分开；服务端统一判定；学员DTO不含讲义；管理预览不转为教学阅读权 | 学员访问HTML、接口、预览、PDF、ZIP及多角色学员视图均无讲义 |
| 下载由管理员审核 | 批准结果绑定文件SHA-256、科目、角色、用途、发放条件；所有文件经服务端下载网关；撤销后重新请求即拒绝 | 同名替换、旧链接、Range、旧包及原文件预览均不能绕过审批 |
| 章节自由组合 | 稳定内容ID与目录节点分离；科目级树结构配置；管理界面增补、引用、排序、隐藏、恢复；检查依赖和混合导出件 | 隐藏一处共享引用不误删其他合法引用，隐藏最后一处后不可获取 |
| 同科目统一更新 | 班级只关联科目；科目只有一套当前发布数据；数据库事务统一替换；普通新增内容继承已开放课次，独立阶段材料另行发放 | 在读班与获准结课班刷新后查看相同当前课件，不能选择班级旧内容 |

## 二 当前仓库依据与复用边界

### 2.1 核实快照

2026-10-19只读检查的Git根为 `/Users/anray/Documents/project/zhiqiran`，HEAD为 `e61ded135cb3296b34d1e02e0562261a7d6224dd`，当时工作区无已报告改动；`zhiqiranxyz/apps/fde`已存在但为空目录。PRD SHA-256为 `bb897f90d5cfd41b2004e756ca8d989c428d3b8b372a4f60d3673bf64039d36b`。这些是设计依据，不是该应用通过构建、SSO或云环境验收的证明。

| 项目 | 当前证据 | FDE决定 |
| --- | --- | --- |
| Workspace | [根配置](../../package.json)、[包扫描范围](../../pnpm-workspace.yaml)已包含`zhiqiranxyz/apps/*` | 包名`@zhiqiranxyz/fde`；使用根锁文件和pnpm 11.17.0 |
| 页面与运行时 | [www依赖](../../zhiqiranxyz/apps/www/package.json)、[Vite配置](../../zhiqiranxyz/apps/www/vite.config.ts)、[服务端接口示例](../../zhiqiranxyz/apps/www/src/routes/api.skills.tsx) | TanStack Start文件路由、React页面、Nitro Node服务、同源Server Routes |
| 版本 | [根锁文件](../../pnpm-lock.yaml)中www锁定Start 1.168.34、Router 1.170.18、React 19.2.7、Vite 8.0.16、TypeScript 6.0.3、Vitest 4.1.8 | 初始化时复用这些解析版本；不执行全仓依赖升级。Nitro沿用锁定的`nitro-nightly@3.0.1-20260731-205209-52abde8a` |
| 统一认证 | [会话转发函数](../../zhiqiranxyz/packages/core/src/auth/session.ts)、[www接入示例](../../zhiqiranxyz/apps/www/src/core/auth/auth-queries.ts)、[认证会话路由](../../zhiqiranxyz/apps/api/src/routes/api.auth.session.ts) | 复用`@zhiqiranxyz/core`的请求转发与会话契约；FDE自己校验科目、班级和职责授权 |
| 数据平台 | [RDS标准连接](../../zhiqiran-shared/packages/platform/database.ts)、[接入说明](../../zhiqiran-shared/docs/rds-postgresql-access.md) | 服务端使用`DATABASE_URL`；不向浏览器提供数据库客户端 |
| 事务方式 | 共享`withPlatformTransaction`提供标准PostgreSQL事务；认证CRUD适配器不代表跨请求事务 | FDE多表操作使用同一事务连接或固定白名单数据库函数，不将多次独立请求当作原子操作 |
| 存储与导出 | [存储描述](../../zhiqiran-shared/packages/platform/storage.ts)、[上传票据转出](../../zhiqiran-shared/packages/upload/storage-upload.ts)、[PDF描述器](../../zhiqiran-shared/packages/export/pdf.ts) | 只复用内部字段/描述契约；复用新增共享OSS服务端适配器，不向浏览器返回共享票据中的token或signedUrl；FDE鉴权取流网关及真实导出待实现 |
| 样式与测试 | [www样式](../../zhiqiranxyz/apps/www/src/styles.css)、[Vitest配置](../../zhiqiranxyz/apps/www/vitest.config.ts) | 复用CSS变量、React及lucide方式，按课堂可读性另制版式；沿用Vitest和Testing Library |
| 测试发现范围 | [xyz聚合测试配置](../../zhiqiranxyz/vitest.config.ts)默认Node环境且只扫描`src`中的测试，www配置默认jsdom | FDE单独划分Node策略测试、jsdom界面测试、云环境集成与Playwright；显式覆盖`src`及`tests`，不能照抄后漏跑或把集成测试放在jsdom |
| CI与部署 | [现有根CI](../../.github/workflows/ci.yml)、[根任务分发](../../scripts/workspace-task-targets.mjs)、[根Dockerfile](../../Dockerfile) | 根任务可递归进入xyz；现有根CI路径过滤不足以覆盖FDE改动；根Dockerfile是另一应用的静态SPA部署，FDE需单独的Nitro服务容器；新增云效Flow发布到SAE，GitHub现有根CI不自动代表FDE交付已覆盖 |

现有www中有演示身份降级和可关闭登录控制的入口，FDE不得沿用到受限业务。现有共享包部分服务端入口使用`next/headers`，FDE只复用已确认适用于Start的请求转发、配置及关系数据库入口，不为导入这些入口引入Next.js运行时。

上述HEAD与版本是2026-10-19的历史设计快照。2026-10-22文档审查源码HEAD为`e8a7a7bb86ecc62bce23a8b6fb972d4c0d4732b8`；现行需求链接指向本目录PRD，不把旧快照描述为当前源码未变化。www中`server-only`还通过Vite别名映射到本地shim，不能把这个导入标记或文件夹名称当成讲义隔离证明；FDE须验证锁定Start版本的服务端导入保护，并检查实际客户端JS、source map和响应数据。

### 2.2 需要新增但不改变主框架的能力

Markdown解析采用unified/remark/rehype及HTML白名单清理；禁用执行型MDX和任意脚本。网页生成PDF采用独立作业中的Playwright/Chromium打印，生成DOCX采用`docx`，ZIP采用流式打包库。原文件审核预览另需解析能力：PDF采用[Poppler](https://poppler.freedesktop.org/)栅格化，DOCX采用[Mammoth](https://github.com/mwilliamson/mammoth.js)转HTML后再次白名单清理。Mammoth自身不提供清理，不能把其输出直接插入页面；生成DOCX的库也不能替代源文件预览解析。

新增依赖先在FDE包中验证并锁定版本，Playwright同时用于端到端测试。预览解析与作业底座在FDE-025完成，先于下载审批界面FDE-009；真正PDF/DOCX导出在FDE-019完成。Poppler是作业镜像的运行依赖，须固定镜像/包版本并记录，不改变Node Web主框架。首版不引入Redis、Elasticsearch、消息中间件或富文本协作编辑器。

初始化只复用www的配置模式及实际需要的共享依赖，不复制演示身份、公开访问开关、AI指令网关或技能运行时等无关业务。

## 三 应用结构与运行架构

下列为拟新增结构，不表示这些文件目前已存在：

```text
zhiqiranxyz/apps/fde/
  package.json / vite.config.ts / tsconfig.json / tsr.config.json
  vitest.config.ts / vitest.integration.config.ts / playwright.config.ts
  tsconfig.node.json / tsconfig.test.json / Dockerfile / Dockerfile.worker / Dockerfile.converter / .env.example
  src/
    routes/                 页面、Server Routes；只调用业务服务
    features/               learner / teacher / manage / presentation
    contracts/              Zod输入、分角色DTO、错误码；允许客户端导入
    server/
      auth/                 SSO验证、当前访问身份、职责及班级授权
      policy/               AccessService及数据库策略调用
      platform/             RDS事务与OSS服务端适配
      repositories/         FDE专属数据访问
      content/              导入、清理、引用解析、目录校验
      publishing/           草稿检查、准备任务、提交发布
      downloads/            文件与材料包下载网关
      jobs/                 PDF、DOCX、ZIP、清理、重试
      audit/                requestId、幂等操作、审计
    shared/                 页面布局与无业务权限的展示组件
  db/initialization/            fde_表、索引、约束、数据库函数、权限
  scripts/                  初始化、导入、作业进程、验证、变更影响分析及发布检查
  deploy/                   SAE部署参数模板、Flow配置导出与部署清单；不含密钥
  tests/                    policy / integration / e2e / fixtures
  docs/                     运行手册、接口契约、验收证据
```

```mermaid
flowchart LR
  B[师生与管理浏览器] --> N[SAE Web / TanStack Start / Nitro SSR与API]
  N --> A[现有统一认证中心]
  N --> P[AccessService与分角色DTO]
  P --> D[阿里云 RDS PostgreSQL / fde_数据与事务函数]
  N --> G[下载网关]
  G --> P
  G --> S[阿里云OSS专用私有桶]
  W[SAE独立Worker / 后台作业进程] --> D
  W --> S
```

FDE的页面、业务接口与下载位于同一Origin。建议部署为独立子域`fde.zhiqiran.xyz`，该域名属于待配置项；本地开发端口建议3030，实施前检查占用。页面启用SSR，业务跳转沿用TanStack Router，课堂翻页保留本地交互，不采用静态SPA容器承载受限内容。

后台作业与Web使用同一FDE代码库，在独立SAE应用中分别启动和扩缩容。有限时任务可按实现需要使用SAE Job，作业领取仍由RDS任务表统一控制；常驻Worker不随Web缩容为零而停摆。数据库任务表负责任务领取、租约、重试及幂等，不在页面请求中运行Chromium或整包生成。生产临时盘不作为唯一持久存储，源文件及完成产物进入私有存储。

## 四 身份、权限及讲义隔离

### 4.1 身份与业务角色分离

每个受限请求由服务端调用统一认证会话接口，转发可信请求中的Cookie，核实`userId`、`sessionId`、有效期和撤销状态。认证失败或认证中心不可用即拒绝受限访问，不降级到演示身份。FDE不存密码、不提供自行注册；即使中央账号可注册，没有FDE邀请或授权仍不能进入课程。

SSO只证明“谁在访问”。`student`、`teacher`、`editor`、`publisher_admin`是FDE职责，由科目授权和班级成员记录确定；不能把统一认证返回的`isAdmin`或全局`role`直接当成FDE超级权限。校验身份的结果只在本次请求内复用，不跨请求正向缓存已撤销会话。

### 4.2 当前访问身份与双窗口

访问身份由服务端路由绑定：`/learn`固定学员，`/teach`固定教师，`/manage`固定管理职责；相应API同样分区。请求体中的`role`、`userId`、`isAdmin`不能指定有效身份，`subjectId`与`classId`仅为待校验目标。

Server Function使用独立的RPC入口，不能从调用页面的URL、Referer或`beforeLoad`推断身份。分别导出学员、教师和管理函数，在各自服务端handler/中间件中固定`surface`并重新鉴权；传入AccessService的`surface`只能由该服务端封装创建。直接调用函数URL、伪造客户端context或绕过页面导航也须执行同样校验。依据[TanStack生产检查](https://tanstack.com/start/latest/docs/framework/react/guide/production-checklist)，页面跳转守卫不能代替数据端点保护。

同一账号可在两个窗口分别打开教师个人视图和学员投屏视图。两者使用同一SSO身份，但服务端分别计算权限，不使用一个会让所有窗口一起升权的全局“当前角色”变量。教师的学员视角预览需先证明对目标班的授课权，再按该班学员的过滤规则返回DTO；预览不创建学员成员或下载许可。

### 4.3 统一AccessService

所有页面Server Function、API、预览、文件、ZIP及后台执行时的交付校验统一调用：

```ts
authorizeAndRead({
  verifiedUser,                 // 服务端SSO验证结果
  surface,                     // 路由固定：learner / teacher / management
  action,                      // read / preview / download / release / approve / publish
  subjectId, classId, sessionId, resourceId,
})
```

`AccessService`负责可信身份、输入和动作归类；数据库策略函数在一致的数据读取范围内检查当前授权、发布内容、目录路径、课次、文件哈希及审批条件，返回允许的最小数据。权限条件的权威实现放在统一数据库策略函数中，其他接口不得各写一套“教师或管理员即可”的快捷判断。TS与数据库共享一份策略用例表做契约验证。

| 当前身份及动作 | 核心条件 | 返回内容 |
| --- | --- | --- |
| 学员阅读 | 会话及成员有效、科目关联、当前已发布学员内容、合法可见引用、课次/环节已开放 | 仅学员课件、指导、已开放讲评与素材元数据 |
| 学员下载 | 同上，且当前文件哈希和全部审批条件匹配 | 同源下载响应；不含讲义或教师原件 |
| 教师讲义阅读 | 当前教师身份、所授科目授权、当前已发布讲义；草稿或隐藏内容另需预览权 | 当前授权讲义正文 |
| 教师课前下载 | 教师授课或预览范围有效、当前文件获准向教师下载 | 可在学员课次未开放前获取；完整讲义默认禁止 |
| 教师开放/发放/停止课次 | 当前教师职责、目标班级授课绑定及科目均有效 | 仅改变目标授课实例；科目教师身份不授予操作同科目所有班级的权限 |
| 管理维护/预览 | 当前管理职责与科目范围有效 | 草稿、教师资料的受控维护内容；不自动授予教学下载 |
| 下载审批与发布 | 当前管理职责分别含`approve_download`或`publish_content` | 操作结果和审计ID；审批不能将教师原件变为学员材料 |

### 4.4 讲义保护

讲义与学员课件作为不同`content_item`保存，不能在一份完整教学JSON下发到浏览器后再按角色隐藏。`LearnerLessonDTO`没有讲义正文、讲义目录项、对象存储键、教师备注或完整答案字段；教师和管理DTO另行定义。

独立学员版答案、讲评、更新提示也不能只控制其附件：课件页、内联正文块、步骤提示、缩略图和复制文本都绑定发放条件，学员DTO在序列化前按本课次过滤。未开放内容不预先下发给前端再折叠显示，教师原件也不能借一个已开放学员块进入页面。

讲义正文保存在数据库受限字段/记录，导出文件在私有存储，不放`public/`、客户端静态导入、Vite glob、站点搜索索引或预渲染输出。对Markdown图片、链接和附件做引用重写，受限文件一律走FDE接口；教师源稿目录不整包部署为静态文件。

管理预览可以维护讲义，但管理身份不能直接下载教学讲义；需要以获授权教师身份且通过下载审批获取。学员演示可表达相同知识点，但必须是主编确认的独立学员发布物，不能把教师讲义或D16教师Word改名后发放。

讲义响应及受限页面使用`Cache-Control: private, no-store`，不保存正文到LocalStorage、IndexedDB或Service Worker。身份切换、退出和页面从后台恢复时先清理受限视图，再验证新请求；浏览器前进后退缓存恢复同样重新鉴权。教师备注仅存在个人窗口，投屏窗口按学员数据请求。

## 五 数据模型与约束

表名统一使用`fde_`前缀；初始化SQL文件留在FDE目录，由显式初始化命令部署到共享云数据库。FDE只保存统一认证的`user_id`引用，不以未确认的外部认证平台表结构建立跨系统外键。

| 数据组 | 表及主要字段 | 关键约束 |
| --- | --- | --- |
| 科目 | `fde_subjects(id, title, current_digest, updated_at, access_epoch)` | 科目仅一套当前发布内容；digest用于一致性检测，epoch用于权限失效，不提供历史查询 |
| 授课范围 | `fde_subject_grants(user_id, subject_id, role, capability, expires_at, revoked_at)` | 当前职责逐项检查；编辑、审批、发布权限分开 |
| 班级 | `fde_classes(id, subject_id, status, alumni_access_enabled, access_until)` | 只有`subject_id`关联；没有内容版本或历史包字段 |
| 班级授课 | `fde_class_teachers(class_id, user_id, expires_at, revoked_at)` | 操作课次须同时满足当前班级授课绑定及科目教师职责，不能仅凭科目教师角色发放到其他班 |
| 成员 | `fde_memberships(class_id, user_id, status, access_until)` | 班级政策与个人授权均满足才有效；单独停用优先 |
| 教学日与目录 | `fde_lessons(subject_id, id, d_code, metadata)`；`fde_nodes(subject_id, id, parent_id, lesson_id, item_id, sort_key, hidden)` | 稳定ID；节点不能跨科目成环；隐藏祖先使其下路径不可见；排序不改D/T/C/F编号 |
| 内容 | `fde_content_items(id, subject_id, kind, audience, current_body, body_digest, source_ref, teacher_only, editorial_state, teaching_checks, site_state)` | 原件强制教师分类；学生材料独立ID；正文块可独立绑定阶段条件；编辑、教学验证及网站发布状态分开，不互相推导 |
| 统一使用条件 | `fde_access_bindings(id, subject_id, node_id, lesson_id, target_kind, item_id, block_key, asset_id, purpose, release_mode, stage_key, condition_digest, release_nonce)` | 用`target_kind`区分内容、正文块和文件，外键与CHECK约束限定相应目标字段；统一检查角色、引用和课次，不能把附件条件当成正文已受保护 |
| 文件 | `fde_assets(id, subject_id, classification, current_sha256, object_key, source_asset_id, mime, size, state)` | 每科目维护逻辑资源及当前引用；原始字节校验；替换发布退役受影响批准；不覆盖同一对象键 |
| 当前/候选下载条件 | `fde_download_targets(id, asset_id, binding_id, audience, purpose, condition_digest, approval_nonce, state, candidate_job_id)` | 按当前/候选状态隔离；每个文件使用条件及受众只有一个有效目标；文件替换时更新其全部目标nonce，单条条件变化只更新受影响目标 |
| 审批 | `fde_download_approvals(id, target_id, asset_id, binding_id, file_sha256, subject_id, audience, purpose, condition_digest, approval_nonce, status, reviewed_by, reviewed_at, review_note)` | target_id关联审核目标；新记录默认pending；只接受当前有效批准及全部匹配条件；已失效记录不因旧哈希再次出现而复用 |
| 课次 | `fde_sessions(id, class_id, lesson_id, state, opened_at)` | 同D编号可有多个授课实例；新的实例不继承手动发放 |
| 手动发放 | `fde_releases(session_id, binding_id, condition_digest, release_nonce, state, released_by, released_at, idempotency_key)` | `binding_id`引用统一使用条件；约束防止重复成功发放；新有效条件不能采用已退役的旧发放 |
| 草稿 | `fde_subject_drafts(subject_id, payload, draft_digest, edited_by, updated_at)` | 每科目一份可编辑工作稿；不供班级选择；并发编辑用摘要检查，冲突返回409 |
| 发布与作业 | `fde_publish_jobs`、`fde_jobs`、`fde_package_jobs` | 发布准备、文件转换、ZIP任务分开；幂等、租约、重试；不得作为历史课程目录 |
| 材料包清单 | `fde_package_entries(package_id, asset_id, file_sha256, binding_id, condition_digest)` | 保存生成依据；交付时逐项检查当前状态，不能仅校验包本身曾批准 |
| 派生产物依赖 | `fde_artifact_dependencies(output_asset_id, source_kind, source_id, source_digest, binding_id, release_nonce, recipe_digest)` | 覆盖每个PDF、DOCX、预览及复合文件；源正文、文件或条件变化后，旧产物即使字节及批准记录未变也不能继续交付 |
| 私有对象登记 | `fde_storage_objects(object_key, sha256, size, state, ready_at, delete_after)` | 准备完成由服务端核验；回收前检查所有科目、工作稿、产物和未完成任务引用，不以某一科目已替换为删除依据 |
| 审计 | `fde_audit_events(request_id, actor_user_id, surface, subject_id, action, target_id, result, occurred_at)` | 记录审批、发布、发放及拒绝；不记录讲义全文、密码、密钥或学员业务文档 |

`release_mode`固定区分`inherit_lesson`和`manual_stage`。前者适用于普通章节、学员课件、指导及获准初始材料；后者适用于异常卡、更新卡、答案和讲评。内容新增默认草稿，分类与条件复核后才可发布；默认草稿不能凭父章节已开放被读取。

编辑状态沿用母稿口径，`teaching_checks`保存验证类别、证据引用、确认人及结果；`site_state`区分受限预览、内部试用、正式发布及撤下，工作稿另存。内部试用的教学访问须额外具备科目`trial_access`能力，仍检查成员、班级及所有角色/阶段条件，普通班级成员不自动获试用权。管理预览按管理职责判定。转正式须由负责人确认适用教学关口和网站验收记录，发布事务检查确认范围及状态，不能由导入成功或构建成功自动推进；G1未通过的三样章维持内部试用。编写Gate、哈希等字段仅供教师/管理及协议校验，学员界面不展示内部复核数据。

内联提示和答案使用稳定`block_key`，不能用数组位置、页码或是否有附件代替。正文解析为带条件引用的结构块，服务端完成块级过滤后才渲染或序列化；所有模式及派生产物均复用这些条件，不能出现附件锁住而课件、提示词复制或缩略图已透露答案的路径。

`condition_digest`使用规范化字段计算，至少包含教学日、资料分类/受众、用途、发放模式、阶段标识及有效内容依赖的稳定ID集合；不包含标题、显示排序或更新时间。文件SHA另行绑定下载批准，不把字节修订一概当成发放环节变化。这样改名、同课次内排序不会重置发放，而移动到另一课次、改变受众或教学环节会使旧条件失效。节点隐藏及成员有效性另在每次访问时判定，不能仅凭digest相等放行。

摘要相等不是旧授权恢复的依据：文件或审批条件替换发布时生成新的`approval_nonce`并退役受影响批准；用途、受众、阶段或案例实质变化时生成新的`release_nonce`并退役旧发放。即使条件从A改为B后又改回A，旧记录也不能复活，必须重新审批/确认。普通文字纠错及排序可保留有效发放，案例替换必须由主编标注为实质变化。nonce仅用于授权失效，不是内容历史版本；隐藏后恢复仍按原有效条件判断，不无故重置其他合法引用。

所有查询按科目和当前访问范围限定。数据库为节点父子、班级—科目、课次—教学日及引用—素材设置外键/复合约束，并建立成员、授权、目录、审批条件、发放幂等键和任务租约索引。素材索引中的业务“提供角色”只记录来源，不映射成网站角色。

### 5.1 数据库访问与事务

普通受控CRUD可复用`@zhiqiran/platform/relational-server`的参数化SQL适配器。多表原子操作在FDE服务端使用`@zhiqiran/platform/database`的`withPlatformTransaction`，并在同一事务连接上传递可信用户上下文和执行查询；也可在该事务内调用受限数据库函数。不新增供应商HTTP数据库RPC适配器。

建表、索引、函数及RLS初始化通过独立CLI使用`DIRECT_DATABASE_URL`执行。FDE初始化SQL留在应用目录，共享结构沿用平台`initialization`定义；不登记SQL执行历史，不读取旧环境。DDL管理身份与Web/Worker业务身份分离，运行进程不持有初始化凭据；后续配置真实RDS后验证权限和事务行为。

普通CRUD限于适用的工作稿和非原子状态查询等操作；当前发布正文、目录、当前文件引用、授权、审批和发放的变更均须通过指定事务函数，不能用通用表更新绕过发布或授权检查。浏览器不接触这两类数据库客户端。

发布、发放、审批、文件替换及一致读取使用同一PostgreSQL事务连接，或调用固定白名单函数，如`fde_publish_subject`、`fde_release_material`、`fde_review_download`和`fde_resolve_access`。事务内完成多表校验、行锁、写入和审计，失败整体回滚。

浏览器不连接RDS，对`fde_`表不提供直接读写入口。数据库账号按职责授权，敏感数据库函数显式检查可信服务角色和已验证SSO操作者，固定`search_path`；缺少操作者上下文时拒绝。RLS与事务局部上下文配合服务端AccessService，不能信任浏览器自报用户；真实权限效果留待RDS集成验证。

## 六 下载审批与私有交付

### 6.1 审批对象及流程

审批指纹由`assetId + bindingId + fileSha256 + subjectId + audience + purpose + conditionDigest + approvalNonce`规范化计算。管理员在当前管理入口预览、批准、拒绝或撤销；服务器核对文件状态和教师专用分类，审批及审计在同一事务提交。完整讲义初始为禁止下载，即使批准也只能向授权教师提供。

文件变更、受众、用途、科目或环节变化产生新待审条件；草稿中的新文件先存在私有准备区，不影响线上旧文件的有效许可。提交替换时更新当前引用，旧批准不匹配即禁止新文件下载，不再向部分班级回发旧文件。新PDF/DOCX导出件单独审批；ZIP只组合已批准原件与清单，不借母稿批准推导导出件批准。

需要新增或替换的候选文件/条件，其目标`approval_nonce`在准备阶段生成，审批针对该候选哈希、条件及nonce；提交时原子激活同一个目标nonce并退役旧许可，不能提交后再随机生成另一个值。文件及全部条件未变时沿用当前有效目标、nonce和批准，普通排序或改名不触发重审。批准、拒绝、撤销及条件变更的有效记录选择由事务控制；禁止从历史审计中按“任意approved且哈希匹配”寻找放行依据。

nonce的当前值由`fde_download_targets`按文件、使用绑定及受众维护；替换文件影响该文件的全部审批目标，修改一条用途/阶段条件只退役对应目标。不能用资产上的一个全局nonce无故重置其他合法引用，也不能跨引用套用较宽松的批准。

候选目标关联固定的发布准备任务及工作稿摘要，其新节点/绑定先在候选payload中校验，不能要求它们提前成为线上可读记录。审批通过仅表示该候选被批准；发布事务再次验证候选图并建立当前外键关系，原子激活目标。学员/教师教学下载只接受当前状态目标，不能借候选批准访问尚未发布的材料；受控管理预览使用独立路径。候选失效后其批准不迁移到另一准备任务。

### 6.2 文件网关

浏览器只持有`/api/learner/.../assets/:id/download`或`/api/teacher/.../assets/:id/download`等FDE地址。每次GET、HEAD、Range和重新下载都重新核对会话、当前文件及许可，不能先返回304或存储重定向再鉴权。

网关通过服务器身份取得私有对象并流式返回；存储临时URL如为内部取流所需，仅在服务端使用，不返回浏览器、不写日志。响应使用`Content-Disposition: attachment`、安全文件名、正确长度/类型、`X-Content-Type-Options: nosniff`和`private, no-store`；支持可验证的单范围请求与取消，不在内存中一次加载大文件。

权限撤销已提交后，新请求必须拒绝；已在此前获准并开始传输的响应不宣称可以远程撤回。不存在或无权获取时不返回对象存储键、源文件路径或完整错误栈。内部取流仅允许配置的存储域名和对象ID，不能让客户端提供任意URL。

OSS存储采用专用私有Bucket，Bucket ACL为`private`，Object ACL继承私有权限，并在Bucket级开启“阻止公共访问”。RAM Policy与Bucket Policy仅授予指定服务身份及业务前缀，禁止匿名策略；运行身份不能修改桶ACL、公共访问阻止配置或Bucket Policy。权限配置依据[OSS访问控制](https://help.aliyun.com/zh/oss/user-guide/permissions-and-access-control-overview)与[阻止公共访问](https://help.aliyun.com/zh/oss/user-guide/block-public-access/)。

共享适配器已位于`zhiqiran-shared/packages/platform/oss-node.ts`，SSR经`@zhiqiran/platform/oss`使用，Node Worker经`node-entry`使用；采用固定版本`ali-oss@6.23.0`与`@alicloud/credentials@2.4.5`，根及components锁文件同步。FDE在`server/platform`接入该适配器并承担业务授权，当前仅完成共享层与本地模拟测试。接口至少包括`putObject`、`headObject`、`getObjectStream`、`deleteObject`和分片中止；业务层只保存`storage_provider=aliyun_oss`、Bucket、对象键、SHA-256及大小，不保存签名URL。共享票据描述器不用于OSS业务接入；适配器存在不代表FDE网关或真实OSS已经验收。

Web及可信作业调度进程使用独立、最小权限的服务身份和可刷新的STS凭据，均不向浏览器发放OSS凭据。SAE生产身份来源及刷新适配须在FDE-004完成；现有共享适配器的ECS实例角色模式不能直接视为SAE工作负载身份已接入。Web按所需前缀授予读取和受控上传权限，作业身份按输入/输出范围授权，删除权限仅交给执行引用重检的回收身份；不直接使用全量OSS管理权限。角色及临时凭据接入参考[OSS Node.js凭据配置](https://help.aliyun.com/en/oss/node-js-configure-access-credentials)。作业委托仍按任务记录限制输入与用途；PDF/DOCX转换容器只接收已核准的本地输入，不获得OSS凭据或实例元数据访问能力。

上传先经过FDE管理接口校验身份、用途、MIME和大小，再由服务器写OSS；首版不提供浏览器直传、下载签名URL或302跳转。Node SDK读取私有对象的流经同源下载网关返回，HEAD与单Range也先执行AccessService，再取对象元数据或范围流；取消请求同步关闭上游流。实现依据[OSS Node.js流式下载](https://help.aliyun.com/zh/oss/developer-reference/streaming-download-2)。RAM鉴权不替代课程下载审批。

单次上传使用新的不可变对象键，源文件及派生件保留服务器计算的SHA-256；OSS ETag仅作对象标识/条件校验，不能一律当成文件内容哈希。数据库发布事务只引用准备完成且哈希固定的对象，外部OSS写入不纳入数据库事务。

由于OSS签名URL在有效期内由持有者使用，本方案不将它作为要求逐次检查当前许可的下载入口；否则无法保证课程权限撤销后的下一请求立即拒绝。[官方访问说明](https://help.aliyun.com/zh/oss/user-guide/block-public-access/)说明了签名URL的持有者访问特性。受限讲义、学员材料、预览图片和ZIP均不配置公共CDN回源或公共静态托管；已有站点公共资源使用单独桶/前缀和独立策略。

### 6.3 预览与材料包

未获下载批准的PDF/Word不通过预览端点下发原文件字节。确需在线展示时，产生符合角色与教学条件的网页内容；教师讲义只在教师或受控管理入口展示。新学员版讲评是独立发布物，D16教师Word原件不进入学员预览和ZIP。

审批人必须能在批准前检查候选原件：管理预览任务读取固定哈希的私有PDF/DOCX，分别产生逐页图片或经清理的HTML/受控图片，由管理预览网关逐次鉴权返回。预览任务及产物绑定候选摘要、管理范围和源文件依赖；候选变化或管理权撤销后旧预览拒绝。管理预览不要求先批准该原件的教学下载，也不因此生成下载许可；讲义预览始终排除学员入口。

转换在隔离作业中限制文件/解压大小、页数、CPU、内存和执行时间，禁用Mammoth外部文件访问与嵌入式样式映射，只允许固定转换参数，不用稿件文本拼接shell。解析失败、加密或不支持的格式明确阻断该项审核，不回退为浏览器内嵌原PDF、原文件重定向或公开URL。

材料包创建时按请求者身份、班级、课次计算文件集合；生成任务绑定请求者与用途，只从获准文件生成清单。生成完成后和每次交付时再次核对每个条目的当前哈希、角色、引用路径及发放条件；任一项失效则包不可下载并重建，不能静默提供旧包。无可用文件时显示原因，不生成空包。

同一文件在两个节点分别作为初始材料和阶段材料使用时，不能按`asset_id`合并条件后取最宽权限。学员先通过某条当前合法引用获得单一文件权；页面与材料包仍分别核对每个内容条目及产物的全部依赖。重做案例不得把同一答案原件提前放在另一初始引用中，发布前必须检查这种信息重复泄露。

教师备课包按教师审批生成，可早于学员课次开放；向学员线下发放的分包还须满足学员批准条件与环节。离线补记只保存实际时间和补记时间，不创建下载许可，也不重新打开已撤销内容。

## 七 章节编排与内容制作

管理界面提供章节列表/树、添加已有内容或导入母稿、上下移动或拖拽排序、分组、隐藏及恢复、分角色预览。所有操作修改科目工作稿；教师日常发放不需要改代码，内容编辑不需要修改路由或组件。

`content_item`表示正文模块，`node`表示科目中的展示位置，`access_binding`统一表示该路径中内容、正文块或文件的用途与环节。科目内复用采用引用，避免复制同一正文和文件；跨科目复用可共享存储中的不可变字节，但每科目建立自己的逻辑资源与当前文件引用，批准与授权分别判断。一次科目发布不能隐式改变另一科目的文件；共用源材料更新后，由各科目分别准备和审核当前引用，不能复制其他科目的批准记录。

教师原件的来源分类随`source_asset_id`或来源内容引用保留。同一教师原件仅改名、改目录、换ID或转格式仍保持教师分类；独立学员发布物须经主编复核，不能以导入为新文件绕过分类。新导出件登记来源和复合依赖，生成过程不允许客户端指定一个更宽松的分类。

发布前检查：树无环且父节点在同科目；D/T/C/F引用有效；前置步骤和项目续作不存在被隐藏的必需依赖；学生节点不引用教师原件；所有展示模式及导出依赖均可解析。隐藏必修内容不能计入全课交付，且目录须支持直接展开教学日，保持最多两次选择可到达。

隐藏一处节点撤去该路径，其专属附件及旧链接立即受限；若同一素材在当前班另一已开放节点仍有合法引用，该素材可继续获取。隐藏最后一条合法引用后，文件直链及旧ZIP均拒绝。权限由合法引用判定，不以素材是否存在、是否曾被下载判断。

混合PDF/Word含隐藏章节、未发放内容或教师资料时，整个导出件停止学员交付；重新生成只包含允许内容的导出件，再按独立文件审批。每个复合产物登记依赖清单，审批时与交付时都检查，不能把一个合法章节当成整个文件可读的理由。

依赖登记覆盖单份PDF、DOCX和网页预览，不仅是ZIP。源课件正文更新后，即使旧PDF自身哈希未变、文件审批尚未撤销，也必须因`source_digest`不匹配而停止交付；生成当前产物并重新审批后才恢复。仅含原始实训输入的材料不因网页纠错改变字节，不能将保留过期情境的原件误当成需要刷新业务事实的导出件。

Markdown导入保留原稿路径、来源、ID和教学验证状态，渲染前清理HTML、脚本、事件属性与危险URL；导入不执行稿件内代码。D16十份原始输入保留字节和教学日期，包括过期与冲突资料。讲义、演示、操作指导各自建模，互链只出现在相应角色有权访问的页面。

导入脚本只读取配置的课程源目录，拒绝路径穿越和越界符号链接。外部来源链接可作为引用展示，但不自动由服务器抓取；导出作业的网络访问限定为任务渲染入口及已批准媒体，避免稿件中的URL读取其他课程文件或内网资源。

## 八 同科目当前内容发布

### 8.1 只有当前内容和一份工作稿

班级始终引用`subject_id`，不保存某次发布的内容指针。科目保留当前正文/目录与一份可编辑工作稿，发布操作保留摘要及审计，不提供历史正文列表、版本对比或回退选择。`current_digest`、文件SHA和`condition_digest`是并发校验和失效判断值，不能被解释为班级可选内容版本。

### 8.2 发布顺序

1. 编辑保存工作稿；请求带预期`draft_digest`，并发冲突返回409，防止覆盖他人编辑。
2. 准备作业解析内容、检查权限和引用、生成需要的导出件、上传新私有对象；登记依赖和候选审批nonce，绑定本次`draft_digest`及线上摘要。工作稿再变化使旧准备结果失效；失败仍只影响工作稿，记录原始错误及重试状态。
3. 管理员审核候选文件；拟开放实训的必需输入必须获准。可选文件尚未批准时可保持禁止下载，不阻断无关在线内容；未完成的课次保留筹备状态。审批期间新的撤销或条件变更必须在最终提交时重新核对，不能被旧准备结果覆盖。
4. 发布人调用`fde_publish_subject`，提交预期工作稿与线上摘要。函数锁定科目及关联审批/条件记录，重新校验职责、工作稿、对象准备完成标记、依赖和批准结果；校验内部试用范围，转正式时检查适用教学与网站验收确认，不能只信准备作业旧结论。
5. 一次数据库事务替换当前正文、编排和文件引用，激活已确认候选nonce，退役不兼容的审批与发放，标记依赖失配的旧派生产物不可交付，更新当前摘要，写入发布审计和后续清理任务。任何一步失败整体回滚，不向某班单独切换。
6. 提交成功后客户端下次进入或刷新读取当前内容；旧页面发起操作时携带的摘要不匹配，返回`CONTENT_CHANGED`并引导刷新，不读取旧材料继续步骤。后续清理不能先于事务提交，也不能删除其他科目、工作稿、派生产物或在途任务仍在使用的共享对象。

所有内容读取通过同一数据库函数获得一致的当前内容及权限条件。敏感请求不从跨请求正向权限缓存返回；因此通知或进程内缓存清理失败也不会恢复旧授权。可选进程缓存仅用于纯解析结果，必须先以数据库当前摘要和允许范围匹配，首版可直接关闭。

### 8.3 普通内容、阶段材料及老学员

| 更新类型 | 课次已经开放的班级，包括获准结课班 | 尚未开放课次 |
| --- | --- | --- |
| 修改现有课件或普通指导 | 读取统一当前内容，无需教师切换版本 | 继续受课次开放限制 |
| 新增/恢复普通章节 | 分类复核后随所属已开放课次显示 | 不因目录新增而开启课次 |
| 新增初始素材 | 当前文件获准下载后沿用本课初始规则 | 课次开放及审批均满足后可获取 |
| 新增异常卡、答案、讲评 | 新`manual_stage`条目默认未发放 | 默认未发放 |
| 改变材料受众、用途或环节 | 旧条件digest失配，相关授权暂停；教师重新确认后放行 | 按新条件准备，不继承旧发放 |
| 新建授课实例 | 不继承旧实例手动发放 | 同左 |
| 更新教师讲义 | 授权教师读当前讲义，学员始终无权 | 同左 |

班级归档与继续访问独立。有效学员权限为班级政策、个人成员状态及各自有效期的共同结果，任一撤销或到期即拒绝。线上授权不回写学员已下载文件；离线前教师按当前清单核对材料，不能让离线旧包成为班级长期内容分支。

## 九 页面、接口与错误契约

| 路由组（拟定） | 实现与服务端职责 |
| --- | --- |
| `/learn/subjects/:subjectId`、`/learn/classes/:classId/lessons/:lessonId` | SSR目录、概览、课件、实训、材料、讲评；学员DTO只含获准内容 |
| `/teach/classes/:classId/sessions/:sessionId`、`/teach/subjects/:subjectId/notes/:itemId` | 教师备课、讲义、备注；投屏入口进入学员过滤视图 |
| `/manage/subjects/:subjectId/outline`、`/draft`、`/downloads`、`/publish` | 职责分别校验的章节编排、导入、审批、发布 |
| `/manage/classes`、`/manage/grants` | 邀请、成员、教师/编辑/管理职责、结课访问、撤销 |
| `/api/learner/...`、`/api/teacher/...` | 分角色目录、内容、元数据、HEAD/GET/Range下载；均调用AccessService |
| `/api/manage/...`、`/api/teacher/.../releases` | 写动作使用POST/PATCH等方法，GET不改变状态；Zod校验、同源/CSRF检查、授权、幂等与审计，管理读取也须校验职责 |
| `/api/.../packages`、`/packages/:id/download` | 提交任务、读状态、下载时复核清单；状态接口也检查任务拥有者及范围 |
| `/auth/frontchannel-logout`、`/api/auth/frontchannel-logout` | 对接现有注销约定、清理FDE界面状态；真实授权仍以中心会话与数据库为准 |

页面loader可能在客户端执行，不能直接导入数据库、密钥或包含全量教师正文的模块；loader调用`createServerFn`，下载用Server Routes返回原始HTTP流。此边界依据[TanStack执行模型](https://tanstack.com/start/latest/docs/framework/react/guide/execution-model)和[Server Routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes)。具体API形式以仓库锁定版本验证，不直接假定最新在线文档的所有辅助API均可用。

Server Function和Server Route的写操作均校验有效会话、固定访问身份、Origin及CSRF防护；不得假定所有锁定版本默认已包含最新辅助中间件。测试必须使用一个本来有权操作的有效会话，再构造跨站或缺少防护凭据的请求，确认被CSRF校验拒绝，避免把登录失败当成CSRF通过。

响应统一为`{ requestId, data }`或`{ requestId, error: { code, message, retryable } }`。定义`AUTH_REQUIRED`、`FORBIDDEN`、`ACCESS_EXPIRED`、`DOWNLOAD_PENDING`、`DOWNLOAD_REVOKED`、`STAGE_LOCKED`、`CONTENT_CHANGED`、`DRAFT_CONFLICT`、`ASSET_UNAVAILABLE`；不存在或无权对象使用不泄露内部细节的响应。下载接口错误返回明确状态，不产生空文件或假成功。

发放接口幂等键包含课次、引用和业务请求ID，数据库唯一约束保证重复提交只产生一次成功事件。审批和发布也使用操作幂等键，客户端结果不确定时可查询操作状态，不凭超时显示成功。

## 十 演示、阅读、自查与导出

课堂演示适配16:9、全屏、键盘、页码和固定链接；教师个人窗口提供备注、下一页预览和计时，与学员窗口分离。教师阅读页支持章节锚点和连续正文；学员只阅读课件及指导。实训每步保留输入、操作、预期、人工核对、失败处理及保存要求。

仅在本设备保存阅读位置和自查勾选，键包含用户、访问身份、科目、课次和稳定步骤ID，不存教师正文。排序不改变原位置；步骤撤下或实质修改后提示重新核对，不将旧勾选当成新步骤完成。上述状态不计算成绩，也不替代真实工具调用。

PDF、Word及ZIP在后台生成。Chromium作业只访问内部专用渲染页面，输入为已过滤内容，不携带中央用户会话；随任务租约签发且可撤销的短期能力凭据只能读取本任务输入，不能访问任意教师页。学员演示PDF不含备注，教师讲义PDF默认不可下载；新产物完成哈希、依赖登记和审批后才可交付。导出记录不宣称已通过实测或教学Gate。

完整讲义默认不向教师提供导出入口；管理端准备候选文件仅用于审核，不能作为提前交付。批准某一讲义PDF后仅开放该当前文件的教师下载，不能据此自动批准其他格式、整科目讲义或后续替换件。

## 十一 缓存、并发和异常一致性

受限HTML、Server Function、接口、预览和下载默认`private, no-store`；仅无课程正文的指纹JS/CSS、公共图标可公共缓存。客户端路由切换、恢复窗口及身份切换重新请求，不从旧教师loader数据恢复学员界面。不得把FDE受限页加入静态预渲染或网站离线缓存。

读取正文、审批和条件要以同一数据库快照/函数完成；审批、撤销、发放、发布通过数据库函数串行化相关资源修改，固定锁顺序避免死锁。外部文件生成和上传均在事务外；事务只提交已存在、已校验的对象引用。数据库或身份服务不可达时拒绝受限请求，不通过上一次成功缓存放行。

作业进程按带过期时间的租约领取任务，失败保留原诊断、输入摘要和重试次数；支持取消、有限重试和幂等恢复。ZIP任务与Chromium并发分别限流，默认各1个重任务，按目标环境验证后调整，避免阻塞教师翻页。权限撤销不依赖任务轮询，交付入口始终检查当前状态。

作业保存发起用户、访问用途、科目/班级/课次、输入摘要及到期时间，不保存用户Cookie。内部作业使用数据库中可撤销的任务委托和短期渲染能力凭据，不能伪装成一个永不过期的用户会话；开始、提交产物前重新校验FDE职责和输入摘要，超时或变更时停止/重新准备。渲染端点只允许当前租约对应的任务读取限定输入，不能用任务凭据调用任意讲义接口；对用户交付仍必须走实时SSO验证和统一下载策略。

OSS对象按`staging/`、`objects/`和`derived/`分区。上传/转换先写准备区，发布前将候选字节固定到不会被自动过期规则删除的最终键，校验后才在RDS提交引用。生命周期规则仅清理过期准备对象及未完成分片；不得按年龄直接删除仍可能被引用的`objects/`或`derived/`。未完成分片处理参考[OSS分片清理](https://www.alibabacloud.com/help/en/oss/user-guide/delete-parts)。

共享对象回收先在数据库中锁定对象并检查全科目的当前、草稿、产物和未完成任务引用；有任一引用即保留。转入删除状态后禁止新引用绑定，删除失败可重试。只回收FDE私有准备区及运行产物，不删除Obsidian源稿或历史教学验证材料。

## 十二 部署、配置与恢复

### 12.1 配置和接入

部署基线固定为**云效基础版 + ACR个人版 + SAE + RDS PostgreSQL + OSS**。代码保留在GitHub，Flow负责检查、构建镜像并发布SAE；采用云效公共构建集群和基础版可视化编排配合仓库脚本，不依赖高级版私有构建集群或YAML template能力。SAE托管运行实例与应用生命周期，团队维护代码、镜像、配置和发布策略，无需运维ECS操作系统。接入依据：[云效构建镜像并部署SAE](https://help.aliyun.com/zh/sae/build-images-and-deploy-sae-applications-using-alibaba-cloud-devops-flow)。

Web为独立SAE应用，一个镜像同时承载TanStack Start/Nitro SSR、同源Server Routes和下载网关，保持同一Origin与代码版本，不拆出另一套FDE后端框架。Web镜像沿用Node 22及根`packageManager`固定的pnpm版本，从Git根按`pnpm-lock.yaml`冻结安装并构建FDE及依赖包，启动`.output/server/index.mjs`；不能复用根Dockerfile的Nginx静态SPA入口。监听地址/端口、HTTPS域名、就绪/存活探针、优雅终止和资源上下限由SAE部署参数明确登记，实际费用按应用类型及配置核对。

Worker为独立SAE应用，与Web采用同一源码SHA和兼容的作业契约，单独构建镜像、配置资源和更新。转换器使用独立隔离任务/容器，固定Poppler、匹配锁定Playwright的Chromium及中文字体；不假定SAE实例内存在Docker守护进程或允许特权嵌套容器。转换任务只接收核准输入，不注入RDS/OSS凭据，也不能访问元数据；FDE-025/FDE-021须实现并验证其隔离。若选用短时SAE Job，另登记触发与限时设置，不将任务表替换成Web进程内定时器。[SAE Job能力](https://help.aliyun.com/zh/sae/quick-start-with-job-tasks)。

SAE、RDS和OSS优先同地域；为SAE绑定可达RDS的VPC/交换机、安全组及白名单，OSS内部endpoint仅在网络实际可达时使用。公网入口、认证中心访问、镜像拉取和必要出口分别核对网络及计费，不默认新增自管反向代理主机。OSS只持久保存对象，不承担SSR、鉴权或后台计算。

首次资源准备留到FDE-004/FDE-021实施：建立云效组织与GitHub服务连接、ACR个人版私有仓库、SAE Web/Worker及必要转换任务配置、目标RDS/OSS网络和身份，登记域名、证书及环境。日常流水线仅发布到已登记目标，不创建RDS/OSS，不自动执行数据库初始化、内容导入、课程发布或下载批准。当前这些资源与服务连接均未创建或验证。

| 配置组 | 配置内容与边界 |
| --- | --- |
| 中央认证 | 复用`AUTH_API_BASE_URL`、`AUTH_SESSION_ENDPOINT`及统一登录URL；核对认证Cookie域、Secure、SameSite、回跳Origin白名单、注销中继登记；不在FDE保管中央会话签名密钥 |
| RDS PostgreSQL | 服务端`DB_PROVIDER=aliyun_pg`、`DATABASE_URL`、TLS/CA与连接池；初始化CLI单独配置`DIRECT_DATABASE_URL`；不使用数据库公开密钥 |
| 新库初始化 | FDE初始化SQL留在应用目录，使用独立管理账号显式执行；不登记迁移历史，不在Web启动时自动DDL；本次没有真实RDS执行 |
| FDE OSS | `FDE_STORAGE_PROVIDER=aliyun_oss`、专用私有Bucket、region、endpoint及固定前缀；SAE生产身份与STS刷新需适配验证，不能沿用ECS元数据假设；浏览器不获得对象URL/凭据，不复用www默认资源桶 |
| 持续交付 | GitHub仓库与发布分支、Flow流水线/环境、ACR个人版仓库、SAE应用ID/地域/命名空间；部署清单绑定源码SHA、镜像tag/digest和配置版本；服务连接/密钥只在受控配置中引用 |
| FDE运行项 | 公共Origin、端口、正文和文件限额、作业租约/重试、临时盘路径、日志保留策略；服务端项不使用`VITE_`前缀 |
| 公开配置 | 仅站点标题、公开Origin和必要UI设置；不把数据库连接、RAM/STS凭据、对象临时URL或教师内容注入客户端 |

#### 12.1.1 OSS环境配置契约

共享OSS读取器和`zhiqiranxyz/.env.example`已实现`ecs_ram_role`、手工`sts`两种模式，现有xyz API/www经`scripts/server-env.ts`加载服务端白名单变量，空provider不启用OSS。FDE初始化时复用开发加载器；生产由SAE按Web/Worker分别注入运行配置，真实`.env.local`不进入Git、构建上下文或镜像层。下例仅用于本地STS开发，不是已经可用的SAE生产身份配置：

```dotenv
FDE_STORAGE_PROVIDER=aliyun_oss
FDE_OSS_BUCKET=your-fde-private-bucket
FDE_OSS_REGION=oss-cn-hangzhou
FDE_OSS_ENDPOINT=https://oss-cn-hangzhou.aliyuncs.com
FDE_OSS_ROOT_PREFIX=fde/dev/
FDE_OSS_CREDENTIAL_MODE=sts
ALIBABA_CLOUD_ACCESS_KEY_ID=replace-with-sts-access-key-id
ALIBABA_CLOUD_ACCESS_KEY_SECRET=replace-with-sts-access-key-secret
ALIBABA_CLOUD_SECURITY_TOKEN=replace-with-sts-security-token
```

SAE生产凭据接入是FDE-004的待实现项：先确认目标地域/应用类型支持的工作负载身份或受控凭据注入能力；如需服务端AssumeRole，明确可信调用身份、最小授权、STS取得与自动刷新流程，扩展配置及提供器后再验收。不能仅设置`FDE_OSS_CREDENTIAL_MODE=ecs_ram_role`和角色名，就认为SAE具备ECS实例元数据；现有手工STS模式没有自动刷新能力，也不能以定期人工重启作为生产刷新实现。不默认使用主账号长期AccessKey，不静默切换凭据来源，不放宽桶权限。

[RDS/OSS环境指南](../阿里云RDS-PostgreSQL环境配置指南.md)中的ECS示例仅适用于相应环境，不能作为SAE生产配置直接照抄；FDE-004完成SAE提供器时须同步该指南和环境模板。本次只调整设计，不修改适配器或真实凭据。运行参数和所有密钥均无`VITE_`前缀；构建/推送/发布身份与RDS/OSS运行身份分离，运行进程不注入`DIRECT_DATABASE_URL`，转换器不注入存储凭据。环境变量不会创建Bucket、设置ACL或授予RAM权限。

#### 12.1.2 云能力替代检查

| 能力 | 检查结论与阿里云/项目内方案 |
| --- | --- |
| 私有文件与存储SDK | 本轮替换项：OSS私有Bucket、官方Node SDK、服务端代理取流 |
| 公开数据库/存储密钥式鉴权 | 移除残留的公开密钥验证用语；使用RDS账号及OSS RAM服务身份，业务操作者仍由SSO和AccessService校验 |
| 关系数据库及数据库RPC | 已使用RDS PostgreSQL标准连接、同事务SQL或受限数据库函数，无供应商数据库HTTP RPC依赖 |
| 应用托管与持续交付 | SAE托管Nitro SSR/API及独立Worker；GitHub经云效基础版构建镜像，推送ACR个人版并自动发布；不依赖自管ECS或OSS静态托管 |
| 身份认证 | 继续复用项目自主统一认证中心；FDE不引入供应商用户池，新增短信能力如有需求沿用现有阿里云短信链路 |
| 作业、日志与分发 | 作业仍由RDS任务表/租约及Worker执行；日志保持现有结构化接口，部署时可接阿里云SLS；CDN仅作为公开资源的可选项，受限材料不走公共回源 |

以上是FDE目标方案，不等于其他业务域的存储或部署已改造；历史文档和其他站点仍可能保留原供应商用法，本轮不改写它们。

中央认证可以继续承载其他应用的注册流程，FDE页面不提供自行加入班级的入口。部署先验证真实SSO及FDE邀请范围；不得用现有www演示身份或关闭鉴权标志让验收变绿。

### 12.2 GitHub到SAE的自动构建与发布

首版以`main`作为发布分支，首次接入时登记实际仓库与分支；合并PR导致该分支Push后，Flow自动执行。PR检查由GitHub现有检查链路补齐FDE覆盖，不向不可信分支/PR提供发布身份；Flow不依赖GitHub源的原生PR合并事件。配置GitHub服务连接、Push Webhook及匹配的签名Secret，并限制分支与目标环境；源码仍留在GitHub。依据：[代码源触发](https://help.aliyun.com/zh/yunxiao/user-guide/code-source-trigger)、[Webhook签名配置](https://help.aliyun.com/zh/yunxiao/user-guide/pipeline-sources)。

```mermaid
flowchart LR
  G[GitHub发布分支Push] --> F[Flow固定源码SHA与变更范围]
  F --> C[检查、测试、构建与产物检查]
  C --> I[构建Web与Worker镜像]
  I --> A[ACR个人版 / 唯一tag与digest]
  A --> T[SAE测试环境发布与集成检查]
  T --> P[同一候选镜像 / SAE目标环境发布]
  P --> H[SSR与API健康检查及发布记录]
```

#### 12.2.1 触发范围与检查门禁

Flow由发布分支Push触发，仓库内脚本判定FDE影响范围，不依赖GitHub源原生路径过滤。范围包括`zhiqiranxyz/apps/fde/**`、`zhiqiran-shared/**`、`zhiqiranxyz/packages/core/**`、根`package.json`/`pnpm-lock.yaml`/`pnpm-workspace.yaml`、相关`tooling/**`、`scripts/**`以及发布配置。与目标环境最近成功发布的SHA比较，覆盖一次Push的全部提交；首次部署、基准缺失、历史不可取或判断失败时执行完整FDE检查和构建。只有证实无关时才记录理由并结束，不因未识别共享依赖而静默漏部署。

固定候选SHA后，从Git根按锁文件安装，明确执行FDE的`check`、`test`、`build`、`test:bundle`，并按依赖变更补跑共享包与xyz消费端回归；执行范围与命令见实施计划第六章。云环境准备后，候选还须通过专用RDS/OSS集成、SSO和浏览器E2E，凭据仅进入受控测试任务，不进入Docker构建。所需脚本缺失、空套件、失败、超时、取消或云凭据缺失均停止对应发布，不以跳过测试生成成功；根CI绿灯不能代替FDE结果。本次仅有文档检查，尚无Flow实际触发或流水线通过证据。

#### 12.2.2 镜像、发布及回滚

以Git根作为镜像构建上下文，按FDE专用Dockerfile构建Web、Worker与转换器，排除真实环境文件、密钥和受限教材原稿；公共静态资源与受限课程内容分别处理。镜像tag使用`<git-sha>-<flow-run-id>`等唯一标识，记录每个镜像digest、锁文件哈希、测试结果及构建记录，禁用`latest`和覆盖已有发布tag。不依赖ACR个人版提供服务端tag不可变能力；发布前核对tag对应digest，测试与后续环境推广使用同一候选镜像，不重建另一个镜像冒充已测产物。

Flow通过受限服务连接推送到ACR个人版私有仓库并更新已登记SAE应用；SAE配置镜像拉取身份。每个环境只允许一个发布流程运行，发布前重检候选SHA仍为允许发布的最新候选，陈旧/重复构建不得覆盖较新发布；普通Push由受保护分支规则控制，回滚使用独立、显式的受控操作。[Flow并发控制](https://help.aliyun.com/zh/yunxiao/user-guide/trigger-pipeline-operation-2/)。

先发布SAE测试环境并验证实际SSR页面、同源API、SSO及私有文件链路，再推广到目标环境；环境参数独立注入，域名回跳等公开配置也应支持运行时注入。采用分批发布与健康检查，配置SAE存活/就绪探针并检查真实HTTP响应；最终状态须等SAE发布单和发布后探测成功，不能只以API请求被接受或`.output`目录存在判断成功。SSR与业务API随同一Web镜像更新；Worker独立更新，须验证Web/Worker混合版本兼容、任务租约、幂等及优雅停止，转换器仍无RDS/OSS凭据或元数据访问。

发布失败即停止继续推广，保留失败记录；需要时回滚到已保留且与当前数据库/任务契约兼容的镜像，回滚后重新探测。部署清单记录源码SHA、Flow运行ID、Web/Worker/转换器tag与digest、SAE环境/应用/发布单、配置版本、实际检查结果及回滚目标。日常发布不自动DDL、不清库、不执行初始化或课程内容回退，不改变当前批准/撤销状态；保留旧镜像供应用代码回滚，不能用旧课程内容恢复访问。

#### 12.2.3 成本与资源边界

采用云效基础版公共构建集群与ACR个人版。2026-10-22核对的中国站规则：基础版构建额度为每组织每月3000核分，额度由组织内任务共享；ACR个人版限额免费且无SLA。首次实施核对目标账号/地域的可用性、私有仓库配额、构建额度和镜像拉取链路，不能把免费额度视为永久无限免费或包含SAE/RDS/OSS运行费用。镜像清理保留当前及明确回滚候选，不能删除正在运行或准备发布的digest；升级付费套餐不属于本次文档调整。[云效套餐](https://help.aliyun.com/zh/yunxiao/product-overview/billing-description/)、[ACR计费说明](https://help.aliyun.com/zh/acr/product-overview/billing-description)。

### 12.3 验证与恢复边界

`check`覆盖应用、Node作业/脚本和测试配置；`test`显式包含`src`与`tests`的纯策略及界面测试，Node与jsdom环境分开。云数据库/存储集成单独配置和命令，Playwright端到端另跑；禁止空套件、缺包或`--passWithNoTests`冒充通过。缺少云凭证时该项记录NOT_RUN/BLOCKED并阻断所需关口，不能用跳过集成测试换取网站Gate通过。

应用代码可以回滚到兼容构建；课程内容不提供历史回退。数据库备份、对象保留和审计日志用于运行故障恢复：恢复后先关闭相关入口，对照当前发布清单及权限变更记录重放撤销/收紧操作、核对当前对象和审批，再开放。无法确认当前授权的数据保持拒绝；不能用旧备份重新开放教师文件或保留某班旧课件。

最新撤销/审批审计须有独立于业务备份恢复点的保留副本。恢复不能同时覆盖掉用于证明“哪些权限已撤销”的唯一记录；缺少这些记录时，恢复出的批准和发放不直接激活，保持相关访问暂停并重新确认。已退役的nonce不会因为恢复旧数据或条件改回而重新成为有效授权。

## 十三 验证与可观测性

测试分为纯策略/渲染单测、真实RDS测试环境的数据库事务与独立私有存储集成、浏览器E2E、投屏/移动阅读及离线检查。Mock不能代替事务回滚、RLS、私有存储和跨实例撤销验证；这些是后续FDE开发关口，本次平台调整不执行。

测试固定建两个同科目班级（含获准结课班）、另一个无授权科目、教师/学员双角色账号、编辑、审批管理员、发布管理员、过期和撤销成员。用讲义与教师Word专用标记检查学员HTML、hydration/loader数据、JS产物、预览、PDF和ZIP，不能仅断言按钮不存在。

| 验证对象 | 通过标准 |
| --- | --- |
| PRD覆盖 | 实施计划逐项映射FR01—FR08、FR10—FR12与AC01—AC18 |
| 越权与撤销 | 用户、班级、科目、访问身份和文件条件矩阵零越权；未授权访问表/数据库函数/存储受限对象失败；撤销后的下一请求失败 |
| 发布一致性 | 草稿不改线上；准备/事务/通知失败分别注入；两班统一当前数据；旧正文或包不能覆盖新批准条件 |
| 本次补充回归 | 实施计划RV01—RV09覆盖函数直调、内联阶段内容、条件改回、旧派生产物、准备后变更、共享回收、安全预览、作业委托及测试发现；分别关联原AC，不另增PRD功能 |
| 性能 | 50名学员+2名教师；记录设备、网络及文件大小，普通页面冷启动可读P95≤3秒，已加载翻页P95≤200ms，成功开放后刷新可见≤5秒；重任务不阻断授课 |
| 交付质量 | 原文件哈希一致，PDF/DOCX可打开且版式正确；真实断网检查学员/教师分包；浏览器按PRD第十一章执行 |
| 运行 | requestId串联SSO、策略拒绝、发放、审批、发布与作业；日志可定位失败，不含正文、密钥和业务文档 |

监控指标包括会话验证失败、授权拒绝原因计数、数据库函数错误、下载失败/吞吐、队列等待/失败、发布成功/失败、页面与翻页延迟。采集结果只用于运维，不计算学习成绩。

## 十四 开发前必须实证的集成点

| 编号 | 当前结论 | 实施验证与负责人 |
| --- | --- | --- |
| V01 | 框架及空FDE目录已核实，FDE尚未初始化 | 工程负责人在锁定依赖下完成SSR、Node构建及工作区接入 |
| V02 | 中央SSO接口和转发契约存在，FDE子域未验证 | 身份与运维负责人验证Cookie、回跳、过期、撤销和跨窗口，未通过不开放受限课件 |
| V03 | RDS连接与通用CRUD已有平台代码，FDE事务函数仍未实现；当前无RDS实例 | 后续验证原子回滚、业务角色检查、越权拒绝及并发发布；本次文档调整不冒充运行通过 |
| V04 | 共享OSS适配器与本地模拟检查已实现；FDE授权接入、RAM角色及私有Bucket策略未实现/配置，真实OSS为NOT_RUN | FDE-004验证匿名/未授权RAM身份拒绝、服务身份取流、凭据刷新、HEAD/Range/取消、哈希及回收；课程撤销后的新网关请求拒绝 |
| V05 | 共享PDF能力仅是描述器，FDE真实导出未实现 | 内容与工程负责人用三样章验证中文字体、图片表格、教师备注隔离、Word编辑和原始字节 |
| V06 | 已确定GitHub→云效基础版→ACR个人版→SAE；Flow、仓库、SAE应用及生产身份尚未配置，真实部署NOT_RUN | FDE-021验证相关路径Push自动触发、固定SHA/digest、门禁失败阻断、串行发布、SAE SSR/API及Worker、身份/网络/隔离与兼容回滚；绑定实际发布单和证据 |
| V07 | 现有共享包不提供待批PDF/DOCX原件的受控预览 | FDE-025先验证图片/清理HTML预览、转换限额及任务凭据，FDE-009再接审批；源文件不得提前下发 |

这些验证点属于实施计划中的先决任务，不是要求另行选择技术框架。未指定的人名、生产域名/资源、访问保留期限和运营负责人在上线前登记；技术实现及测试环境工作可按计划推进。

## 十五 文档记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| 1.0 | 2026-10-19 | 依据PRD v1.3及zhiqiran当前源码建立FDE应用方案，明确四项规则、云PG事务、统一认证、私有下载、测试和部署边界 |
| 1.1 | 2026-10-19 | 对照未变的PRD及仓库快照复核：补班级授课与试用边界、正文块阶段权限、函数直调及CSRF、审批/发放退役、派生失效、安全预览、任务委托、共享回收和迁移/测试边界；同步任务依赖及验收 |
| 1.2 | 2026-10-21 | 数据库统一为阿里云RDS PostgreSQL；改用服务端标准连接/事务及全新初始化；无旧数据转移、无迁移记录表；真实RDS验证留待购买实例后的开发阶段 |
| 1.3 | 2026-10-22 | 以docs/fde为唯一文档源；存储改为OSS私有桶与RAM服务身份，补配置、取流、回收及云能力替代映射；同步任务/验证/估算，云资源与运行验收均未执行 |
| 1.4 | 2026-10-22 | 同步已实现的共享OSS配置/适配器及xyz环境模板与加载器；明确本地模拟检查和FDE业务/真实OSS验收边界，未创建云资源 |
| 1.5 | 2026-10-22 | 部署改为云效基础版+ACR个人版+SAE+RDS PostgreSQL+OSS；定义GitHub Push到SSR/API自动发布、镜像绑定、门禁/回滚及SAE凭据适配边界；仅文档同步，未创建云资源 |
