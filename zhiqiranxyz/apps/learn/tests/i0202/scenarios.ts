import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect } from "vitest";
import type { ReviewPages } from "@zhiqiranxyz/core/courses/file-review";
import type { Course } from "@zhiqiranxyz/core/courses";
import type { PublishCandidate } from "@zhiqiranxyz/core/courses/publishing";
import { createFixtureAuthority, readConfig } from "../../src/server/auth.server";
import { createRuntime } from "../../src/server/runtime.server";
import { classroomCommand, classroomContext, sessionMaterials } from "../../src/server/classroom.server";
import { SessionMaterialList } from "../../src/classroom";
import { createFileReviewService } from "../../src/server/file-review.server";
import { createPreviewWorker } from "../../src/server/preview-worker.server";
import { createDownloads } from "../../src/server/downloads.server";
import { createPackageWorker } from "../../src/server/package-worker.server";
import { createObjectCollector } from "../../src/server/object-collector.server";
import { createCourseDocuments } from "../../src/server/course-documents.server";
import { importCourse } from "../../src/server/courses.server";
import { seedPublishing, prepare, approve, publish, confirmInitial, context } from "../publishing-fixture";
import { person, cohort } from "../platform-fixture";
import { collectBytes, fileBytes, fixtureInputs, objectKey, seed, sha256, type Input, type Ports } from "./ports";
import { inspectReviewPage, type ReviewHttpDiagnostic } from "./page-response";
import { selectSuite, requiredReceipts } from "../../scripts/stage-policy.mjs";

const origin = "http://127.0.0.1:3020";
const pngSignature = "89504e470d0a1a0a";
function runtime(p: Ports) {
  const auth = createFixtureAuthority();
  const app = createRuntime({ ...readConfig({}), mode: "real" }, auth,
    (input, init) => auth.transport(input.toString(), init ?? {}),
    async () => p.db("web"), undefined, async () => p.objects("web"), p.reportReviewDatabaseFailure);
  const cookies = new Map<string, string>();
  return async (url: string, actor: string | null, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (actor) {
      if (!cookies.has(actor)) cookies.set(actor, "zr_xyz_session=" + auth.login(actor));
      headers.set("cookie", cookies.get(actor)!);
    }
    return app.api(new Request(origin + url, { ...init, headers }));
  };
}
const materialPath = (n: number) => `/api/learner/classes/class${n}/sessions/session${n}?enrollmentId=ec${n}`;
const inputContext = (n = 1) => ({ classId: `class${n}`, sessionId: `session${n}`, enrollmentId: `ec${n}` });
async function classroom(p: Ports, action: string, extra: Record<string, unknown> = {}) {
  const current = await classroomContext(p.db("web"), person("teacher"), "class1");
  return classroomCommand(p.db("web"), person("teacher"), "class1", {
    action, sessionId: "session1", requestId: randomUUID(), expectedRevision: current.revision,
    expectedPolicy: current.policyFingerprint, ...extra,
  });
}
async function insertAsset(p: Ports, input: Input, id: string, subject = "s1") {
  await p.admin.query("INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready')", [input.key, subject, input.sha256, input.bytes]);
  await p.admin.query("INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES($1,$2,$3,$4,$5,'learner')", [id, subject, input.key, input.sha256, input.mime]);
}
async function bind(p: Ports, id: string, asset: string, subject = "s1", offering = "offline", lesson = "lesson", node = "node") {
  await p.admin.query(`INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,site_state)
    VALUES($1,$2,$3,$4,$5,'learner_delivery',$6,'offline_cohort','learner','download','inherit_lesson','i0202-cond','i0202-release','published')`, [id, subject, asset, node, lesson, offering]);
}
async function downloadApproval(p: Ports, id: string, asset: string, hash: string) {
  await p.admin.query("INSERT INTO learn_download_targets VALUES($1,$2,$3,$4,'i0202-cond','i0202-approval',true)", [id+"-target",id,asset,hash]);
  await p.admin.query("INSERT INTO learn_download_approvals VALUES($1,'i0202-approval',true)", [id+"-target"]);
}
function downloadService(p: Ports) { return createDownloads(async () => p.db("web"), async () => p.objects("web")); }
function worker(p: Ports) { return createPackageWorker(async () => p.db("worker"), async () => p.objects("worker")); }
type CohortContext = {kind: "cohort"; enrollmentId: string; classId: string; teachingSessionId: string};
const zipRequest = (assetId: string, bindingId: string, ctx: CohortContext = cohort) => ({ requestId: randomUUID(), inputs: [{assetId,bindingId}], context: ctx, delegateSeconds: 600 });
async function makeZip(p: Ports, asset: string, binding: string, output: string, ctx: CohortContext = cohort) {
  const service = downloadService(p);
  const job = await service.enqueue(person(), "learner", zipRequest(asset, binding, ctx));
  p.claimOutput("worker", output);
  expect(await worker(p).tick("i0202-package")).toEqual({ state: "succeeded" });
  expect((await service.status(person(), "learner", job.id)).canDownload).toBe(true);
  const file = await service.resource(person(), "learner", asset, binding, ctx);
  const packageResult = await service.packageResource(person(), "learner", job.id);
  const bytes = await collectBytes(await p.objects("web").getObjectStream(packageResult.objectKey));
  expect(bytes.equals(await p.physical("web", output))).toBe(true);
  const zipCheck = `import hashlib, io, json, sys, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
 assert z.testzip() is None
 (entry,) = json.loads(z.read('manifest.json'))['files']
 assert sorted(z.namelist()) == sorted(['manifest.json', entry['name']])
 data = z.read(entry['name'])
 assert len(data) == entry['size'] and hashlib.sha256(data).hexdigest() == entry['sha256'] == sys.argv[1]
 assert b'teacher secret' not in data and b'I0202_D06_R01' not in data
`;
  execFileSync("python3", ["-c",zipCheck,file.sha256], {input:bytes,timeout:10_000});
  return job;
}

export async function rv01(p: Ports) {
  await seed(p);
  const call = runtime(p);
  for (const url of ["/api/teacher/classes/class1/classroom", "/api/manage/courses/s1/file-reviews", "/api/presenter/classes/class1/sessions/session1"]) {
    expect((await call(url, null)).status).toBe(401);
    expect((await call(url, "u2", {headers: {referer: origin + "/teacher", "x-surface": "teacher"}})).status).toBe(403);
  }
  const teacher = await call("/api/teacher/classes/class1/classroom", "teacher");
  expect(teacher.status).toBe(200);
  const t = (await teacher.json()).data;
  const denied = await call("/api/teacher/classes/class1/classroom", "teacher", {
    method: "POST", headers: { origin: "https://invalid.test", "x-csrf-token": t.csrfToken, "content-type": "application/json" },
    body: JSON.stringify({action:"close",sessionId:"session1",requestId:randomUUID(),expectedRevision:t.revision,expectedPolicy:t.policyFingerprint}),
  });
  expect(denied.status).toBe(403);
  expect((await classroomContext(p.db("web"),person("teacher"),"class1")).revision).toBe(t.revision);
  const dual = await call(materialPath(1), "u1", {headers:{"if-none-match":"*",referer:origin+"/teacher"}});
  expect(dual.status).toBe(200);
  expect(dual.headers.get("cache-control")).toContain("no-store");
  expect(await dual.text()).not.toContain("teacher secret");
  expect((await call(materialPath(2), "u1")).status).toBe(403);
}
export async function rv02(p: Ports) {
  const call = runtime(p);
  const visible = async (n: number, actor: string) => {
    const r = await call(materialPath(n), actor, {headers:{"if-none-match":"*"}});
    expect(r.status).toBe(200);
    const {data} = await r.json();
    return [JSON.stringify(data),renderToString(createElement(SessionMaterialList,{data}))];
  };
  await p.admin.exec("UPDATE learn_content_items SET body='I0202_D06_R01' WHERE id='stage'");
  for(const key of ["x02","x03"]) {
    await p.admin.query("INSERT INTO learn_content_items(id,subject_id,classification,body,body_digest,site_state) VALUES($1,'s1','learner',$2,$3,'published')",[key,`I0202_D06_${key}`,sha256(key)]);
    await p.admin.query(`INSERT INTO learn_access_bindings(id,subject_id,site_state,content_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,stage_key)
      SELECT $1,subject_id,site_state,$2,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,$2 FROM learn_access_bindings WHERE id='stage-read'`,[key+"-read",key]);
  }
  for (const x of await visible(1,"u1")) expect(x).not.toMatch(/I0202_D06_|teacher secret/);
  await classroom(p,"release_stage",{stageKey:"x01"});
  for (const x of await visible(1,"u1")) expect(x).toContain("I0202_D06_R01");
  for (const x of await visible(2,"u2")) expect(x).not.toMatch(/I0202_D06_R01|teacher secret/);
  for(const stageKey of ["x02","x03"])await classroom(p,"release_stage",{stageKey});
  const list=(await sessionMaterials(p.db("web"),person(),inputContext())).materials;
  expect(list.filter(x=>x.body?.includes("I0202_D06_R01")).map(x=>x.stageKey)).toEqual(["x01"]);
  for(const stageKey of ["x02","x03"])expect(list.find(x=>x.stageKey===stageKey)?.body).toBe(`I0202_D06_${stageKey}`);
  expect((await sessionMaterials(p.db("web"),person("u2"),inputContext(2))).materials.map(x=>x.bindingId)).not.toContain("stage-read");
}
async function preparePreview(p: Ports, bindingId: string, actor: string, subject: string) {
  const service = createFileReviewService(
    async () => p.db("web"), "real", undefined, p.reportReviewDatabaseFailure,
  );
  const current = (await service.index(person(actor),subject)).bindings.find(b=>b.id===bindingId)!;
  expect(current).toBeDefined();
  const prepared = await service.action(person(actor),subject,{action:"prepare",requestId:randomUUID(),bindingId,
    expectedFingerprint:current.fingerprint,deliveryMethod:"original_file"}) as ReviewPages;
  expect(prepared.state).toBe("prepared");
  return {service,prepared};
}
async function renderAndApprove(p: Ports, bindingId: string, actor: string, subject: string, conversion: () => ReturnType<typeof createPreviewWorker>) {
  const {service,prepared} = await preparePreview(p,bindingId,actor,subject);
  expect(await conversion().tick("i0202-preview")).toEqual({state:"rendered"});
  const review = (await service.index(person(actor),subject)).reviews.find(r=>r.id===prepared.reviewId)!;
  expect(review.pageCount).toBeGreaterThan(0);
  for(let n=1;n<=review.pageCount;n++) {
    const page=await service.page(person(actor),subject,review.id,n);
    expect(Buffer.from(page).subarray(0,8).toString("hex")).toBe(pngSignature);
  }
  await service.action(person(actor),subject,{action:"approve",requestId:randomUUID(),reviewId:review.id,
    fingerprint:prepared.fingerprint,previewDigest:review.previewDigest,approvalNonce:prepared.approvalNonce,
    attested:true,note:"I0202 synthetic PNG inspection"});
  return {service,review};
}
export async function rv07(p: Ports) {
  const fixtures = await fixtureInputs(p.batch);
  const conversion = () => createPreviewWorker(async()=>p.db("conversion"),async()=>p.objects("conversion"),undefined,p.reportPreviewFailure);
  for(const [n,input] of fixtures.entries()) {
    await insertAsset(p,input,`preview-${n}`);
    await bind(p,`preview-bind-${n}`,`preview-${n}`);
  }
  const {service,review} = await renderAndApprove(p,"preview-bind-0","manager","s1",conversion);
  await expect(service.page(person(),"s1",review.id,1)).rejects.toThrow();
  const call = runtime(p);
  async function checkPage(
    document: ReviewHttpDiagnostic["document"],
    id: string,
    page: number,
    viewer: ReviewHttpDiagnostic["viewer"],
    actor: string | null,
    expected: { status: number; contentType: "image/png" | "application/json"; code: string | null; png: boolean },
  ) {
    const response = await call(`/api/manage/courses/s1/file-reviews/${id}/pages/${page}`, actor);
    const outcome = await inspectReviewPage(response);
    p.reportReviewHttp?.({ document, page, viewer, ...outcome });
    expect(outcome).toEqual(expected);
  }
  const ok = { status: 200, contentType: "image/png", code: null, png: true } as const;
  // Keep the first authorized PDF GET at the same position as the earlier assertion.
  for (let n=1; n<=review.pageCount; n++)
    await checkPage("pdf",review.id,n,"manager","manager",ok);
  await checkPage("pdf",review.id,1,"anonymous",null,
    { status: 401, contentType: "application/json", code: "AUTH_REQUIRED", png: false });
  await checkPage("pdf",review.id,1,"learner","u1",
    { status: 403, contentType: "application/json", code: "ACCESS_DENIED", png: false });
  const other = fixtures[1];
  await p.peer.query("UPDATE learn_assets SET object_key=$1,current_sha256=$2 WHERE id='preview-0'",[other.key,other.sha256]);
  await expect(service.page(person("manager"),"s1",review.id,1)).rejects.toThrow();
  for(const n of [1,3,4]) {
    const {prepared} = await preparePreview(p,`preview-bind-${n}`,"manager","s1");
    expect(await conversion().tick("i0202-preview")).toEqual({state:"failed"});
    await expect(service.page(person("manager"),"s1",prepared.reviewId,1)).rejects.toThrow();
    await expect(downloadService(p).resource(person(),"learner",`preview-${n}`,`preview-bind-${n}`,cohort)).rejects.toThrow();
  }
  const docx = await renderAndApprove(p,"preview-bind-2","manager","s1",conversion);
  for (let n=1; n<=docx.review.pageCount; n++)
    await checkPage("docx",docx.review.id,n,"manager","manager",ok);
  await makeZip(p,"preview-2","preview-bind-2","learner.zip");
}

const published = "sample-inquiry";
const bStore = (p: Ports) => ({pg:p.admin,db:p.db("web")});
const currentBinding = (c: PublishCandidate) => c.targets.find(t=>t.assetId==="publish-input")!;
const publishState = (p: Ports) => p.admin.query(`SELECT
 (SELECT jsonb_agg(to_jsonb(x) ORDER BY subject_id) FROM learn_current_courses x) AS courses,
 (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM learn_download_targets x) AS targets,
 (SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM learn_access_bindings x) AS bindings,
 (SELECT count(*)::int FROM learn_audit_events) AS audit,
 (SELECT count(*)::int FROM learn_publication_outbox) AS outbox`);
export async function rv03(p: Ports) {
  await seed(p);
  const f = bStore(p), [a,b]=await fixtureInputs(p.batch);
  const setup = await seedPublishing(f,{key:a.key,bytes:await fileBytes(a.file)});
  await p.admin.query("INSERT INTO learn_storage_objects VALUES($1,'course','sample-inquiry',$2,$3,'ready')",[b.key,b.sha256,b.bytes]);
  const old = await approve(f,await prepare(f,setup.plan));
  await publish(f,old);
  await p.admin.exec(`INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('publish-session','publish-class','sample-inquiry','publish-offline','sample-inquiry.lesson-1',true)`);
  const download = downloadService(p);
  const get=(c:PublishCandidate)=>download.resource(person(),"learner","publish-input",currentBinding(c).bindingId,context);
  await confirmInitial(f);
  expect((await get(old)).sha256).toBe(a.sha256);
  for(const input of [b,a])await p.peer.query("UPDATE learn_assets SET object_key=$1,current_sha256=$2 WHERE id='publish-input'",[input.key,input.sha256]);
  await expect(get(old)).rejects.toMatchObject({code:"ACCESS_DENIED"});
  const current = await approve(f,await prepare(f,setup.plan));
  expect(currentBinding(current).approvalNonce).not.toBe(currentBinding(old).approvalNonce);
  await publish(f,current);
  await confirmInitial(f);
  expect((await get(current)).sha256).toBe(a.sha256);
  const before = await f.pg.query<{draft_digest:string}>("SELECT draft_digest FROM learn_subject_drafts WHERE subject_id='sample-inquiry'");
  setup.course.lessons[0].title += " synthetic correction";
  await importCourse(f.db,person("manager"),setup.course,before.rows[0].draft_digest);
  expect(currentBinding(await prepare(f,setup.plan)).reuse).toBe(true);
  const originalCondition=await p.admin.query<{condition_digest:string}>("SELECT condition_digest FROM learn_access_bindings WHERE id=$1",[currentBinding(current).bindingId]);
  for(const digest of [sha256("changed delivery condition"),originalCondition.rows[0].condition_digest])
    await p.peer.query("UPDATE learn_access_bindings SET condition_digest=$1 WHERE id=$2",[digest,currentBinding(current).bindingId]);
  await expect(get(current)).rejects.toMatchObject({code:"ACCESS_DENIED"});
  const restored=await approve(f,await prepare(f,setup.plan));
  expect(currentBinding(restored).approvalNonce).not.toBe(currentBinding(current).approvalNonce);
  await publish(f,restored);
  await confirmInitial(f);
  expect((await get(restored)).sha256).toBe(a.sha256);
  bCases.set(p,setup.plan);
}
const bCases = new WeakMap<Ports,Awaited<ReturnType<typeof seedPublishing>>["plan"]>();
export async function rv04(p: Ports) {
  const f=bStore(p), plan=bCases.get(p)!;
  const generator=createCourseDocuments(async()=>p.db("document"),async()=>p.objects("document"));
  const preview=()=>createPreviewWorker(async()=>p.db("conversion"),async()=>p.objects("conversion"),undefined,p.reportPreviewFailure);
  const model=JSON.parse((await fileBytes("content/fixtures/sample-inquiry.json")).toString());
  model.lessons=[model.lessons[0]];model.nodes=[model.nodes[0]];model.editorialState="review_ready";
  const request={subjectId:published,nodeId:model.nodes[0].id,kind:"guide_pdf",blockIds:[model.lessons[0].blocks[0].id]};
  async function generate(slot:string) {
    p.claimOutput("document",slot);
    return generator.generate(request);
  }
  const old=await generate("derived-old.pdf");
  const add=async (asset: string,id:string)=>{
    await bind(p,id,asset,published,"publish-offline",model.lessons[0].id,model.nodes[0].id);
    await renderAndApprove(p,id,"reviewer",published,preview);
  };
  await add(old.assetId,"derived-before");
  const oldHash=sha256(await p.physical("web","derived-old.pdf"));
  const packageOld=await makeZip(p,old.assetId,"derived-before","package-old.zip",context);
  const draft=await f.pg.query<{draft_digest:string}>("SELECT draft_digest FROM learn_subject_drafts WHERE subject_id='sample-inquiry'");
  model.lessons[0].blocks[0].markdown += "\n\nI0202 changed source bytes.";
  await importCourse(f.db,person("manager"),model,draft.rows[0].draft_digest);
  await publish(f,await approve(f,await prepare(f,plan)));
  await confirmInitial(f);
  const service=downloadService(p);
  await expect(service.resource(person(),"learner",old.assetId,"derived-before",context)).rejects.toThrow();
  await expect(service.packageResource(person(),"learner",packageOld.id)).rejects.toThrow();
  expect(sha256(await p.physical("web","derived-old.pdf"))).toBe(oldHash);
  const fresh=await generate("derived-current.pdf");
  expect(fresh.sha256).not.toBe(oldHash);
  await add(fresh.assetId,"derived-after");
  const obj=await service.resource(person(),"learner",fresh.assetId,"derived-after",context);
  expect(sha256(await collectBytes(await p.objects("web").getObjectStream(obj.objectKey)))).toBe(fresh.sha256);
  await makeZip(p,fresh.assetId,"derived-after","package-current.zip",context);
  for(const suffix of ["second","alumni"]) {
    const cls=`publish-${suffix}`, sess=`session-${suffix}`, enrollment=`enrollment-${suffix}`;
    await p.admin.query("INSERT INTO learn_classes(id,subject_id,offering_id,state,alumni_access_enabled,access_until) VALUES($1,'sample-inquiry','publish-offline',$2,$3,'2099-01-01')",[cls,suffix==="alumni"?"archived":"active",suffix==="alumni"]);
    await p.admin.query("INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES($1,'u1','2099-01-01')",[cls]);
    await p.admin.query("INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES($1,'u1','sample-inquiry','publish-offline','offline_cohort',$2,'2099-01-01')",[enrollment,cls]);
    await p.admin.query("INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES($1,$2,'sample-inquiry','publish-offline',$3,true)",[sess,cls,model.lessons[0].id]);
    const ctx={kind:"cohort" as const,classId:cls,teachingSessionId:sess,enrollmentId:enrollment};
    const granted=await service.resource(person(),"learner",fresh.assetId,"derived-after",ctx);
    expect(granted.sha256).toBe(fresh.sha256);
    await expect(service.resource(person(),"learner",old.assetId,"derived-before",ctx)).rejects.toThrow();
  }
}
export async function rv05(p: Ports) {
  const f=bStore(p), plan=bCases.get(p)!;
  for(const [apply,restore] of [
    ["UPDATE learn_publish_grants SET revoked=true WHERE capability='publish'","UPDATE learn_publish_grants SET revoked=false WHERE capability='publish'"],
    ["UPDATE learn_memberships SET active=false WHERE class_id='publish-class' AND user_id='u1'","UPDATE learn_memberships SET active=true WHERE class_id='publish-class' AND user_id='u1'"],
  ]) {
    const c=await approve(f,await prepare(f,plan));
    await p.peer.exec(apply);
    const before=(await publishState(p)).rows;
    await expect(publish(f,c)).rejects.toThrow();
    expect((await publishState(p)).rows).toEqual(before);
    await p.peer.exec(restore);
  }
  const draft=(await p.admin.query<{payload:Course;draft_digest:string}>("SELECT payload,draft_digest FROM learn_subject_drafts WHERE subject_id='sample-inquiry'")).rows[0];
  const stale=await approve(f,await prepare(f,plan));
  const changed=structuredClone(draft.payload);changed.lessons[0].title+=" conflict";
  const after=await importCourse(f.db,person("manager"),changed,draft.draft_digest);
  await importCourse(f.db,person("manager"),draft.payload,after.draftDigest);
  const unchanged=(await publishState(p)).rows;
  await expect(publish(f,stale)).rejects.toMatchObject({code:"DATA_CONFLICT"});
  expect((await publishState(p)).rows).toEqual(unchanged);
  const candidate=await approve(f,await prepare(f,plan));
  const before=(await publishState(p)).rows;
  await expect(p.failArchive(()=>publish(f,candidate))).rejects.toThrow();
  expect((await publishState(p)).rows).toEqual(before);
  await publish(f,candidate);
  const nonce=await f.pg.query<{approval_nonce:string}>("SELECT approval_nonce FROM learn_download_targets WHERE asset_id='publish-input' AND active");
  expect(nonce.rows).toContainEqual({approval_nonce:currentBinding(candidate).approvalNonce});
}

export async function rv08(p: Ports) {
  await seed(p);
  const [shared,replacement]=await fixtureInputs(p.batch);
  await insertAsset(p,shared,"shared"); await insertAsset(p,replacement,"replacement");
  await bind(p,"shared-bind","shared"); await bind(p,"replacement-bind","replacement");
  await downloadApproval(p,"shared-bind","shared",shared.sha256);await downloadApproval(p,"replacement-bind","replacement",replacement.sha256);
  const service=downloadService(p), w=worker(p);
  await expect(service.enqueue(person(),"learner",{...zipRequest("shared","shared-bind"),cookie:"I0202_FORBIDDEN_COOKIE"})).rejects.toThrow();
  const j=await service.enqueue(person(),"learner",zipRequest("shared","shared-bind"));
  const lease=(await w.claim("i0202-old"))!;
  expect(lease.id).toBe(j.id);
  expect((await w.input(lease)).map(x=>x.objectKey)).toEqual([shared.key]);
  const output=(await p.db("worker").transaction(c=>c.query<{key:string}>("SELECT learn_reserve_package_output($1,$2,$3) key",[lease.id,lease.worker,lease.generation]))).rows[0].key;
  const collector=createObjectCollector(async()=>p.db("collector"),async()=>{throw Error("ACTIVE_LEASE_DELETE_ATTEMPT");});
  expect(await collector.prepare(output)).toBeNull();
  await expect(service.cancel(person("u2"),"learner",j.id)).rejects.toThrow();
  await service.cancel(person(),"learner",j.id);
  await p.restartWorker();
  await expect(worker(p).input(lease)).rejects.toThrow();
  await expect(worker(p).complete(lease,`learn/packages/${j.id}/1.zip`,shared.sha256,shared.bytes)).rejects.toThrow();
  const expired=await service.enqueue(person(),"learner",zipRequest("shared","shared-bind"));
  const lease2=(await worker(p).claim("i0202-expire"))!;
  await p.peer.query("UPDATE learn_package_jobs SET delegate_expires_at=statement_timestamp()-interval '1 second' WHERE id=$1",[expired.id]);
  await expect(worker(p).input(lease2)).rejects.toThrow();
  expect(await worker(p).complete(lease2,`learn/packages/${expired.id}/1.zip`,shared.sha256,shared.bytes)).toEqual({state:"canceled"});
  const unclaimed=await service.enqueue(person(),"learner",zipRequest("shared","shared-bind"));
  await p.peer.query("UPDATE learn_package_jobs SET delegate_expires_at=statement_timestamp()-interval '1 second' WHERE id=$1",[unclaimed.id]);
  expect(await worker(p).claim("i0202-unclaimed")).toBeNull();
  const replaced=await service.enqueue(person(),"learner",zipRequest("shared","shared-bind"));
  const outdated=(await worker(p).claim("i0202-replace"))!;
  const before=await p.admin.query<{current_sha256:string}>("SELECT current_sha256 FROM learn_assets WHERE id='shared'");
  await p.peer.query("UPDATE learn_assets SET current_sha256=$1 WHERE id='shared'",[replacement.sha256]);
  await expect(worker(p).input(outdated)).rejects.toThrow();
  await expect(worker(p).complete(outdated,`learn/packages/${replaced.id}/1.zip`,shared.sha256,shared.bytes)).rejects.toThrow();
  await p.peer.query("UPDATE learn_assets SET current_sha256=$1 WHERE id='shared'",[before.rows[0].current_sha256]);
  const completed=await makeZip(p,"replacement","replacement-bind","package-current.zip");
  await p.peer.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  await expect(service.packageResource(person(),"learner",completed.id)).rejects.toThrow();
  await p.peer.exec("UPDATE learn_accounts SET active=true WHERE user_id='u1'");
  await expect(service.packageResource(person(),"learner",completed.id)).rejects.toThrow();
}
export async function rv06(p: Ports) {
  const [input]=await fixtureInputs(p.batch);
  const col = createObjectCollector(async()=>p.db("collector"),async(key)=>p.objects("collector").deleteObject!(key));
  await p.admin.query("SELECT learn_share_course_object($1,$2)",["shared","s2"]);
  await p.peer.query("INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('shared-b','s2',$1,$2,'text/plain','learner')",[input.key,input.sha256]);
  expect(await col.collect(input.key)).toEqual({state:"retained"});
  expect(sha256(await p.physical("web","shared.txt"))).toBe(input.sha256);
  await p.peer.exec("UPDATE learn_nodes SET hidden=true WHERE id='node'");
  await expect(downloadService(p).resource(person(),"learner","shared","shared-bind",cohort)).rejects.toThrow();
  await p.admin.exec("UPDATE learn_access_bindings SET site_state='withdrawn' WHERE id='shared-bind'; SELECT learn_retire_asset_bytes('shared')");
  expect(await col.collect(input.key)).toEqual({state:"retained"});
  await p.peer.exec("INSERT INTO learn_subject_drafts VALUES('s2','{\"source\":\"shared-b\"}',repeat('a',64),'manager',now())");
  await expect(p.admin.exec("SELECT learn_retire_asset_bytes('shared-b')")).rejects.toThrow();
  await p.peer.exec("DELETE FROM learn_subject_drafts WHERE subject_id='s2'");
  await p.peer.query("INSERT INTO learn_artifact_dependencies VALUES('replacement','object','shared-b',$1)",[input.sha256]);
  await expect(p.admin.exec("SELECT learn_retire_asset_bytes('shared-b')")).rejects.toThrow();
  await p.peer.exec("DELETE FROM learn_artifact_dependencies WHERE output_asset_id='replacement'; SELECT learn_retire_asset_bytes('shared-b')");
  const reference=(c: Ports["peer"] | Parameters<Parameters<Ports["referenceFirst"]>[0]>[0])=>
    c.query("INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('race-winner','s2',$1,$2,'text/plain','learner')",[input.key,input.sha256]);
  expect(await p.referenceFirst(reference,()=>col.prepare(input.key))).toBeNull();
  await p.peer.exec("SELECT learn_retire_asset_bytes('race-winner')");
  expect((await col.prepare(input.key))?.state).toBe("deleting");
  await expect(p.peer.query("INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('late','s2',$1,$2,'text/plain','learner')",[input.key,input.sha256])).rejects.toThrow();
  expect(await col.collect(input.key)).toEqual({state:"deleted"});
  await expect(p.physical("web","shared.txt")).rejects.toThrow();
  expect((await p.admin.query<{state:string}>("SELECT state FROM learn_storage_objects WHERE object_key=$1",[input.key])).rows).toEqual([{state:"deleted"}]);
}
export async function rv09(p: Ports) {
  expect(selectSuite("I","L1-I02-02").files).toEqual(["tests/integration/l1-i02-02.test.ts"]);
  expect(requiredReceipts("I","L1-I02-02")).toEqual(["L1-G-F","L1-I01"]);
  expect(()=>p.objects("web").headObject("learn/i02/l1-i02-01-01/original.txt")).toThrow("I0202_OBJECT_SCOPE");
  expect(p.batch.keys).toContain(objectKey(p.batch,"package-current.zip"));
  const call=runtime(p);
  expect((await call(materialPath(1),null)).status).toBe(401);
  expect((await call(materialPath(2),"u1")).status).toBe(403);
  const response=await call(materialPath(2),"u2");
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  const {data}=await response.json();
  expect(renderToString(createElement(SessionMaterialList,{data}))).not.toContain("teacher secret");
}
