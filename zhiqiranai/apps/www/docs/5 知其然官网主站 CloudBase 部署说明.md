## 1. 目标与结论

本文说明如何将 `zhiqiranai/apps/www` 官网主站部署到 CloudBase。

当前已验证成功的部署方式只有一种：

- 使用 **CloudBase 云托管**
- 使用 **GitHub 仓库拉取代码**
- 使用仓库根目录下的 **Dockerfile** 构建镜像并启动服务

结论如下：

- `apps/www` 是 `TanStack Start + Nitro + Vite` 的 SSR 应用
- 当前工程为多层 monorepo，源码直连构建方式在 CloudBase 上容易出现工作目录、workspace 依赖和构建产物路径错位
- 生产部署应统一使用 **Dockerfile 方式**
- CloudBase 控制台中的 **目标目录填写 `.`**
- CloudBase 控制台中的 **服务端口填写 `3000`**

---

## 2. 仓库结构说明

当前 GitHub 仓库根目录为：

```text
zhiqiran
```

官网主站工程目录为：

```text
zhiqiranai/apps/www
```

CloudBase 使用的 Dockerfile 位于仓库根目录：

```text
zhiqiran/Dockerfile
```

---

## 3. 部署方式

### 3.1 推荐方式

只使用以下方式部署：

1. 将代码推送到 GitHub
2. 在 CloudBase 云托管中选择 GitHub 仓库部署
3. 选择使用 Dockerfile 构建
4. 目标目录填写 `.`
5. 服务端口填写 `3000`
6. 配置生产环境变量
7. 部署并验证站点可用性

### 3.2 不再使用的方式

以下方式不再作为官网主站部署方案：

- 无 Dockerfile 的源码直接构建
- 仅填写“目标目录 + 进程启动命令”的默认 Node.js 部署方式
- 静态网站托管

原因：

- 当前仓库不是单体应用，而是 monorepo
- `apps/www` 依赖 workspace 包
- SSR 应用需要明确的构建和运行入口
- Dockerfile 方式已经验证成功，路径最稳定

---

## 4. Dockerfile 口径

当前实际使用的 Dockerfile 位于：

- [zhiqiran/Dockerfile](file:///Users/anray/Documents/project/zhiqiran/Dockerfile)

当前 Dockerfile 的关键口径如下：

- 基础镜像：`node:22-bookworm-slim`
- 构建阶段会执行：
  - `cp zhiqiranai/.env.example zhiqiranai/.env.local`
  - `pnpm install --frozen-lockfile`
  - `pnpm --dir zhiqiranai build:www`
- 运行阶段启动命令：
  - `node zhiqiranai/apps/www/.output/server/index.mjs`
- 容器监听：
  - `HOST=0.0.0.0`
  - `PORT=3000`
  - `EXPOSE 3000`

这也是 CloudBase 需要对齐的唯一部署口径。

---

## 5. CloudBase 控制台填写方式

在 CloudBase 云托管中创建或编辑服务时，按以下方式填写。

### 5.1 基础信息

- 部署来源：GitHub 仓库
- 构建方式：Dockerfile
- 代码仓库：`zhiqiran`
- 分支：建议 `main` 或正式发布分支

### 5.2 构建设置

- 目标目录：`.`
- Dockerfile 文件：`有`
- Dockerfile 路径：`Dockerfile`

说明：

- `.` 表示以 GitHub 仓库根目录 `zhiqiran` 作为构建上下文
- 因为 Dockerfile 就放在仓库根目录，所以目标目录不应填写 `zhiqiranai`

### 5.3 启动与端口

- 服务端口：`3000`

如果控制台仍显示“进程启动命令”输入框，优先以 Dockerfile 中的 `CMD` 为准，不额外覆盖。

当前 Dockerfile 内部已经固定启动命令为：

```bash
node zhiqiranai/apps/www/.output/server/index.mjs
```

---

## 6. 环境变量

在 CloudBase 服务配置中至少填写以下环境变量：

```env
NODE_ENV=production
HOST=0.0.0.0
PORT=3000
VITE_WWW_BASE_URL=https://www.zhiqiran.ai
VITE_SHU_APP_URL=https://shu.zhiqiran.ai
VITE_WEN_APP_URL=https://wen.zhiqiran.ai
AUTH_PROVIDER=zhiqiran_auth
AUTH_BASE_URL=https://auth.zhiqiran.ai
AUTH_API_BASE_URL=https://auth.zhiqiran.ai
AUTH_COOKIE_NAME=zhiqiran_session
AUTH_COOKIE_DOMAIN=.zhiqiran.ai
AUTH_SESSION_SECRET=请填写生产密钥
AUTH_JWT_ISSUER=auth.zhiqiran.ai
AUTH_JWT_AUDIENCE=zhiqiran-web
AUTH_ALLOWED_RETURN_TO_ORIGINS=https://www.zhiqiran.ai,https://shu.zhiqiran.ai,https://wen.zhiqiran.ai
PLATFORM_CORE_AUTH_SESSION_ENDPOINT=/api/auth/session
```

说明：

- `VITE_*` 变量用于前端构建
- `AUTH_*` 变量用于服务运行
- `PORT` 必须与 CloudBase 控制台中的服务端口 `3000` 保持一致

---

## 7. 部署步骤

1. 将当前仓库代码推送到 GitHub
2. 打开 CloudBase 云托管
3. 选择 GitHub 仓库部署
4. 选择仓库与分支
5. 选择使用 Dockerfile
6. 将目标目录填写为 `.`
7. 将 Dockerfile 路径填写为 `Dockerfile`
8. 将服务端口填写为 `3000`
9. 配置环境变量
10. 触发部署
11. 等待版本状态变为正常
12. 使用 CloudBase 提供域名完成首轮访问验证

---

## 8. 验证项

部署完成后，至少验证以下内容：

- 首页可正常访问
- `/products`、`/scenarios`、`/about`、`/contact` 可正常访问
- 页面无样式丢失、图片 404、脚本 404
- `/api/auth/session` 可正常返回
- 登录、退出链路正常
- 服务日志无持续报错

---

## 9. 常见检查点

如果部署异常，优先检查以下几项：

1. 是否选择了 **Dockerfile** 方式，而不是源码直连方式
2. 目标目录是否填写为 `.`
3. Dockerfile 路径是否填写为 `Dockerfile`
4. 服务端口是否填写为 `3000`
5. CloudBase 环境变量中的 `PORT` 是否也是 `3000`
6. Node 服务是否监听 `0.0.0.0:3000`

---

## 10. 官方参考

- CloudBase 云托管文档：https://docs.cloudbase.net/run/introduction
- CloudBase CLI 文档：https://docs.cloudbase.net/cli-v1/install

对当前 `apps/www` 而言，已验证成功的上线方式为：

- GitHub 仓库拉取
- Dockerfile 构建
- 目标目录 `.`
- 服务端口 `3000`
