**放置位置**

- 在仓库根目录分别创建：
  - ` /Users/anray/Documents/project/zhiqiran/zhiqirancom/.env.local`
  - ` /Users/anray/Documents/project/zhiqiran/zhiqiranai/.env.local`
- 两边的 `AUTH_SESSION_SECRET`、`AUTH_OAUTH_CLIENT_SECRET`、`AUTH_OAUTH_CLIENTS_JSON` 里的 `clientSecret` 要保持一致。

**zhiqirancom/.env.local**

```env
# ------------------------------
# Runtime
# ------------------------------
NODE_ENV=development

# ------------------------------
# AI
# ------------------------------
AI_ROUTE_STRATEGY=standard
AI_MAX_RETRIES=2
AI_STREAM_TIMEOUT_MS=60000
AI_TASK_TIMEOUT_MS=120000
DEEPSEEK_API_KEY=your-deepseek-api-key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-pro
QWEN_API_KEY=your-qwen-api-key
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_VISION_MODEL=qwen3.7-max-vision

OPENAI_TEXT_BASE_URL=https://api.deepseek.com
OPENAI_TEXT_API_KEY=your-deepseek-api-key
OPENAI_TEXT_MODEL=deepseek-v4-pro
OPENAI_VISION_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
OPENAI_VISION_API_KEY=your-qwen-api-key
OPENAI_VISION_MODEL=qwen3.7-max-vision

# ------------------------------
# Unified Auth / SSO Server
# zhiqirancom/apps/api => auth.zhiqiranai.com:3020
# ------------------------------
AUTH_PROVIDER=zhiqiran_auth
AUTH_BASE_URL=http://auth.zhiqiranai.com:3020
AUTH_API_BASE_URL=http://auth.zhiqiranai.com:3020
AUTH_ISSUER=http://auth.zhiqiranai.com:3020
AUTH_LOGIN_ENTRY_URL=http://auth.zhiqiranai.com:3020/login
AUTH_REGISTER_ENTRY_URL=http://auth.zhiqiranai.com:3020/register

AUTH_COOKIE_NAME=zhiqiran_session
AUTH_COOKIE_DOMAIN=.zhiqiranai.com
AUTH_SESSION_SECRET=dev-shared-secret
AUTH_TANSTACK_AUTH_SECRET=dev-tanstack-auth-secret
AUTH_OAUTH_JWT_KID=zr-sso-dev-rs256

AUTH_OAUTH_CODE_TTL_SECONDS=300
AUTH_OAUTH_ACCESS_TOKEN_TTL_SECONDS=900
AUTH_OAUTH_REFRESH_TOKEN_TTL_SECONDS=2592000

AUTH_ALLOWED_RETURN_TO_ORIGINS=http://auth.zhiqiran.ai:3010,http://www.zhiqiran.ai:3001,http://shu.zhiqiran.ai:3000,http://wen.zhiqiran.ai:3002,http://www.zhiqiranai.com:3001

# 本地 OAuth 客户端注册表
AUTH_OAUTH_CLIENTS_JSON=[{"clientId":"zr-ai-gateway","displayName":"Zhiqiran AI Gateway","redirectUris":["http://auth.zhiqiran.ai:3010/callback"],"allowedScopes":["openid","profile","email","offline_access"],"firstParty":true,"clientSecret":"dev-shared-secret"},{"clientId":"zr-www-com","displayName":"Zhiqiran COM WWW","redirectUris":["http://www.zhiqiranai.com:3001/callback"],"allowedScopes":["openid","profile","email","offline_access"],"firstParty":true,"clientSecret":"dev-shared-secret"}]

# 本地演示账号
AUTH_DEMO_USER_USERNAME=demo
AUTH_DEMO_USER_PASSWORD=zhiqiran123
AUTH_DEMO_USER_PHONE=13800138000
AUTH_DEMO_USER_EMAIL=demo@zhiqiranai.com
AUTH_DEMO_USER_ROLE=teacher
AUTH_DEMO_USER_DISPLAY_NAME=知其然演示用户

# ------------------------------
# SMS / WeChat
# 本地先不接真实服务时可以留空
# ------------------------------
AUTH_SMS_ALIYUN_ACCESS_KEY_ID=
AUTH_SMS_ALIYUN_ACCESS_KEY_SECRET=
AUTH_SMS_ALIYUN_SIGN_NAME=
AUTH_SMS_ALIYUN_TEMPLATE_CODE=
AUTH_SMS_CODE_TTL_SECONDS=300
AUTH_SMS_SEND_COOLDOWN_SECONDS=60
AUTH_SMS_MAX_ATTEMPTS=5

AUTH_WECHAT_CLIENT_ID=
AUTH_WECHAT_CLIENT_SECRET=
AUTH_WECHAT_REDIRECT_URI=http://auth.zhiqiranai.com:3020/api/auth/callback

# ------------------------------
# CloudBase PostgreSQL
# 按项目规则，运行态优先走 CloudBase
# ------------------------------
DB_PROVIDER=cloudbase_pg
DB_SCHEMA=public

PLATFORM_SECRET_ID=your-cloudbase-secret-id
PLATFORM_SECRET_KEY=your-cloudbase-secret-key
PLATFORM_ENV_ID=your-cloudbase-env-id
PLATFORM_REGION=ap-shanghai
PLATFORM_API_KEY=your-cloudbase-server-api-key
PLATFORM_PUBLISHABLE_KEY=your-cloudbase-publishable-key
PLATFORM_REQUEST_TIMEOUT_MS=15000
PLATFORM_PROXY=

# ------------------------------
# Storage / Delivery
# ------------------------------
STORAGE_PROVIDER=local
STORAGE_BUCKET=local-dev
STORAGE_ADMIN_TOKEN=
STORAGE_PUBLIC_BASE_URL=http://localhost:3030
SITE_PRIMARY_DOMAIN_NOTEBOOK=http://www.zhiqiran.ai:3001
ASSET_PUBLIC_BASE_URL=http://localhost:3030
ASSET_PUBLIC_BASE_URL_STAGING=http://localhost:3030
ASSET_PUBLIC_BASE_URL_GRAY=http://localhost:3030
CDN_PURGE_TOKEN=local-dev-token
CDN_PURGE_DRY_RUN=true

# ------------------------------
# Observability
# ------------------------------
PLATFORM_ALERT_WEBHOOK_URL=
```

**zhiqiranai/.env.local**

```env
# ------------------------------
# Runtime
# ------------------------------
NODE_ENV=development

# ------------------------------
# AI
# ------------------------------
AI_ROUTE_STRATEGY=standard
AI_MAX_RETRIES=2
AI_STREAM_TIMEOUT_MS=60000
AI_TASK_TIMEOUT_MS=120000
DEEPSEEK_API_KEY=your-deepseek-api-key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-pro
QWEN_API_KEY=your-qwen-api-key
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_VISION_MODEL=qwen3.7-max-vision

OPENAI_TEXT_BASE_URL=https://api.deepseek.com
OPENAI_TEXT_API_KEY=your-deepseek-api-key
OPENAI_TEXT_MODEL=deepseek-v4-pro
OPENAI_VISION_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
OPENAI_VISION_API_KEY=your-qwen-api-key
OPENAI_VISION_MODEL=qwen3.7-max-vision

# ------------------------------
# AI Domain Gateway / Local Session
# zhiqiranai/apps/api => auth.zhiqiran.ai:3010
# ------------------------------
AUTH_PROVIDER=zhiqiran_auth
AUTH_BASE_URL=http://auth.zhiqiran.ai:3010
AUTH_API_BASE_URL=http://auth.zhiqiran.ai:3010
AUTH_COOKIE_NAME=zhiqiran_session
AUTH_COOKIE_DOMAIN=.zhiqiran.ai
AUTH_SESSION_SECRET=dev-shared-secret
AUTH_JWT_ISSUER=auth.zhiqiran.ai
AUTH_JWT_AUDIENCE=zhiqiran-web
AUTH_ALLOWED_RETURN_TO_ORIGINS=http://www.zhiqiran.ai:3001,http://shu.zhiqiran.ai:3000,http://wen.zhiqiran.ai:3002,http://auth.zhiqiran.ai:3010
PLATFORM_CORE_AUTH_SESSION_ENDPOINT=/api/auth/session

# 上游统一认证中心
AUTH_SSO_SERVER_BASE_URL=http://auth.zhiqiranai.com:3020
AUTH_OAUTH_CLIENT_ID=zr-ai-gateway
AUTH_OAUTH_CLIENT_SECRET=dev-shared-secret
AUTH_CALLBACK_URL=http://auth.zhiqiran.ai:3010/callback

# 本地 http 联调建议不要用 __Host- 前缀
AUTH_TRANSACTION_COOKIE_NAME=zr_oauth_tx

# 本地演示账号
AUTH_DEMO_USER_USERNAME=demo
AUTH_DEMO_USER_PASSWORD=zhiqiran123
AUTH_DEMO_USER_PHONE=13800138000
AUTH_DEMO_USER_EMAIL=demo@zhiqiran.ai
AUTH_DEMO_USER_ROLE=teacher
AUTH_DEMO_USER_DISPLAY_NAME=知其然演示用户

# ------------------------------
# CloudBase PostgreSQL
# 按项目规则，运行态优先走 CloudBase
# ------------------------------
DB_PROVIDER=cloudbase_pg
DB_SCHEMA=public

PLATFORM_SECRET_ID=your-cloudbase-secret-id
PLATFORM_SECRET_KEY=your-cloudbase-secret-key
PLATFORM_ENV_ID=your-cloudbase-env-id
PLATFORM_REGION=ap-shanghai
PLATFORM_API_KEY=your-cloudbase-server-api-key
PLATFORM_PUBLISHABLE_KEY=your-cloudbase-publishable-key
PLATFORM_REQUEST_TIMEOUT_MS=15000
PLATFORM_PROXY=

# ------------------------------
# Storage / Delivery
# ------------------------------
STORAGE_PROVIDER=local
STORAGE_BUCKET=local-dev
STORAGE_ADMIN_TOKEN=
STORAGE_PUBLIC_BASE_URL=http://localhost:3030
SITE_PRIMARY_DOMAIN_NOTEBOOK=http://www.zhiqiran.ai:3001
SITE_PRIMARY_DOMAIN_ZHIQISHU=http://shu.zhiqiran.ai:3000
ASSET_PUBLIC_BASE_URL=http://localhost:3030
ASSET_PUBLIC_BASE_URL_STAGING=http://localhost:3030
ASSET_PUBLIC_BASE_URL_GRAY=http://localhost:3030
CDN_PURGE_TOKEN=local-dev-token
CDN_PURGE_DRY_RUN=true

# ------------------------------
# Observability
# ------------------------------
PLATFORM_ALERT_WEBHOOK_URL=
```

**配套说明**

- `AUTH_COOKIE_DOMAIN` 两边不要写错：
  - `zhiqirancom` 用 `.zhiqiranai.com`
  - `zhiqiranai` 用 `.zhiqiran.ai`
- `AUTH_TRANSACTION_COOKIE_NAME` 本地 `http` 联调建议用 `zr_oauth_tx`，不要用默认的 `__Host-zr_oauth_tx`。
- 如果你还没配 `hosts`，记得加：
  - `auth.zhiqiran.ai`
  - `www.zhiqiran.ai`
  - `shu.zhiqiran.ai`
  - `wen.zhiqiran.ai`
  - `auth.zhiqiranai.com`
  - `www.zhiqiranai.com`

**启动命令**

- 统一认证中心：

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api
pnpm exec vite dev --port 3020
```

- AI 域网关：

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api
pnpm dev
```

- 官网 / 知其数 / 知其文：

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/www
pnpm dev

cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu
pnpm dev

cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen
pnpm dev
```
