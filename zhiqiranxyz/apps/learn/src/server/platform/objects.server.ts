import { readFile } from "node:fs/promises";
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
const ecsDevelopmentPrefix = "learn/ecs-development/";

export function createEcsDevelopmentStsSource(input: {
  origin: string;
  roleArn: string;
  credentialFile: string;
}): CredentialSource {
  if (process.env.LEARN_ADAPTER_MODE !== "real")
    throw new DataError("REAL_CREDENTIALS_DISABLED");
  if (
    input.origin !== "https://learn-dev.zhiqiran.xyz" ||
    !/^acs:ram::\d+:role\/zhiqiran-learn-ecs-development$/.test(input.roleArn) ||
    !input.credentialFile.startsWith("/")
  )
    throw new DataError("CREDENTIAL_CONFIG_INVALID");
  return {
    id: input.roleArn,
    async getCredential() {
      try {
        const response = JSON.parse(await readFile(input.credentialFile, "utf8"));
        const credential = response?.Credentials;
        const validFor = Date.parse(credential?.Expiration) - Date.now();
        if (
          typeof response?.AssumedRoleUser?.Arn !== "string" ||
          response.AssumedRoleUser.Arn !== input.roleArn + "/learn-ecs-development" ||
          !(validFor > 30_000 && validFor <= 3_600_000) ||
          ![
            credential.AccessKeyId,
            credential.AccessKeySecret,
            credential.SecurityToken,
          ].every((field) => typeof field === "string" && /^\S+$/.test(field))
        )
          throw new Error();
        return {
          accessKeyId: credential.AccessKeyId,
          accessKeySecret: credential.AccessKeySecret,
          securityToken: credential.SecurityToken,
        };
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

export async function createEcsDevelopmentObjectAdapter(
  config: Omit<FdeOssConfig, "credentials" | "rootPrefix">,
  source: CredentialSource,
  dependencies: Pick<OssAdapterDependencies, "createClient"> = {},
) {
  const store = await createPrivateObjectAdapter(
    { ...config, rootPrefix: ecsDevelopmentPrefix },
    source,
    dependencies,
  );
  const scopedKey = (key: string) => {
    if (!key.startsWith("learn/")) throw new DataError("OBJECT_UNAVAILABLE");
    return store.keyFor(key.slice("learn/".length));
  };
  return {
    async headObject(key: string) {
      const metadata = await store.headObject(scopedKey(key));
      if (metadata.size === null) throw new DataError("OBJECT_UNAVAILABLE");
      return { ...metadata, size: metadata.size };
    },
    async getObjectStream(
      key: string,
      options?: Parameters<typeof store.getObjectStream>[1],
    ) {
      const result = await store.getObjectStream(scopedKey(key), options);
      return { ...result, size: result.size ?? undefined };
    },
    putObject: (
      key: string,
      input: Parameters<typeof store.putObject>[1],
      options: Parameters<typeof store.putObject>[2],
    ) => store.putObject(scopedKey(key), input, options),
    deleteObject: (key: string) => store.deleteObject(scopedKey(key)),
  };
}
