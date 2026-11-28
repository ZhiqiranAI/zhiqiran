import { createReadStream, createWriteStream } from "node:fs";
import { readFile, mkdir, stat, unlink } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { DataError } from "./platform/database.server";
import {
  createEcsDevelopmentObjectAdapter,
  createEcsDevelopmentStsSource,
  createPrivateObjectAdapter,
  createSaeOidcSource,
} from "./platform/objects.server";
export interface DeliveryObjects {
  deleteObject?(key: string): Promise<unknown>;
  headObject(key: string): Promise<{ size: number; contentType?: string }>;
  getObjectStream(
    key: string,
    options?: { range?: string; signal?: AbortSignal },
  ): Promise<{ stream: Readable; size?: number; status?: number }>;
  putObject(
    key: string,
    input: Readable,
    options: { contentType: string; maxBytes: number; signal?: AbortSignal },
  ): Promise<{ sha256: string; size: number }>;
}
// Fixed read manifest / generated package prefix only. No browser paths or URLs.
export function fixtureDeliveryObjects(
  directory = process.env.LEARN_FIXTURE_DIRECTORY ??
    path.resolve(".artifacts/development-db"),
): DeliveryObjects {
  async function location(key: string, write = false) {
    const match =
      /^learn\/packages\/([a-zA-Z0-9._-]{1,128})\/([0-9]+)\.zip$/.exec(key);
    if (match)
      return path.join(
        directory,
        "packages",
        match[1] + "-" + match[2] + ".zip",
      );
    const attempt =
      /^learn\/attempt-uploads\/([a-f0-9-]{36})\/([a-f0-9-]{36})\.bin$/.exec(
        key,
      );
    if (attempt)
      return path.join(
        directory,
        "attempt-uploads",
        attempt[1],
        attempt[2] + ".bin",
      );
    const upload = /^learn\/study-uploads\/([a-f0-9-]{36})\/([a-f0-9-]{36})\.bin$/.exec(key);
    if (upload) return path.join(directory, "study-uploads", upload[1], upload[2] + ".bin");
    const personal = /^learn\/personal\/([a-f0-9]{64})\.bin$/.exec(key);
    if (personal) return path.join(directory, "personal", personal[1] + ".bin");
    const document =
      /^learn\/documents\/([a-f0-9-]{36})\/source\.(pdf|docx)$/.exec(key);
    if (document)
      return path.join(directory, "documents", document[1] + "." + document[2]);
    const edition =
      /^learn\/local-editions\/([a-f0-9]{64})\.(pdf|docx|txt|md)$/.exec(key);
    if (edition && !write)
      return path.join(
        directory,
        "local-edition-objects",
        edition[1] + "." + edition[2],
      );
    const study =
      /^learn\/study-fixtures\/(segment-[12]\.webm|caption-[12]\.vtt|poster\.png)$/.exec(
        key,
      );
    if (study && !write)
      return path.resolve("content/fixtures/study-media", study[1]);
    const onlineReader = /^learn\/prompt-basics(?:-public|-paid)?\/(segment-[12]\.webm|caption-[12]\.vtt|poster\.png)$/.exec(key);
    if (onlineReader && !write)
      return path.resolve("content/fixtures/prompt-basics/media", onlineReader[1]);
    if (!write) {
      const root = path.resolve("content/fixtures/file-review");
      const manifest = JSON.parse(
        await readFile(path.join(root, "objects.json"), "utf8"),
      );
      const item = manifest[key];
      if (item && /^source\.(pdf|docx)$/.test(item.file))
        return path.join(root, item.file);
    }
    throw new DataError("OBJECT_UNAVAILABLE");
  }
  return {
    async deleteObject(key) {
      if (
        !/^learn\/(?:(?:attempt|study)-uploads\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.bin|personal\/[a-f0-9]{64}\.bin|packages\/[a-zA-Z0-9._-]+\/[0-9]+\.zip|documents\/[a-f0-9-]{36}\/source\.(?:pdf|docx))$/.test(
          key,
        )
      )
        throw new DataError("OBJECT_UNAVAILABLE");
      await unlink(await location(key, true)).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
    },
    async headObject(key) {
      return { size: (await stat(await location(key))).size };
    },
    async getObjectStream(key, options = {}) {
      const file = await location(key),
        size = (await stat(file)).size;
      let bounds: {} = {};
      if (options.range) {
        const m = /^bytes=(\d+)-(\d+)$/.exec(options.range);
        if (!m) throw new DataError("OBJECT_UNAVAILABLE");
        bounds = { start: Number(m[1]), end: Number(m[2]) };
      }
      return {
        stream: createReadStream(file, { ...bounds, signal: options.signal }),
        size,
        status: options.range ? 206 : 200,
      };
    },
    async putObject(key, input, options) {
      const file = await location(key, true);
      await mkdir(path.dirname(file), { recursive: true });
      const hash = createHash("sha256");
      let size = 0;
      const meter = new Transform({
        transform(chunk: Buffer, _e, cb) {
          size += chunk.length;
          if (size > options.maxBytes)
            return cb(new DataError("PACKAGE_LIMIT"));
          hash.update(chunk);
          cb(null, chunk);
        },
      });
      let opened = false;
      const output = createWriteStream(file, { flags: "wx", mode: 0o600 });
      output.once("open", () => {
        opened = true;
      });
      try {
        await pipeline(input, meter, output, { signal: options.signal });
        return { sha256: hash.digest("hex"), size };
      } catch (e) {
        if (opened) await unlink(file).catch(() => {});
        throw e;
      }
    },
  };
}
// Lazy construction: F never initializes credentials or a cloud client.
export function deliveryObjects(
  mode: "fixture" | "real",
): () => Promise<DeliveryObjects> {
  let cached: Promise<DeliveryObjects> | undefined;
  return () =>
    (cached ??= (async () => {
      if (mode === "fixture") return fixtureDeliveryObjects();
      const env = process.env;
      if (
        !env.LEARN_OSS_BUCKET ||
        !env.LEARN_OSS_REGION ||
        !env.LEARN_OSS_ENDPOINT ||
        env.LEARN_OSS_ROOT_PREFIX !== "learn/"
      )
        throw new DataError("OBJECT_STORE_NOT_CONFIGURED");
      const config = {
        provider: "aliyun_oss" as const,
        bucket: env.LEARN_OSS_BUCKET,
        region: env.LEARN_OSS_REGION,
        endpoint: env.LEARN_OSS_ENDPOINT,
      };
      if (env.LEARN_OSS_CREDENTIAL_MODE === "ecs_development_sts_file") {
        const source = createEcsDevelopmentStsSource({
          origin: env.LEARN_ORIGIN ?? "",
          roleArn: env.LEARN_OSS_ROLE_ARN ?? "",
          credentialFile: env.LEARN_OSS_STS_CREDENTIAL_FILE ?? "",
        });
        return createEcsDevelopmentObjectAdapter(config, source);
      }
      if (env.LEARN_OSS_CREDENTIAL_MODE && env.LEARN_OSS_CREDENTIAL_MODE !== "sae_oidc")
        throw new DataError("CREDENTIAL_CONFIG_INVALID");
      const source = createSaeOidcSource({
        mode,
        roleArn: env.LEARN_OSS_ROLE_ARN ?? "",
        oidcProviderArn: env.LEARN_OSS_OIDC_PROVIDER_ARN ?? "",
        tokenFile: env.LEARN_OSS_OIDC_TOKEN_FILE ?? "",
        sessionName: "learn-delivery",
      });
      return createPrivateObjectAdapter(
        { ...config, rootPrefix: "learn/" },
        source,
      ) as Promise<DeliveryObjects>;
    })().catch((e) => {
      cached = undefined;
      throw e;
    }));
}
