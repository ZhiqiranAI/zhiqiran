import Credentials from "@auth/core/providers/credentials";
import { TanStackAuth } from "@zitadel/tanstack-auth";

import {
  findRegisteredUserByCredential,
  verifyRegisteredPassword,
} from "#/server/auth/register-service";
import { getAppEnv } from "#/server/core/env";

function resolveDemoUser(identifier: string, password: string) {
  const env = getAppEnv();
  const username = process.env.AUTH_DEMO_USER_USERNAME?.trim() || "demo";
  const phone =
    process.env.AUTH_DEMO_USER_PHONE?.trim() || env.AUTH_DEMO_USER_PHONE;
  const demoPassword =
    process.env.AUTH_DEMO_USER_PASSWORD?.trim() || "zhiqiran123";

  if (
    password !== demoPassword ||
    ![username, phone].includes(identifier.trim())
  ) {
    return null;
  }

  return {
    id: `demo_${username}`,
    name: "知其然演示用户",
    email: process.env.AUTH_DEMO_USER_EMAIL?.trim() || null,
  };
}

export const { handlers, getSession, auth } = TanStackAuth({
  trustHost: true,
  secret:
    getAppEnv().AUTH_TANSTACK_AUTH_SECRET ?? getAppEnv().AUTH_SESSION_SECRET,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        identifier: { label: "账号/手机号", type: "text" },
        password: { label: "密码", type: "password" },
      },
      authorize: async (credentials) => {
        const identifier = String(credentials.identifier ?? "").trim();
        const password = String(credentials.password ?? "");
        if (!identifier || !password) {
          return null;
        }

        const byUsername = await verifyRegisteredPassword({
          username: identifier,
          password,
        });
        if (byUsername) {
          return {
            id: byUsername.userId,
            name: byUsername.displayName,
            email: byUsername.email,
          };
        }

        const byPhone = await findRegisteredUserByCredential({
          credentialType: "phone",
          credential: identifier,
        });
        if (byPhone && byPhone.passwordHash) {
          const verifiedPhoneUser = await verifyRegisteredPassword({
            username: byPhone.username,
            password,
          });
          if (verifiedPhoneUser) {
            return {
              id: verifiedPhoneUser.userId,
              name: verifiedPhoneUser.displayName,
              email: verifiedPhoneUser.email,
            };
          }
        }

        return resolveDemoUser(identifier, password);
      },
    }),
  ],
});

export const { GET, POST } = handlers;
