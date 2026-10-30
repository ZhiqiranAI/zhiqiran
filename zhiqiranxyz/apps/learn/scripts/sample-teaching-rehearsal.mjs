import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
const sha = (b) => createHash("sha256").update(b).digest("hex");
export async function rehearseTeaching({ x, pg, db, api, directory, out }) {
  if (
    process.env.LEARN_ADAPTER_MODE !== "fixture" ||
    process.env.LEARN_LOCAL_FIXTURE !== "1"
  )
    throw Error("TEACHING_REHEARSAL_FIXTURE_ONLY");
  await mkdir(out + "/saved", { recursive: true });
  const downloads = api.createDownloads(
      async () => db,
      async () => api.fixtureDeliveryObjects(directory),
    ),
    worker = api.createPackageWorker(
      async () => db,
      async () => api.fixtureDeliveryObjects(directory),
    ),
    events = [],
    packages = [],
    files = [];
  const learner = x.actors.learners[0],
    who = x.who,
    teacher = x.actors.teacher,
    S = x.edition.course.subject.id;
  const command = async (input) => {
    const r = await x.command(input);
    events.push({
      action: input.action,
      sessionId: input.sessionId ?? r.sessionId,
      stageKey: input.stageKey ?? null,
      checkpointKey: input.checkpointKey ?? null,
      revision: r.revision,
    });
    return r;
  };
  const open = (key) =>
      command({ action: "open_initial", sessionId: x.sessions[key] }),
    release = (key, stageKey) =>
      command({
        action: "release_stage",
        sessionId: x.sessions[key],
        stageKey,
      });
  async function attest(key, checkpointKey) {
    for (const [i, user] of x.actors.learners.entries()) {
      const name = key === "d02" ? "G-V0.md" : "X01-inquiry.md",
        bytes = Buffer.from(
          key === "d02"
            ? "LOCAL_SYNTHETIC_V0: 已保存更新前工作稿，未调用真实模型，非真实学员成果。"
            : "LOCAL_SYNTHETIC_INQUIRY: 地点依据缺失；暂停通知；询问协调员；取得同范围明确回复并核对后恢复；非真实学员成果。",
        );
      await writeFile(out + "/saved/" + user + "-" + name, bytes);
      await command({
        action: "record_checkpoint",
        sessionId: x.sessions[key],
        enrollmentId: "fde-class-a-e" + (i + 1),
        checkpointKey,
        fileName: name,
        fileSha256: sha(bytes),
        attested: true,
      });
    }
  }
  async function render(key) {
    const presenter = await api.presentation(db, who(teacher), "presenter", {
        classId: "fde-class-a",
        sessionId: x.sessions[key],
      }),
      projection = await api.presentation(db, who(teacher), "projection", {
        classId: "fde-class-a",
        sessionId: x.sessions[key],
      });
    assert.equal(projection.notes, undefined);
    assert.equal(projection.surface, "projection");
    events.push({
      action: "read_projection",
      key,
      slides: projection.slides.map((s) => s.blockId),
      teacherNotes: presenter.notes?.length ?? 0,
    });
    return projection;
  }
  async function pack(role, key, phase = "complete") {
    const actor = role === "learner" ? learner : teacher,
      context = role === "learner" ? x.context(key) : {};
    let items = await downloads.index(who(actor), role, S, context);
    if (role === "teacher") {
      const approved = new Set(
        x.edition.artifactPlan
          .filter(
            (a) =>
              a.audience === "teacher" && a.nodeId === S + "." + key + ".node",
          )
          .map((a) => a.assetId),
      );
      items = items.filter((i) => approved.has(i.assetId));
    }
    assert.ok(items.length > 0);
    for (const item of items) {
      const expected = x.edition.resources.find(
        (r) => r.assetId === item.assetId,
      );
      assert.ok(expected);
      if (role === "learner")
        assert.notEqual(expected.classification, "teacher");
      const resource = await downloads.resource(
          who(actor),
          role,
          item.assetId,
          item.bindingId,
          context,
        ),
        r = await downloads.respond(
          new Request("http://127.0.0.1:3020/rehearsal"),
          resource,
        ),
        bytes = Buffer.from(await r.arrayBuffer());
      assert.equal(sha(bytes), expected.sha256);
      files.push({
        role,
        key,
        phase,
        ...item,
        sha256: sha(bytes),
        size: bytes.length,
      });
    }
    for (let offset = 0; offset < items.length; offset += 16) {
      const inputs = items
        .slice(offset, offset + 16)
        .map(({ assetId, bindingId }) => ({ assetId, bindingId }));
      const job = await downloads.enqueue(who(actor), role, {
        requestId: randomUUID(),
        inputs,
        context,
        delegateSeconds: 600,
      });
      await worker.tick("local-teaching-rehearsal");
      assert.equal(
        (await downloads.status(who(actor), role, job.id)).state,
        "succeeded",
      );
      const resource = await downloads.packageResource(
          who(actor),
          role,
          job.id,
        ),
        r = await downloads.respond(
          new Request("http://127.0.0.1:3020/rehearsal"),
          resource,
        ),
        bytes = Buffer.from(await r.arrayBuffer()),
        name =
          role +
          "-" +
          key +
          "-" +
          phase +
          "-" +
          (Math.floor(offset / 16) + 1) +
          ".zip";
      await writeFile(out + "/" + name, bytes);
      const manifest = JSON.parse(
        execFileSync(
          "/usr/bin/unzip",
          ["-p", out + "/" + name, "manifest.json"],
          { encoding: "utf8" },
        ),
      );
      assert.equal(manifest.files.length, inputs.length);
      for (const f of manifest.files) {
        assert.equal(f.distribution.audience, role);
        assert.equal(f.distribution.scope, "LOCAL_CONTROLLED_ONLY");
        assert.equal(f.distribution.rights, "UNKNOWN_RELEASE_RIGHTS");
        assert.equal(
          sha(execFileSync("/usr/bin/unzip", ["-p", out + "/" + name, f.name])),
          x.edition.resources.find((r) => r.assetId === f.assetId).sha256,
        );
      }
      packages.push({
        role,
        key,
        phase,
        file: name,
        jobId: job.id,
        sha256: sha(bytes),
        size: bytes.length,
        inputs,
        manifest,
      });
    }
  }
  // The teacher deliberately advances six closed sessions. These actions do not
  // assert 420 real teaching minutes or student/model execution.
  await assert.rejects(() => x.materials("d02"));
  await open("d02");
  const before = await render("d02");
  assert.equal(before.slides.length, 26);
  assert.ok(!before.slides.some((s) => s.blockId.endsWith("p28")));
  await assert.rejects(() => release("d02", "d02-m04"));
  await attest("d02", "v0-saved");
  assert.ok(
    !(await x.materials("d02")).materials.some((m) =>
      m.targetId.endsWith(".M04"),
    ),
  );
  await release("d02", "d02-m04");
  await release("d02", "d02-c");
  await release("d02", "d02-review");
  assert.equal((await render("d02")).slides.length, 33);
  await pack("learner", "d02");
  await pack("teacher", "d02");
  await command({ action: "close", sessionId: x.sessions.d02 });
  await open("d06");
  assert.equal((await render("d06")).slides.length, 24);
  await release("d06", "d06-review");
  await pack("learner", "d06");
  await pack("teacher", "d06");
  await command({ action: "close", sessionId: x.sessions.d06 });
  await open("d06-x01");
  const x01 = await render("d06-x01");
  assert.equal(x01.slides.length, 1);
  assert.doesNotMatch(JSON.stringify(x01), /培训室C|场地C|会议室C/);
  await attest("d06-x01", "x01-inquiry-saved");
  await release("d06-x01", "d06-r01");
  assert.equal((await render("d06-x01")).slides.length, 2);
  await pack("learner", "d06-x01");
  await command({ action: "close", sessionId: x.sessions["d06-x01"] });
  for (const key of ["d06-x02", "d06-x03"]) {
    await open(key);
    const view = await render(key);
    assert.equal(view.slides.length, 1);
    assert.doesNotMatch(JSON.stringify(view), /培训室C|场地C|会议室C|R01/);
    await pack("learner", key);
    await command({ action: "close", sessionId: x.sessions[key] });
  }
  await open("d16");
  assert.equal((await render("d16")).slides.length, 26);
  await release("d16", "d16-review");
  assert.equal((await render("d16")).slides.length, 30);
  await pack("learner", "d16");
  await pack("teacher", "d16");
  // Revocation and restore do not rehabilitate a delivered archive or stage.
  const old = packages.find((p) => p.role === "learner" && p.key === "d16");
  await pg.query(
    "UPDATE learn_memberships SET active=false WHERE class_id='fde-class-a' AND user_id=$1",
    [learner],
  );
  await assert.rejects(() =>
    downloads.packageResource(who(learner), "learner", old.jobId),
  );
  await pg.query(
    "UPDATE learn_memberships SET active=true WHERE class_id='fde-class-a' AND user_id=$1",
    [learner],
  );
  await assert.rejects(() =>
    downloads.packageResource(who(learner), "learner", old.jobId),
  );
  const receipt = {
    result: "PASS_LOCAL_TEACHING_REHEARSAL",
    scope: "LOCAL_CONTROLLED_ONLY",
    publicationRecipeDigest: x.edition.editionDigest,
    sourcePages: 95,
    extraR01Pages: 1,
    plannedMinutes: { D02: 420, D06: 420, D16: 420 },
    actualTeachingMinutes: null,
    actualIndependentReplay: false,
    actualTeacherTrial: false,
    realToolCalls: 0,
    externalServiceCalls: 0,
    events,
    files,
    packages,
    rights: "UNKNOWN_RELEASE_RIGHTS",
    gates: "NOT_RUN",
  };
  await writeFile(
    out + "/receipt.json",
    JSON.stringify(receipt, null, 2) + "\n",
  );
  return receipt;
}
