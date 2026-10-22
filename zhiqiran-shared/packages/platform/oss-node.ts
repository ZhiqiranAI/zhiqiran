import { createHash } from "node:crypto";
import { Readable, Transform, PassThrough } from "node:stream";
import { pipeline } from "node:stream/promises";
import OSS from "ali-oss";
import Credential, { Config as CredentialConfig } from "@alicloud/credentials";

import {
  isOssKeyPath,
  requireFdeOssConfig,
  type FdeOssConfig,
} from "./oss-config";

export {
  getFdeOssConfig,
  requireFdeOssConfig,
  FdeOssConfigError,
} from "./oss-config";
export type { FdeOssConfig, OssEnvironment } from "./oss-config";

export class OssStorageError extends Error {
  constructor(
    readonly code: string,
    readonly operation: string,
  ) {
    super(`OSS ${operation} failed (${code})`);
    this.name = "OssStorageError";
  }
}

// Deliberately excludes URL signing, Bucket administration and public ACL APIs.
export type OssDataClient = Pick<
  OSS,
  "putStream" | "head" | "getStream" | "delete" | "abortMultipartUpload"
>;
export interface OssTemporaryCredentials {
  accessKeyId: string;
  accessKeySecret: string;
  securityToken: string;
}
export interface OssAdapterDependencies {
  createClient?: (options: OSS.Options) => OssDataClient;
  createRoleCredentials?: (roleName: string) => {
    getCredential(): Promise<OssTemporaryCredentials>;
  };
}

function failure(error: unknown, operation: string): OssStorageError {
  if (error instanceof OssStorageError) return error;
  const cause = error as { code?: string; name?: string; status?: number };
  const code = cause?.code ?? cause?.name;
  const mapped =
    code === "SecurityTokenExpired" ||
    code === "InvalidSecurityToken" ||
    code === "InvalidAccessKeyId"
      ? "OSS_CREDENTIALS_INVALID"
      : code === "NoSuchKey" || cause?.status === 404
        ? "OSS_NOT_FOUND"
        : code === "AccessDenied" || cause?.status === 403
          ? "OSS_ACCESS_DENIED"
          : "OSS_REQUEST_FAILED";
  // Do not propagate SDK messages, request URLs, signed headers or credential causes.
  return new OssStorageError(mapped, operation);
}

function checkAbort(signal: AbortSignal | undefined, operation: string) {
  if (signal?.aborted) throw new OssStorageError("OSS_ABORTED", operation);
}

function metadata(rawHeaders: object, status: number) {
  const headers = Object.fromEntries(
    Object.entries(rawHeaders).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  const length = headers["content-length"];
  return {
    status,
    size:
      length !== undefined &&
      /^\d+$/.test(length) &&
      Number.isSafeInteger(Number(length))
        ? Number(length)
        : null,
    contentType: headers["content-type"] ?? null,
    contentRange: headers["content-range"] ?? null,
    etag: headers.etag ?? null,
  };
}

function validateRange(range: string) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2]))
    throw new OssStorageError("OSS_INVALID_RANGE", "get");
  const start = match[1] ? Number(match[1]) : undefined;
  const end = match[2] ? Number(match[2]) : undefined;
  if (
    (start !== undefined && !Number.isSafeInteger(start)) ||
    (end !== undefined && !Number.isSafeInteger(end)) ||
    (start === undefined && end === 0) ||
    (start !== undefined && end !== undefined && end < start)
  ) {
    throw new OssStorageError("OSS_INVALID_RANGE", "get");
  }
}

// Construction is offline. Credentials/IMDS and OSS I/O start only on an operation.
export function createFdeOssStorage(
  config: FdeOssConfig = requireFdeOssConfig(),
  dependencies: OssAdapterDependencies = {},
) {
  if (typeof window !== "undefined")
    throw new OssStorageError("OSS_SERVER_ONLY", "init");
  let clientPromise: Promise<OssDataClient> | undefined;
  async function client(): Promise<OssDataClient> {
    if (!clientPromise) {
      clientPromise = (async () => {
        let initial: OssTemporaryCredentials;
        let refresh:
          | (() => Promise<{
              accessKeyId: string;
              accessKeySecret: string;
              stsToken: string;
            }>)
          | undefined;
        if (config.credentials.mode === "ecs_ram_role") {
          const role = dependencies.createRoleCredentials
            ? dependencies.createRoleCredentials(config.credentials.roleName)
            : new Credential(
                new CredentialConfig({
                  type: "ecs_ram_role",
                  roleName: config.credentials.roleName,
                  disableIMDSv1: true,
                }),
              );
          const read = async () => {
            const credentials = await role.getCredential();
            if (
              !credentials.accessKeyId ||
              !credentials.accessKeySecret ||
              !credentials.securityToken
            ) {
              throw new OssStorageError(
                "OSS_CREDENTIALS_INVALID",
                "credentials",
              );
            }
            return credentials as OssTemporaryCredentials;
          };
          initial = await read();
          refresh = async () => {
            const next = await read();
            return {
              accessKeyId: next.accessKeyId,
              accessKeySecret: next.accessKeySecret,
              stsToken: next.securityToken,
            };
          };
        } else initial = config.credentials;
        const options: OSS.Options = {
          bucket: config.bucket,
          region: config.region,
          endpoint: config.endpoint,
          secure: true,
          cname: false,
          timeout: 30000,
          accessKeyId: initial.accessKeyId,
          accessKeySecret: initial.accessKeySecret,
          stsToken: initial.securityToken,
          ...(refresh
            ? { refreshSTSToken: refresh, refreshSTSTokenInterval: 0 }
            : {}),
        };
        return dependencies.createClient
          ? dependencies.createClient(options)
          : new OSS(options);
      })();
    }
    try {
      return await clientPromise;
    } catch (error) {
      clientPromise = undefined;
      throw failure(error, "credentials");
    }
  }
  function checkedKey(key: string): string {
    if (
      !key.startsWith(config.rootPrefix) ||
      !isOssKeyPath(key) ||
      key === config.rootPrefix
    ) {
      throw new OssStorageError("OSS_INVALID_KEY", "key");
    }
    return key;
  }
  async function run<T>(
    operation: string,
    action: (sdk: OssDataClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await action(await client());
    } catch (error) {
      throw failure(error, operation);
    }
  }

  return {
    keyFor(relativeKey: string): string {
      return checkedKey(config.rootPrefix + relativeKey);
    },
    async putObject(
      key: string,
      input: Buffer | Readable,
      options: { contentType: string; maxBytes: number; signal?: AbortSignal },
    ) {
      checkedKey(key);
      checkAbort(options.signal, "put");
      if (
        !Number.isSafeInteger(options.maxBytes) ||
        options.maxBytes <= 0 ||
        !/^[\w.+-]+\/[\w.+-]+$/.test(options.contentType)
      ) {
        throw new OssStorageError("OSS_INVALID_UPLOAD", "put");
      }
      if (Buffer.isBuffer(input) && input.length > options.maxBytes)
        throw new OssStorageError("OSS_TOO_LARGE", "put");
      return run("put", async (sdk) => {
        checkAbort(options.signal, "put");
        const source = Buffer.isBuffer(input) ? Readable.from([input]) : input;
        const hash = createHash("sha256");
        let size = 0;
        const meter = new Transform({
          transform(chunk: Buffer, _encoding, callback) {
            size += chunk.length;
            if (size > options.maxBytes)
              return callback(new OssStorageError("OSS_TOO_LARGE", "put"));
            hash.update(chunk);
            callback(null, chunk);
          },
        });
        try {
          const upload = sdk.putStream(key, meter, {
            mime: options.contentType,
            timeout: 30000,
            headers: {
              "Content-Type": options.contentType,
              "x-oss-object-acl": "private",
              "x-oss-forbid-overwrite": "true",
            },
            // @types/ali-oss incorrectly requires meta/callback; runtime makes both optional.
          } as OSS.PutStreamOptions);
          const [result] = await Promise.all([
            upload,
            pipeline(source, meter, { signal: options.signal }),
          ]);
          checkAbort(options.signal, "put");
          return {
            provider: "aliyun_oss" as const,
            bucket: config.bucket,
            key,
            sha256: hash.digest("hex"),
            size,
            etag: metadata(result.res.headers, result.res.status).etag,
          };
        } catch (error) {
          source.destroy();
          meter.destroy();
          if (options.signal?.aborted)
            throw new OssStorageError("OSS_ABORTED", "put");
          throw error;
        }
      });
    },
    async headObject(key: string) {
      checkedKey(key);
      return run("head", async (sdk) => {
        const result = await sdk.head(key);
        return metadata(result.res.headers, result.res.status);
      });
    },
    async getObjectStream(
      key: string,
      options: { range?: string; signal?: AbortSignal } = {},
    ) {
      checkedKey(key);
      checkAbort(options.signal, "get");
      if (options.range !== undefined) validateRange(options.range);
      return run("get", async (sdk) => {
        checkAbort(options.signal, "get");
        const result = await sdk.getStream(key, {
          headers: options.range ? { Range: options.range } : {},
        });
        const upstream = result.stream as Readable;
        if (!upstream || typeof upstream.pipe !== "function")
          throw new OssStorageError("OSS_REQUEST_FAILED", "get");
        if (options.signal?.aborted) {
          upstream.destroy();
          throw new OssStorageError("OSS_ABORTED", "get");
        }
        // Expose only sanitized stream errors; closing the consumer cancels upstream.
        const stream = new PassThrough();
        const abort = () =>
          stream.destroy(new OssStorageError("OSS_ABORTED", "get"));
        const cleanup = () => {
          options.signal?.removeEventListener("abort", abort);
          upstream.destroy();
        };
        upstream.on("error", (error) => stream.destroy(failure(error, "get")));
        upstream.once("close", () => {
          if (!upstream.readableEnded && !stream.destroyed)
            stream.destroy(new OssStorageError("OSS_STREAM_CLOSED", "get"));
        });
        options.signal?.addEventListener("abort", abort, { once: true });
        stream.once("close", cleanup);
        stream.once("end", cleanup);
        upstream.pipe(stream);
        return { ...metadata(result.res.headers, result.res.status), stream };
      });
    },
    async deleteObject(key: string) {
      checkedKey(key);
      await run("delete", (sdk) => sdk.delete(key));
    },
    async abortMultipartUpload(key: string, uploadId: string) {
      checkedKey(key);
      if (!/^[a-zA-Z0-9+/=_-]{1,1024}$/.test(uploadId))
        throw new OssStorageError("OSS_INVALID_UPLOAD_ID", "abort-multipart");
      await run("abort-multipart", (sdk) =>
        sdk.abortMultipartUpload(key, uploadId),
      );
    },
  };
}

export type FdeOssStorage = ReturnType<typeof createFdeOssStorage>;
