/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SITE_TITLE?: string;
  readonly VITE_AUTH_PROVIDER?: string;
  readonly VITE_AUTH_API_BASE_URL?: string;
  readonly VITE_AUTH_SESSION_ENDPOINT?: string;
  readonly VITE_STORAGE_BUCKET?: string;
  readonly VITE_DB_PROVIDER?: string;
  readonly VITE_PLATFORM_ENV_ID?: string;
  readonly VITE_PLATFORM_REGION?: string;
  readonly VITE_PLATFORM_PUBLISHABLE_KEY?: string;
  readonly VITE_SKILL_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
