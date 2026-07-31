import { ShieldAlert } from "lucide-react";

import { runtimeEnv } from "@/core/config/runtime-env";
import { ActionButton } from "@/shared/ui/action-button";

export function AccessPanel({
  title,
  description,
}: {
  readonly title: string;
  readonly description: string;
}) {
  return (
    <section className="access-panel">
      <ShieldAlert size={20} />
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="access-panel-actions">
        <ActionButton href={runtimeEnv.authLoginUrl}>去统一认证中心登录</ActionButton>
        <ActionButton href={runtimeEnv.authRegisterUrl} tone="secondary">
          注册新账号
        </ActionButton>
        <ActionButton href={runtimeEnv.authForgotPasswordUrl} tone="secondary">
          找回密码
        </ActionButton>
        <ActionButton href="/" tone="secondary">
          返回主站首页
        </ActionButton>
      </div>
    </section>
  );
}
