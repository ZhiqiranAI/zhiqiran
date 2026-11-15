import { createHash, randomUUID, verify } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  link,
  lstat,
  mkdir,
  readFile,
  realpath,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

export const subject = "rv04-synthetic";
const sha = (value) => createHash("sha256").update(value).digest("hex");
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const digestPattern = /^[a-f0-9]{64}$/;
const validId = (value) => typeof value === "string" && idPattern.test(value);
const maxBytes = 5 * 1024 * 1024;
const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};
function require(check, reason) {
  if (!check) throw new Error("RV04_" + reason);
}
function validBytes(bytes, format) {
  if (format === "pdf")
    return (
      /^%PDF-\d\.\d\b/.test(bytes.toString("ascii", 0, 16)) &&
      /%%EOF\s*$/.test(bytes.subarray(-64).toString("ascii"))
    );
  if (format === "txt") {
    try {
      return !new TextDecoder("utf-8", { fatal: true })
        .decode(bytes)
        .includes("\0");
    } catch {
      return false;
    }
  }
  try {
    execFileSync(
      "python3",
      [
        "-I",
        "-c",
        `
import io, sys, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    names = z.namelist()
    assert len(set(names)) == len(names)
    assert {"[Content_Types].xml", "_rels/.rels", "word/document.xml"} <= set(names)
    assert not any(x.endswith("vbaProject.bin") for x in names)
    assert sum(x.file_size for x in z.infolist()) <= 20 * 1024 * 1024
    assert z.testzip() is None
    assert b"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml" in z.read("[Content_Types].xml")
`,
      ],
      { input: bytes, stdio: ["pipe", "ignore", "ignore"], timeout: 3000 },
    );
    return true;
  } catch {
    return false;
  }
}

export async function openLocalMaterials(driver, directory, issuerKey) {
  require(process.env.LEARN_ADAPTER_MODE === "fixture" &&
    process.env.LEARN_LOCAL_FIXTURE === "1" &&
    process.env.NODE_ENV !== "production" &&
    driver instanceof PGlite, "FIXTURE_REQUIRED");
  require(issuerKey?.type === "public" &&
    issuerKey.asymmetricKeyType === "ed25519", "ISSUER_KEY");
  const issuerDigest = sha(issuerKey.export({ type: "spki", format: "der" }));
  const root = await realpath(directory);
  const objectDir = path.join(root, "local-edition-objects");
  await mkdir(objectDir, { mode: 0o700, recursive: true });
  require((await realpath(objectDir)) === objectDir, "OBJECT_DIRECTORY");
  const schema = await readFile(
    new URL("./schema.sql", import.meta.url),
    "utf8",
  );
  await driver.transaction(async (sql) => {
    const [row] = (
      await sql.query("SELECT to_regclass('public.learn_rv04_permit') name")
    ).rows;
    if (!row.name) {
      await sql.exec(schema);
      await sql.query("INSERT INTO learn_rv04_trust_root VALUES(true,$1)", [
        issuerDigest,
      ]);
    }
    const [issuer] = (
      await sql.query(
        "SELECT issuer_sha256 FROM learn_rv04_trust_root WHERE singleton",
      )
    ).rows;
    require(issuer?.issuer_sha256 === issuerDigest, "ISSUER_KEY");
  });
  async function checkStored(file, sha256, size) {
    const st = await lstat(file);
    require(st.isFile() &&
      st.size === size &&
      sha(await readFile(file)) === sha256, "STORED_FILE_MISMATCH");
  }

  async function operator(sql, actor) {
    const [row] = (
      await sql.query(
        `SELECT d.payload FROM learn_subjects s LEFT JOIN learn_subject_drafts d ON d.subject_id=s.id
       JOIN learn_accounts a ON a.user_id=$2 AND a.active
       JOIN learn_rv04_operator o ON o.actor=a.user_id
       WHERE s.id=$1 AND NOT EXISTS (SELECT 1 FROM learn_controlled_courses WHERE subject_id=s.id)
       AND NOT EXISTS (SELECT 1 FROM learn_course_source_imports WHERE subject_id=s.id) FOR UPDATE OF s`,
        [subject, actor],
      )
    ).rows;
    require(row, "OPERATOR_REQUIRED");
    return row.payload;
  }

  async function importMaterials(actor, signedManifest, signature, files) {
    require(Buffer.isBuffer(signedManifest) &&
      signedManifest.length <= 131072 &&
      Buffer.isBuffer(signature) &&
      verify(null, signedManifest, issuerKey, signature), "INVALID_SIGNATURE");
    const permit = JSON.parse(signedManifest.toString("utf8"));
    require(permit?.subject === subject &&
      permit.scope === "LOCAL_SYNTHETIC_ONLY" &&
      validId(permit.id) &&
      validId(permit.issuer) &&
      Array.isArray(permit.deliveryMethods) &&
      permit.deliveryMethods.length === 2 &&
      permit.deliveryMethods.includes("original_file") &&
      permit.deliveryMethods.includes("zip") &&
      typeof permit.expiresAt === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(
        permit.expiresAt,
      ) &&
      Number.isFinite(Date.parse(permit.expiresAt)) &&
      Array.isArray(permit.materials) &&
      permit.materials.length >= 1 &&
      permit.materials.length <= 32 &&
      files.size === permit.materials.length, "INVALID_PERMIT");
    const digest = sha(signedManifest);
    const items = permit.materials.map((m) => {
      require(validId(m?.id) &&
        Object.hasOwn(types, m.format) &&
        m.mime === types[m.format] &&
        digestPattern.test(m.sha256 ?? "") &&
        Array.isArray(m.sources) &&
        m.sources.length > 0 &&
        Array.isArray(m.uses) &&
        m.uses.length > 0, "INVALID_MATERIAL");
      const bytes = files.get(m.id);
      require(Buffer.isBuffer(bytes) &&
        bytes.length === m.size &&
        bytes.length > 0 &&
        bytes.length <= maxBytes &&
        sha(bytes) === m.sha256 &&
        validBytes(bytes, m.format), "FILE_MISMATCH");
      return {
        ...m,
        bytes: Buffer.from(bytes),
        assetId: subject + "." + sha(permit.id + ":" + m.id),
        objectName: m.sha256 + "." + m.format,
      };
    });
    require(new Set(items.map((m) => m.id)).size ===
      items.length, "DUPLICATE_MATERIAL");

    return driver.transaction(async (sql) => {
      const course = await operator(sql, actor);
      require(course, "DRAFT_REQUIRED");
      const [current] = (
        await sql.query(
          "SELECT digest, revoked, expires_at > statement_timestamp() live FROM learn_rv04_permit WHERE id=$1",
          [permit.id],
        )
      ).rows;
      if (current) require(current.digest === digest, "PERMIT_CONFLICT");
      require(Date.parse(permit.expiresAt) > Date.now() &&
        (!current || (current.live && !current.revoked)), "PERMIT_INACTIVE");
      const blocks = new Map(
        course.lessons.flatMap((l) => l.blocks.map((b) => [b.id, b])),
      );
      const offerings = new Set(
        (
          await sql.query(
            "SELECT id FROM learn_offerings WHERE subject_id=$1 AND mode='offline_cohort'",
            [subject],
          )
        ).rows.map((r) => r.id),
      );
      for (const item of items) {
        require(new Set(item.sources.map((s) => s?.id)).size ===
          item.sources.length &&
          item.sources.every(
            (s) =>
              blocks.has(s?.id) && sha(blocks.get(s.id).markdown) === s.sha256,
          ), "SOURCE_MISMATCH");
        require(item.uses.every((u) => {
          const node = course.nodes.find(
            (n) => n.id === u?.nodeId && n.lessonId,
          );
          const lesson = course.lessons.find((l) => l.id === node?.lessonId);
          return (
            u?.purpose === "download" &&
            lesson &&
            ((u.audience === "teacher" &&
              u.offeringId === null &&
              u.releaseMode === "course_role" &&
              u.stageKey === null) ||
              (u.audience === "learner" &&
                node.audience === "learner" &&
                offerings.has(u.offeringId) &&
                item.sources.every(
                  (s) => blocks.get(s.id).audience === "learner",
                ) &&
                ((u.releaseMode === "inherit_lesson" && u.stageKey === null) ||
                  (u.releaseMode === "manual_stage" &&
                    typeof u.stageKey === "string" &&
                    lesson.blocks.some(
                      (b) =>
                        b.stageKey === u.stageKey && b.audience === "learner",
                    )))))
          );
        }), "USE_MISMATCH");
      }

      const created = [];
      try {
        if (!current)
          await sql.query(
            "INSERT INTO learn_rv04_permit(id,digest,issuer,expires_at) VALUES($1,$2,$3,$4)",
            [permit.id, digest, permit.issuer, permit.expiresAt],
          );
        for (const item of items) {
          const target = path.join(objectDir, item.objectName);
          const temp = path.join(objectDir, "." + randomUUID());
          await writeFile(temp, item.bytes, { flag: "wx", mode: 0o400 });
          try {
            try {
              await link(temp, target);
              created.push(target);
            } catch (error) {
              if (error.code !== "EEXIST") throw error;
            }
          } finally {
            await unlink(temp);
          }
          await checkStored(target, item.sha256, item.size);
          const key = "learn/local-editions/" + item.objectName;
          if (!current)
            await sql.query(
              "INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready') ON CONFLICT DO NOTHING",
              [key, subject, item.sha256, item.size],
            );
          const [owner] = (
            await sql.query(
              "SELECT owner_id,owner_scope,sha256,size,state FROM learn_storage_objects WHERE object_key=$1",
              [key],
            )
          ).rows;
          require(owner?.owner_id === subject &&
            owner.owner_scope === "course" &&
            owner.sha256 === item.sha256 &&
            Number(owner.size) === item.size &&
            owner.state === "ready", "OBJECT_OWNER");
          if (current) continue;
          await sql.query(
            "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES($1,$2,$3,$4,$5,$6)",
            [
              item.assetId,
              subject,
              key,
              item.sha256,
              item.mime,
              item.uses.some((u) => u.audience === "learner")
                ? "learner"
                : "teacher",
            ],
          );
          for (const src of item.sources)
            await sql.query(
              "INSERT INTO learn_artifact_dependencies VALUES($1,'content',$2,$3)",
              [item.assetId, src.id, src.sha256],
            );
          await sql.query("SELECT learn_register_artifact_generation($1,$2)", [
            item.assetId,
            item.sha256,
          ]);
          await sql.query(
            "INSERT INTO learn_rv04_material VALUES($1,$2,$3,$4::jsonb)",
            [item.assetId, permit.id, item.sha256, JSON.stringify(item.uses)],
          );
        }
        if (!current)
          await sql.query(
            "INSERT INTO learn_audit_events(actor_user_id,action,target_id) VALUES($1,'rv04.permit.import',$2)",
            [actor, permit.id],
          );
      } catch (error) {
        for (const file of created) await unlink(file);
        throw error;
      }
      return {
        permitId: permit.id,
        digest,
        replay: !!current,
        materials: items.map((item) => ({
          id: item.id,
          assetId: item.assetId,
          sha256: item.sha256,
        })),
      };
    });
  }

  async function offlineReview(reviewer, selection, bytes, note) {
    require(typeof note === "string" &&
      note.trim() &&
      note.length <= 300 &&
      Buffer.isBuffer(bytes) &&
      bytes.length <= maxBytes, "INVALID_REVIEW");
    const observedSha = sha(bytes);
    return driver.transaction(async (sql) => {
      const [row] = (
        await sql.query(
          `SELECT p.digest, m.sha256, a_file.object_key, o.size, t.data->>'fingerprint' fingerprint,
          t.data->>'fileSha256' file_sha
         FROM learn_publish_candidates c JOIN learn_publish_artifact_targets t ON t.candidate_id=c.id
         JOIN learn_rv04_material m ON m.asset_id=t.data->>'assetId'
         JOIN learn_rv04_permit p ON p.id=m.permit_id
         JOIN learn_assets a_file ON a_file.id=m.asset_id AND a_file.current_sha256=m.sha256
         JOIN learn_storage_objects o ON o.object_key=a_file.object_key AND o.owner_id=c.subject_id
           AND o.owner_scope='course' AND o.state='ready' AND o.sha256=m.sha256
         JOIN learn_accounts a ON a.user_id=$3 AND a.active
         JOIN learn_publish_grants g ON g.user_id=a.user_id AND g.subject_id=c.subject_id
           AND g.capability='artifact_review' AND NOT g.revoked AND g.expires_at>statement_timestamp()
         WHERE c.id=$1 AND t.id=$2 AND c.subject_id=$4 AND c.state='prepared'
           AND c.candidate_digest=$5 AND c.prepared_by<>$3 AND NOT p.revoked AND p.expires_at>statement_timestamp()
           AND NOT EXISTS (SELECT 1 FROM learn_course_editors e WHERE e.user_id=$3 AND e.subject_id=c.subject_id
             AND NOT e.revoked AND e.expires_at>statement_timestamp())
           AND NOT EXISTS (SELECT 1 FROM learn_publish_grants pg WHERE pg.user_id=$3 AND pg.subject_id=c.subject_id
             AND pg.capability='publish' AND NOT pg.revoked AND pg.expires_at>statement_timestamp())`,
          [
            selection.candidateId,
            selection.targetId,
            reviewer,
            subject,
            selection.candidateDigest,
          ],
        )
      ).rows;
      require(row, "REVIEWER_REQUIRED");
      require(row.sha256 === observedSha &&
        row.file_sha === observedSha &&
        row.fingerprint === selection.fingerprint, "REVIEW_FILE_MISMATCH");
      const object =
        /^learn\/local-editions\/([a-f0-9]{64}\.(?:pdf|docx|txt))$/.exec(
          row.object_key,
        );
      require(object &&
        Number(row.size) === bytes.length, "REVIEW_FILE_MISMATCH");
      await checkStored(
        path.join(objectDir, object[1]),
        observedSha,
        bytes.length,
      );
      const reviewDigest = sha(
        JSON.stringify([
          selection.candidateId,
          selection.candidateDigest,
          selection.targetId,
          row.fingerprint,
          observedSha,
          row.digest,
          reviewer,
          note,
        ]),
      );
      const evidence = "RV04_OFFLINE:" + reviewDigest;
      await sql.query(
        "INSERT INTO learn_rv04_offline_review VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
        [
          selection.candidateId,
          selection.targetId,
          reviewer,
          evidence,
          observedSha,
          note,
        ],
      );
      await sql.query(
        "INSERT INTO learn_audit_events(actor_user_id,action,target_id) VALUES($1,'rv04.offline.review',$2)",
        [reviewer, selection.targetId],
      );
      return {
        evidence,
        reviewDigest,
        permitDigest: row.digest,
        fileSha256: observedSha,
        reviewer,
        note,
      };
    });
  }

  async function revoke(actor, permitId) {
    return driver.transaction(async (sql) => {
      await operator(sql, actor);
      const result = await sql.query(
        "UPDATE learn_rv04_permit SET revoked=true WHERE id=$1 AND NOT revoked RETURNING digest",
        [permitId],
      );
      if (!result.rows.length) return false;
      await sql.query(
        `UPDATE learn_download_targets SET active=false WHERE active AND
          asset_id IN (SELECT asset_id FROM learn_rv04_material WHERE permit_id=$1)`,
        [permitId],
      );
      await sql.query(
        `UPDATE learn_access_bindings SET site_state='withdrawn' WHERE site_state<>'withdrawn' AND
          asset_id IN (SELECT asset_id FROM learn_rv04_material WHERE permit_id=$1)`,
        [permitId],
      );
      await sql.query(
        "INSERT INTO learn_audit_events(actor_user_id,action,target_id) VALUES($1,'rv04.permit.revoke',$2)",
        [actor, permitId],
      );
      return true;
    });
  }
  return { importMaterials, offlineReview, revoke };
}
