import { constants } from "node:fs";
import { open } from "node:fs/promises";
import type { FdeOssConfig } from "@zhiqiran/platform/node-entry";
import type {
  OssAdapterDependencies,
  OssTemporaryCredentials,
} from "@zhiqiran/platform/node-entry";
import { DataError } from "./database.server";

export type CredentialSource = {
  id: string;
  getCredential: () => Promise<OssTemporaryCredentials>;
};
export function createEcsStsFileSource(
  mode: "fixture" | "real",
  file: string | undefined,
): CredentialSource {
  if (mode !== "real" || process.env.LEARN_ADAPTER_MODE !== "real")
    throw new DataError("REAL_CREDENTIALS_DISABLED");
  if (file !== "/run/learn/oss/credentials.json")
    throw new DataError("CREDENTIAL_CONFIG_INVALID");
  return {
    id: "ecs-sts-file",
    async getCredential() {
      try {
        const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
        try {
          const stat = await handle.stat();
          if (!stat.isFile() || (stat.mode & 0o077) !== 0 || stat.uid !== process.getuid?.() || stat.size > 8192)
            throw new Error();
          const data = JSON.parse(await handle.readFile("utf8"));
          const { accessKeyId, accessKeySecret, securityToken, expiresAt } = data;
          const expiry = Date.parse(expiresAt);
          if (
            ![accessKeyId, accessKeySecret, securityToken].every((value) => typeof value === "string" && value.length > 0) ||
            !Number.isFinite(expiry) || expiry <= Date.now() + 30_000
          ) throw new Error();
          return { accessKeyId, accessKeySecret, securityToken };
        } finally {
          await handle.close();
        }
      } catch {
        throw new DataError("CREDENTIALS_UNAVAILABLE");
      }
    },
  };
}

export function createSaeOidcSource(
  input: {
    mode: "fixture" | "real";
    roleArn: string;
    oidcProviderArn: string;
    tokenFile: string;
    sessionName: string;
  },
  factory?: () => Promise<{
    getCredential: () => Promise<Partial<OssTemporaryCredentials>>;
  }>,
): CredentialSource {
  if (
    !input.roleArn ||
    !input.oidcProviderArn ||
    !input.tokenFile.startsWith("/") ||
    !/^[a-zA-Z0-9._-]{1,64}$/.test(input.sessionName)
  )
    throw new DataError("CREDENTIAL_CONFIG_INVALID");
  if (
    !factory &&
    (input.mode !== "real" || process.env.LEARN_ADAPTER_MODE !== "real")
  )
    throw new DataError("REAL_CREDENTIALS_DISABLED");
  let client:
    | Promise<{
        getCredential: () => Promise<Partial<OssTemporaryCredentials>>;
      }>
    | undefined;
  return {
    id: input.roleArn,
    async getCredential() {
      try {
        client ??= factory
          ? factory()
          : (async () => {
              const { default: Credential, Config } =
                await import("@alicloud/credentials");
              // Explicit OIDC, never the SDK's default chain, ECS IMDS or env-key fallback.
              return new Credential(
                new Config({
                  type: "oidc_role_arn",
                  roleArn: input.roleArn,
                  oidcProviderArn: input.oidcProviderArn,
                  oidcTokenFilePath: input.tokenFile,
                  roleSessionName: input.sessionName,
                }),
              );
            })();
        const next = await (await client!).getCredential();
        if (!next.accessKeyId || !next.accessKeySecret || !next.securityToken)
          throw new Error();
        return {
          accessKeyId: next.accessKeyId,
          accessKeySecret: next.accessKeySecret,
          securityToken: next.securityToken,
        };
      } catch {
        client = undefined;
        throw new DataError("CREDENTIALS_UNAVAILABLE");
      }
    },
  };
}

export async function createPrivateObjectAdapter(
  config: Omit<FdeOssConfig, "credentials">,
  source: CredentialSource,
  dependencies: Pick<OssAdapterDependencies, "createClient"> = {},
) {
  const { createFdeOssStorage } = await import("@zhiqiran/platform/node-entry");
  // Reuse the shared adapter's role-refresh hook. Its internal legacy name is
  // ecs_ram_role, but the overridden provider below is the only credential source.
  // No default ECS/IMDS factory is reachable from this bridge.
  return createFdeOssStorage(
    { ...config, credentials: { mode: "ecs_ram_role", roleName: source.id } },
    {
      ...dependencies,
      createRoleCredentials: (id) => {
        if (id !== source.id) throw new DataError("CREDENTIALS_UNAVAILABLE");
        return { getCredential: () => source.getCredential() };
      },
    },
  );
}
