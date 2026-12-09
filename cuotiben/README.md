# 错题本微信小程序

参考 [margrop/wrong-notebook](https://github.com/margrop/wrong-notebook) 的核心学习闭环实现的原生微信小程序：拍照或文字录入错题，由阿里云百炼中配置的模型识题、解答、分析错因、标注知识点，再通过变式练习和间隔复习跟踪掌握情况。实际模型以 `.env` 的 `BAILIAN_MODEL_ID` 为准。

## 功能

- 微信 `code2session` 登录，Bearer 会话和按用户隔离的数据。
- 首次登录强制完善手机号，可选择微信绑定手机号或手工输入新号码；个人页支持后续更换。
- 拍照、相册或文字录入；AI 结果可校对后保存，也支持不调用 AI 直接保存。
- 错题搜索、学科/掌握状态筛选、详情编辑、原图查看和删除。
- AI 生成变式题、自动判题和点评，保留练习历史。
- 1、2、4、7、15、30 天间隔复习，答错后重新进入待复习。
- 每日 AI 调用限额、Token 用量记录、请求体大小限制和参数化 SQL。

## 结构

```text
miniprogram/          原生微信小程序（无构建步骤）
server/               Node.js HTTP API、微信登录、百炼接入
database/             PostgreSQL 顺序迁移
scripts/              数据库迁移和静态检查
deploy/               ECS systemd 与 Nginx 示例
```

技术栈为 Node.js 22.9+、原生微信小程序、`pg` 和 PostgreSQL 14+。百炼通过 OpenAI 兼容的 Chat Completions 接口调用，实际模型由 `.env` 的 `BAILIAN_MODEL_ID` 决定，默认示例为 `qwen4-max`。

## 微信登录与手机号

首次登录后，小程序会弹出不可跳过的手机号确认窗口，用户可以：

1. 点击“使用微信绑定手机号”，通过微信 `button open-type="getPhoneNumber"` 授权。小程序把临时 `code` 发给服务端，服务端使用微信 `access_token` 调用 `getuserphonenumber`，再保存手机号及 `wechat` 来源。
2. 手工输入其他手机号，确认后保存为 `manual` 来源。号码支持 5 至 15 位数字和可选国际区号，服务端会去除空格与连字符。

手机号确认后才写入 RDS，接口只向小程序返回脱敏号码。个人页可以查看已绑定号码并重新选择微信号码或手工更换。微信 AppSecret 和 `access_token` 只存在于服务端，`access_token` 会按有效期缓存。

微信手机号快捷验证仅向非个人主体且完成认证的小程序开放，并需要在小程序后台的用户隐私保护指引中声明“手机号”。每个小程序账号的体验额度用完后，还需要在微信公众平台购买资源包。开发登录无法模拟真实微信授权，可使用手工号码流程联调；发布前需用真实微信账号验证 `getPhoneNumber` 弹窗和绑定结果。

如果点击按钮后没有返回授权 `code`，组件会分别提示用户取消、能力未开通、隐私指引未配置、额度不足或基础库未返回授权码。开发者工具控制台会记录不包含授权码的 `errno` 和 `errMsg`：`102` 通常表示能力未开通，`104`/`112` 表示隐私授权配置问题，`1400001` 表示额度不足。权限、认证、隐私审核和额度问题需要在微信公众平台处理，不能通过服务端修改绕过。

手机号授权 `code` 只能使用一次且有效期为 5 分钟。开发者工具项目的 `appid`、生成授权码的小程序 AppID 和服务端 `WECHAT_APP_ID` 必须一致；修改 AppID 后需要重新编译小程序，并重新启动 API 以清理旧缓存。部分 PC 微信环境可能在 `code` 首尾附加引号，服务端会在请求微信前自动清理这些引号。若仍失败，应根据服务端日志中的微信 `errcode` 排查：`40013` 表示小程序 AppID 与服务端配置不匹配，`40029` 表示授权码无效或已使用，`45011` 表示调用过于频繁。日志只记录错误码和微信错误描述，不记录授权码、访问凭证或完整手机号。

## 模型配置

开发阶段可以切换不同模型比较识题、变式和判题效果，例如 `deepseek-v4.1-flash-1017`，以及后续计划评估的 Kimi 3.1 Pro。模型 ID 以百炼控制台为准，修改后重启 API 即可，无需更改代码：

```dotenv
BAILIAN_MODEL_ID=deepseek-v4.1-flash-1017
```

所选模型必须能够通过 `BAILIAN_BASE_URL` 使用 OpenAI 兼容的 Chat Completions 接口。拍照识题还要求模型支持图片 Base64 Data URL 输入；结构化结果依赖 JSON Object 输出能力。纯文本模型只适合文字录入、变式和判题，不能直接用于拍照识题。

不同模型的图片理解、JSON 字段稳定性、响应速度、上下文长度和价格可能不同。每次切换后应重新验证“图片识题 → 保存 → 变式 → 判题”链路，并检查 `ai_usage` 中按模型记录的 Token 用量。`GET /health` 会返回当前实际生效的模型 ID。默认 `qwen4-max` 支持图像输入和 JSON Object 输出，参见[阿里云模型文档](https://help.aliyun.com/zh/model-studio/qwen4-max)。

## 本地启动

1. 安装依赖：

   ```bash
   pnpm install
   ```

2. 准备 PostgreSQL 14+ 数据库，复制并填写环境变量：

   ```bash
   cp .env.example .env
   ```

   本地微信开发者工具联调可设置：

   ```dotenv
   ALLOW_DEV_AUTH=true
   DATABASE_SSL=false
   ```

   开发登录默认使用 `local-student` 本地用户；生产环境会被强制禁用。

3. 执行迁移并启动 API：

   ```bash
   pnpm migrate
   pnpm dev
   ```

   健康检查为 `GET /health`，数据库就绪检查为 `GET /ready`。

4. 在微信开发者工具中导入本目录，将 `project.config.json` 的 `appid` 替换为自己的小程序 AppID。该 AppID 必须与 `.env` 的 `WECHAT_APP_ID` 完全一致，`WECHAT_APP_SECRET` 也必须属于同一个小程序。`miniprogram/config.js` 默认使用 `http://127.0.0.1:3000` 和真实微信登录；不需要微信能力的纯本地联调可临时改用 `AUTH_MODE: "dev"`。

5. 真机或发布前，把 `miniprogram/config.js` 改为：

   ```js
   module.exports = {
     API_BASE_URL: "https://api.example.com",
     AUTH_MODE: "wechat",
     DEV_OPENID: "",
   };
   ```

   同时在微信公众平台配置 `request` 和 `downloadFile` 合法域名，并启用 `project.config.json` 中的 URL 校验。正式小程序请求必须使用已备案的 HTTPS 域名。

## 阿里云 ECS / RDS 部署

1. 创建 RDS PostgreSQL 14+ 实例和独立数据库账号。RDS 与 ECS 放在同一 VPC，只向 ECS 所在安全组开放 PostgreSQL 端口，不对公网开放。
2. 在 ECS 安装 Node.js 22.9+ 和 pnpm，将本仓库放在 `/opt/zhiqiran`，在仓库根目录执行 `pnpm install --filter cuotiben --prod --frozen-lockfile`。
3. 按 `.env.example` 在 `/etc/cuotiben/cuotiben.env` 配置 RDS、微信小程序和百炼参数。文件仅允许服务账号读取，不要写入镜像或提交到 Git。
4. 生产环境保持 `NODE_ENV=production`、`ALLOW_DEV_AUTH=false`。微信密钥使用小程序后台的 AppID/AppSecret，百炼密钥使用 `DASHSCOPE_API_KEY`。
5. RDS 开启 SSL 时保持 `DATABASE_SSL=true`。建议下载 RDS CA 证书，设置 `DATABASE_SSL_CA_FILE=/etc/cuotiben/rds-ca.pem` 和 `DATABASE_SSL_REJECT_UNAUTHORIZED=true`。
6. 在 `cuotiben` 目录先运行 `pnpm migrate`，再参考 `deploy/cuotiben.service` 配置 systemd。Nginx 使用 `deploy/nginx.conf`，把 `api.example.com` 换成真实域名并配置 TLS 证书。
7. ECS 安全组只开放必要的 80/443 和受限来源的 SSH；不要直接开放 3000。部署后检查 `/health`、`/ready`，再执行小程序上传和微信审核。

## API 概览

| 方法             | 路径                         | 用途                 |
| ---------------- | ---------------------------- | -------------------- |
| POST             | `/v1/auth/wechat`            | 微信登录             |
| GET              | `/v1/users/me`               | 当前用户与脱敏手机号 |
| POST             | `/v1/users/me/phone`         | 手工确认手机号       |
| POST             | `/v1/users/me/phone/wechat`  | 微信授权手机号绑定   |
| GET/POST         | `/v1/questions`              | 错题列表 / 新建      |
| POST             | `/v1/questions/analyze`      | 配置模型识题与解析   |
| GET/PATCH/DELETE | `/v1/questions/:id`          | 详情 / 编辑 / 删除   |
| GET              | `/v1/questions/:id/image`    | 带鉴权的原图下载     |
| POST             | `/v1/questions/:id/practice` | 生成变式题           |
| POST             | `/v1/practice/:id/submit`    | 提交答案并 AI 判题   |
| GET              | `/v1/reviews/today`          | 今日到期复习         |
| POST             | `/v1/questions/:id/review`   | 提交自主复习结果     |
| GET              | `/v1/stats`                  | 学习统计             |

除健康检查、就绪检查和登录外，接口都要求 `Authorization: Bearer <token>`。

## 数据与运维说明

- 原图当前以 `BYTEA` 存在 RDS，单张限制 8 MB，适合 MVP 和小规模使用。用户量或图片量增长后应迁移到阿里云 OSS，数据库只保存对象键。
- `ai_usage` 保存模型、Token 和调用类型，可用于成本核算；`AI_DAILY_LIMIT` 是单用户每日成功调用次数限制。
- 备份 RDS，并定期清理 `sessions` 中过期记录。Nginx 与 systemd 示例需按实际服务器路径调整。
- AI 输出必须人工校对；不要上传包含个人隐私或与学习无关的敏感图片。
