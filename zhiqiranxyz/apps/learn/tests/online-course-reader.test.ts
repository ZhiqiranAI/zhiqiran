import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, it } from "vitest";
import {
  createFixtureAuthority,
  readConfig,
  safeReturnTo,
} from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import {
  seedOnlineReader,
  paidBody,
  teacherBody,
} from "../scripts/online-course-fixture";
import { fixture, reset } from "./platform-fixture";

const origin = "http://127.0.0.1:3020";
const outline = "/courses/prompt-basics";
const text = outline + "/lessons/prompt-basics.what-is-a-prompt";
const paid = outline + "/lessons/prompt-basics.model-demo";
const mixed = outline + "/lessons/prompt-basics.rewrite-a-prompt";
const mixedBody = "用同一段会议记录运行原版与改写版";
const textBody = "只根据下面的会议记录列出待办";
let store: Awaited<ReturnType<typeof fixture>>;
let runtime: ReturnType<typeof createRuntime>;
let buyer: string, other: string;

beforeAll(async () => {
  store = await fixture();
  await reset(store.pg);
  for (const name of [
    "048-retire-offline-teaching.sql",
    "049-online-retirement-fence.sql",
    "050-online-course-reader.sql",
  ])
    await store.pg.exec(
      await readFile(
        new URL("../db/initialization/" + name, import.meta.url),
        "utf8",
      ),
    );
  await store.pg.exec(
    "CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime",
  );
  await store.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  await seedOnlineReader(store.pg);
  const db = createDatabase({
    transaction: (work) =>
      store.pg.transaction(async (tx) => {
        await tx.exec("SET LOCAL ROLE learn_web_runtime");
        return work(tx as SqlConnection);
      }),
  });
  const authority = createFixtureAuthority();
  runtime = createRuntime(readConfig({}), authority, fetch, async () => db);
  buyer = "zr_xyz_session=" + authority.login("fixture-learner");
  other = "zr_xyz_session=" + authority.login("fixture-other");
}, 30000);

afterAll(async () => {
  await store?.pg.close();
});

function request(path: string, cookie = "", init: RequestInit = {}) {
  return runtime.api(
    new Request(origin + path, {
      ...init,
      headers: new Headers({
        ...(cookie ? { Cookie: cookie } : {}),
        ...init.headers,
      }),
    }),
  );
}

async function load(path: string, cookie?: string) {
  const response = await request("/api" + path, cookie);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("Vary")).toBe("Cookie");
  return { status: response.status, data: (await response.json()).data };
}

it("L20803-LESSON-DIRECTORY returns only directory metadata and reads one free lesson on the same mixed course", async () => {
  const directory = await load(outline);
  expect(
    directory.data.directory.map((entry: { id: string; free: boolean }) => [
      entry.id,
      entry.free,
    ]),
  ).toEqual([
    ["prompt-basics.what-is-a-prompt", true],
    ["prompt-basics.model-demo", false],
    ["prompt-basics.rewrite-a-prompt", true],
  ]);
  const catalog = JSON.stringify(directory);
  for (const secret of [
    textBody,
    mixedBody,
    "blocks",
    "study",
    "/media/",
    paidBody,
    teacherBody,
  ]) {
    expect(catalog).not.toContain(secret);
  }
  const first = await load(text);
  expect(JSON.stringify(first)).toContain(textBody);
  expect(JSON.stringify(first)).not.toContain(mixedBody);
  expect(first.data.lesson.format).toBe("text");
  const third = await load(mixed);
  expect(JSON.stringify(third)).toContain(mixedBody);
  expect(JSON.stringify(third)).not.toContain(textBody);
  expect(third.data.lesson.format).toBe("mixed");
  expect(third.data.tasks).toBeUndefined();
  expect(third.data.downloads).toBeUndefined();
  const video = third.data.lesson.study.video;
  for (const url of [
    video.poster,
    video.segments[0].url,
    video.segments[0].captionUrl,
  ]) {
    const head = await request(url, "", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
    expect(head.headers.get("Cache-Control")).toBe("private, no-store");
    const response = await request(url, "", {
      headers: { Range: "bytes=0-15" },
    });
    expect(response.status).toBe(206);
    expect((await response.arrayBuffer()).byteLength).toBe(16);
  }
  const captions = await request(video.segments[0].captionUrl);
  expect(await captions.text()).toContain("受控片段2");
  const enrollments = await store.pg.query(
    "SELECT id FROM learn_enrollments WHERE subject_id='prompt-basics'",
  );
  expect(enrollments.rows).toEqual([{ id: "prompt-basics.learner" }]);
});

it("L20803-LESSON-ACCESS distinguishes visitor and signed-in locks, gates entitled users, and reuses current task and download checks", async () => {
  for (const cookie of ["", other]) {
    const lock = await load(
      paid + "?context=forged&enrollmentId=prompt-basics.learner",
      cookie,
    );
    expect(lock.data).toMatchObject({
      state: "purchase_required",
      authenticated: !!cookie,
      entitled: false,
    });
    for (const secret of [
      paidBody,
      teacherBody,
      mixedBody,
      "/media/",
      '"lesson":',
      '"tasks":',
      "objectKey",
      "segment-1",
      "caption-1",
    ]) {
      expect(JSON.stringify(lock)).not.toContain(secret);
    }
  }
  expect((await load(paid, buyer)).data.state).toBe("prerequisite_required");
  const unrelated = "zr_xyz_session=" + runtime.authority.login("u1");
  expect((await load(paid, unrelated)).data.state).toBe("purchase_required");
  const currentlyReady = (await load(mixed, buyer)).data;
  const personal = currentlyReady.tasks[0];
  expect(personal.id).toBe("study.submit");
  const taskPath = new URL(personal.url, origin).searchParams.get("task")!;
  expect((await request(taskPath, buyer)).status).toBe(200);
  expect((await request(taskPath, other)).status).toBe(403);

  await store.pg
    .exec(`INSERT INTO learn_prerequisite_receipts(id,enrollment_id,task_id,graph_fingerprint,kind,result,evidence_id,evidence_digest,issuer_id)
    SELECT 'reader-submit','prompt-basics.learner','study.submit',fingerprint,'submission','submitted','local-evidence',repeat('c',64),'fixture-learner'
    FROM learn_prerequisite_graphs WHERE offering_id='prompt-basics.online'`);
  try {
    const unlocked = (await load(paid, buyer)).data;
    expect(unlocked.state).toBe("ready");
    expect(
      unlocked.lesson.blocks.map(
        (block: { markdown: string }) => block.markdown,
      ),
    ).toEqual([paidBody]);
    const {
      poster,
      segments: [{ url, captionUrl }],
    } = unlocked.lesson.study.video;
    expect(await (await request(captionUrl, buyer)).text()).toContain(
      "受控片段1",
    );
    for (const part of [poster, url, captionUrl]) {
      for (const init of [
        {},
        { method: "HEAD" },
        { headers: { Range: "bytes=0-2" } },
      ]) {
        expect((await request(part, "", init)).status).toBe(403);
        expect((await request(part, other, init)).status).toBe(403);
      }
    }
    const ctx = new URLSearchParams({
      bindingId: "prompt-basics.model-demo.video.play",
      context: JSON.stringify({
        kind: "self_paced",
        enrollmentId: "prompt-basics.learner",
      }),
    });
    expect(
      (
        await request(
          "/api/learner/assets/prompt-basics.segment-1/download?" + ctx,
          buyer,
        )
      ).status,
    ).toBe(403);
    await store.pg.exec(
      "UPDATE learn_enrollments SET valid_until='2001-01-01',valid_from='2000-01-01' WHERE id='prompt-basics.learner'",
    );
    expect((await load(paid, buyer)).data.state).toBe("purchase_required");
    expect((await request(url, buyer)).status).toBe(403);
  } finally {
    await store.pg.exec(
      "UPDATE learn_enrollments SET valid_until='2099-01-01' WHERE id='prompt-basics.learner'",
    );
    await store.pg.exec(
      "DELETE FROM learn_prerequisite_receipts WHERE id='reader-submit'",
    );
  }
});

it("L20803-LESSON-LIFECYCLE handles fully public and fully paid courses, draft and withdrawn lessons, and unrelated offering access", async () => {
  const allPublic = await load("/courses/prompt-basics-public");
  expect(allPublic.data.directory).toHaveLength(3);
  expect(
    allPublic.data.directory.every((item: { free: boolean }) => item.free),
  ).toBe(true);
  const publicVideo = (
    await load(
      "/courses/prompt-basics-public/lessons/prompt-basics-public.model-demo",
    )
  ).data;
  expect(publicVideo.state).toBe("ready");
  expect(
    await (
      await request(publicVideo.lesson.study.video.segments[0].captionUrl)
    ).text(),
  ).toContain("受控片段1");
  const allPaid = await load("/courses/prompt-basics-paid");
  expect(allPaid.data.directory).toHaveLength(3);
  expect(
    allPaid.data.directory.every((item: { free: boolean }) => !item.free),
  ).toBe(true);
  const paidText =
    "/courses/prompt-basics-paid/lessons/prompt-basics-paid.what-is-a-prompt";
  expect((await load(paidText)).data.state).toBe("purchase_required");
  expect((await load(paidText, other)).data.state).toBe("purchase_required");
  expect((await load(paidText, buyer)).data.state).toBe("ready");
  const draft = await load(
    "/courses/prompt-basics-draft/lessons/prompt-basics-draft.what-is-a-prompt",
  );
  expect(draft).toEqual({ status: 404, data: { state: "draft" } });
  const withdrawn = await load(
    "/courses/prompt-basics-paid/lessons/prompt-basics-paid.retired",
  );
  expect(withdrawn).toEqual({ status: 410, data: { state: "withdrawn" } });
  expect(await load(outline + "/lessons/invalid")).toEqual({
    status: 404,
    data: { state: "not_found" },
  });
  await store.pg.exec(
    "UPDATE learn_publish_formal_admissions SET revoked=true WHERE candidate_id='prompt-basics-public.release'",
  );
  try {
    expect((await load("/courses/prompt-basics-public")).status).toBe(410);
    expect(
      (await request(publicVideo.lesson.study.video.segments[0].url)).status,
    ).toBe(403);
    const context = new URLSearchParams({
      context: JSON.stringify({
        kind: "self_paced",
        enrollmentId: "prompt-basics-public.learner",
      }),
    });
    expect(
      (
        await request(
          "/api/learner/courses/prompt-basics-public?" + context,
          buyer,
        )
      ).status,
    ).toBe(403);
  } finally {
    await store.pg.exec(
      "UPDATE learn_publish_formal_admissions SET revoked=false WHERE candidate_id='prompt-basics-public.release'",
    );
  }
});

it("L20803-LESSON-RETURN only allows a same-origin course address for the login round trip", async () => {
  const config = readConfig({});
  expect(safeReturnTo(paid, config)).toBe(origin + paid);
  const login = await request(
    "/auth/login?returnTo=" + encodeURIComponent(paid),
  );
  expect(login.status).toBe(303);
  expect(
    new URL(login.headers.get("Location")!, origin).searchParams.get(
      "returnTo",
    ),
  ).toBe(origin + paid);
  for (const value of [
    "//other.invalid" + paid,
    paid + "/media/poster",
    paid + "%2Fother",
    "/api" + paid,
  ])
    expect(() => safeReturnTo(value, config)).toThrow("INVALID_RETURN_TO");
});
