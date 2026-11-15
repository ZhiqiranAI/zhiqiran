"""Convert the frozen v1.3 sources to the local Learn course and assessment fixtures."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.parse import unquote

APP = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("course_root", type=Path)
parser.add_argument("--output", type=Path, default=APP / "content/fixtures/adp-fde-course")
args = parser.parse_args()
root = args.course_root.resolve()
sample = APP / "content/fixtures/adp-fde-sample"
catalog = json.loads((sample / "manifest.json").read_text())
outline = json.loads((APP / "content/certifications/adp-fde-outline-v1.3.json").read_text())
source_hashes = {}

def digest(data):
    return sha256(data).hexdigest()

def read(path):
    data = path.read_bytes()
    source_hashes[str(path.relative_to(root))] = digest(data)
    return data.decode()

def required(pattern, source, label, flags=0):
    match = re.search(pattern, source, flags)
    if not match:
        raise ValueError(f"Missing {label}: {source[:120]}")
    return match

def exactly_one(pattern):
    matches = list(root.glob(pattern))
    if len(matches) != 1:
        raise ValueError((pattern, matches))
    return matches[0]

def clean(markdown):
    markdown = re.sub(r'<a id="[\w.-]+"></a>', "", markdown)
    return re.sub(r'\[([^\]\n]+)\]\([^\n)]+\)', r'\1', markdown).strip()

def sections(raw, heading):
    matches = list(re.finditer(heading, raw, re.M))
    return [(m, raw[m.end():matches[i+1].start() if i+1 < len(matches) else len(raw)].strip())
            for i, m in enumerate(matches)]

practice_id = r"ADPFDE-P-\d{4}-\d{3}"
mock_id = r"ADPFDE-M[12]-\d{3}"
official = outline["source"]["url"]
difficulty = {"基础": "basic", "中等": "intermediate", "综合": "advanced"}
cognition = {"理解": "recall", "应用": "apply", "分析": "analyze"}
industry_points = dict(zip(("制造", "零售", "金融", "政务", "医疗", "教育", "法务"),
    ("manufacturing", "retail", "finance", "public-services", "healthcare", "education", "legal")))

frozen_dir = exactly_one("ADP-FDE认证备考课_09*/M1-M2_非作者双审交接包")
freeze_rows = re.findall(r'^\| \[[^]]+\]\(([^)]+)\) \| (\d+) \| `([a-f0-9]{64})` \|$',
    read(frozen_dir / "01_冻结文件清单.md"), re.M)
assert len(freeze_rows) == 163
for dest, size, fingerprint in freeze_rows:
    p = (frozen_dir / unquote(dest)).resolve()
    assert p.stat().st_size == int(size) and digest(p.read_bytes()) == fingerprint, p
frozen_items = read(frozen_dir / "02_逐题修订与内容指纹_内部版.md")

for path, hash_value in catalog["sources"].items():
    read(root / path)
    assert source_hashes[path] == hash_value, path

bundle = json.loads((sample / "course.json").read_text())
course, maps, graph = (bundle[k] for k in ("course", "maps", "graph"))
course["subject"].update(title="腾讯云 ADP FDE 认证备考课（本地全量候选）",
    introduction="40课图文、六单元实践材料、入学诊断、章节练习与两套模考。视频待补充，真实操作与教学待验证。",
    objectives=["完成备考主线和两套模拟卷", "以实践任务记录方案、验证与交付证据"],
    prerequisites="按导学建议的路径自学。需要 ADP 账号的操作以获准环境与课节说明为准。")
graph["offeringId"] = "adp-fde.full"
catalog_lessons = {r["lessonCode"]: r for r in catalog["inventory"]}
cards = {code: root / row["productionCard"] for code, row in catalog_lessons.items()}
sample_lessons = {l["code"]: l for l in course["lessons"]}
sample_questions = {q["sourceId"]: q for q in json.loads((sample/"questions.internal.json").read_text())}
new_lessons = {}
for code, card in cards.items():
    folder = card.parent
    tutorial = folder / "图文教程.md"
    raw = read(tutorial)
    title = catalog_lessons[code]["title"]
    lid = "adp-fde.lesson." + code
    if code in sample_lessons:
        lesson = sample_lessons[code]
    else:
        lesson = dict(id=lid, code=code, title=title, format="text", blocks=[], unit={
            "problem": title,
            "baseline": "先记录本人初始判断和已获得的帮助。",
            "knowledge": "阅读图文，按本课的可观察目标和例题核对。",
            "task": "按本课图文中的学员任务及随附材料完成。",
            "aiAssistance": "独立任务按材料规则记录所获帮助与题面暴露。",
            "deliverable": "本课要求的答题、方案或本人证据记录。",
            "rubric": "按图文自查标准核对输入、输出、依据与异常边界。",
            "retest": "真实独立复测待验证。",
            "transfer": "适用迁移场景和判据见实践材料。",
        })
        maps[code] = {"schema": "lesson-study-v1", "steps": []}
        parts = re.split(r'<a id="([\w.-]+)"></a>\s*', raw)
        def add_text(suffix, title, markdown, path):
            block_id = lid + "." + suffix
            assert all(b["id"] != block_id for b in lesson["blocks"]), block_id
            lesson["blocks"].append(dict(id=block_id, title=title, kind="text", audience="learner",
                release="lesson", markdown=clean(markdown),
                source={"kind": "learner_authored", "ref": str(path.relative_to(root))}))
            maps[code]["steps"].append(dict(id=lid+(".practice-step" if suffix=="practice" else "."+suffix+"-step"),
                title=title, blockId=block_id))
        add_text("practice", "导读与学习状态", parts[0]+"\n\n视频待补充。真实操作与教学待验证。", tutorial)
        for anchor, body in zip(parts[1::2], parts[2::2]):
            heading = re.search(r'^#{1,6} (.+)$', body, re.M)
            add_text(anchor, heading.group(1) if heading else anchor, body, tutorial)
        learner_material = folder / "学习材料_学员版.md"
        if learner_material.exists():
            add_text("learner-material", "学员学习材料", read(learner_material), learner_material)
        graph["tasks"].append(dict(id="adp-fde.practice."+code, title=code+" 学习任务",
            kind="submission", entryLessonId=lid, requiredBlockIds=[lid+".practice"],
            requires=[], criterion=lesson["unit"]["rubric"]))
    new_lessons[code] = lesson

def add_material(code, key, path):
    lesson = new_lessons[code]
    title = path.stem
    lid = lesson["id"]
    bid = lid+"."+key
    lesson["blocks"].append(dict(id=bid,title=title,kind="text",audience="learner",release="lesson",
        markdown=clean(read(path)),source={"kind":"learner_authored","ref":str(path.relative_to(root))}))
    maps[code]["steps"].append(dict(id=lid+"."+key+"-step",title=title,blockId=bid))
    return bid

for code, pattern in [
    ("00-01", "ADP-FDE*第10批*/共同案例与学习材料.md"),
    ("01-01", "ADP-FDE*01基础课/共同案例与任务材料.md"),
    ("02-01", "ADP-FDE*02产品*/共同案例与任务材料.md"),
    ("03-01", "ADP-FDE*03核心*/共同案例与任务材料.md"),
    ("04-04", "ADP-FDE*04样板*/04-04至04-07_续编案例与任务材料.md"),
    ("05-01", "ADP-FDE*05行业*/共同案例与任务材料.md"),
    ("06-01", "ADP-FDE*06交付*/共同案例与任务材料.md"),
    ("07-01", "ADP-FDE*07安全*/共同案例与任务材料.md"),
    ("06-05", "ADP-FDE*第9批*/共同案例与任务材料.md"),
]:
    add_material(code, "common-material", exactly_one(pattern))
quality = add_material("06-01", "quality-set", exactly_one("ADP-FDE*06交付*/固定20例实践质量集.md"))

units = [
    ("baseline","明确问题与基线","00-02",["00-02","04-01","04-02"],
     "记录任务目标、资料范围、本人原始回答与资料不足判断。"),
    ("sources","整理资料与来源","03-03",["03-03","04-05"],
     "提交含来源、版本、适用边界和核对责任的资料清单。"),
    ("build","构建问答流程","05-01",["03-01","03-02","03-06","05-01"],
     "记录正式问答流程、所用帮助和实际运行证据。真实 ADP 运行待验证。"),
    ("citations","检查引用与拒答","07-03",["06-03","07-01","07-03"],
     "提交正常、缺失、冲突问题的回答与引用、拒答、权限核验记录。"),
    ("evaluation","评测与修订","06-01",["06-01","06-02","06-03"],
     "按固定20例记录失败分类、首版和修订版对比，以及适用导师反馈。"),
    ("retest-transfer","延迟复测与迁移","06-03",["06-03","05-04"],
     "在指定材料中完成 A 或 B，记录实际间隔、帮助及暴露，另做企业制度问答迁移。"),
]
last = []
for key,title,entry,lessons,criterion in units:
    task = "adp-fde.branch."+key
    required_blocks = ["adp-fde.lesson."+entry+".practice"]
    if key == "evaluation":
        required_blocks.append(quality)
    graph["tasks"].append(dict(id=task, title=title, kind="submission", entryLessonId=new_lessons[entry]["id"],
        requiredBlockIds=required_blocks, requires=[], criterion=criterion))
    last.append(dict(id=task, title=title, lessons=lessons, entryLesson=entry, status="NOT_RUN", criterion=criterion))
retest_folder = cards["06-03"].parent
restricted_materials = []
for name in ["平行复测A_学员材料.md","平行复测B_学员材料.md","平行复测_内部评价依据.md"]:
    path = retest_folder/name
    restricted_materials.append(dict(file=str(path.relative_to(root)), text=clean(read(path)),
        access="assigned-retest" if "_学员材料" in name else "internal-review"))
for code in ("00-01","00-02","08-01","08-02"):
    path=cards[code].parent/"任务评价与使用说明_内部版.md"
    restricted_materials.append(dict(file=str(path.relative_to(root)),text=clean(read(path)),access="internal-review"))

course["lessons"] = list(new_lessons.values())
course["nodes"] = [dict(id=l["id"]+".node",code=l["code"],title=l["title"],audience="learner",
    parentId=None,lessonId=l["id"],order=i,hidden=False) for i,l in enumerate(course["lessons"],1)]

def platform_point(code, point, industry=""):
    domain_index = int(point[1])-1
    domain = outline["domains"][domain_index]["id"]
    available = [p for p in outline["points"] if p["domain"]==domain and code in p["resources"]]
    if len(available)==1:
        return available[0]["id"]
    if domain_index==4:
        found = [val for key,val in industry_points.items() if key in industry]
        if found:
            return "kp."+found[0]
    raise ValueError(f"No unique platform point: {code}/{point}/{industry}: {available}")

def option_lines(body):
    opts = re.findall(r'^(?:- )?([A-D])[.．、][ \t]+(.+)$', body, re.M)
    assert [k for k,_ in opts]==list("ABCD"), opts
    return opts

def make_row(sid, stem, opts, typ, answer, rationale, rows, code, point, diff, cog, pool, industry, rev,
             source_file, internal_file, anchor=None, **extra):
    answers = re.findall(r'[A-D]', answer)
    assert len(rows)==4 and [x[0] for x in rows]==list("ABCD"), sid
    assert [k for k,v,_ in rows if v=="正确"]==answers, sid
    lesson_id = "adp-fde.lesson."+code
    step_id = lesson_id+("."+anchor+"-step" if anchor else ".practice-step")
    assert any(s["id"]==step_id for s in maps[code]["steps"]), (sid,step_id)
    explanation = "\n".join(filter(None,[rationale,*[f"{k}. {v}。{reason}" for k,v,reason in rows]]))
    # The platform stores plain text. Keep the source fingerprints and use the
    # equivalent full-width comparison signs in the rendered question.
    def plain(value):
        return value.translate(str.maketrans("<>", "＜＞"))
    row = dict(id="q."+sid.lower(),type="single" if typ=="单选" else "multiple",stem=plain(stem),
        options=[dict(id=k.lower(),text=plain(v)) for k,v in opts], answer=[v.lower() for v in answers],
        explanation=plain(explanation), pointId=platform_point(code,point,industry),pool=pool,difficulty=difficulty[diff],
        cognition=cognition[cog] if cog else ("apply" if typ=="单选" else "analyze"),
        source=dict(url=official,locator=f"官方范围{point[:2]}；原创{sid}／{point}，答案依据见原内部版。"))
    return dict(sourceId=sid,revision=rev,status="draft",lessonId=lesson_id,sourcePoint=point,
        sourceCognition=cog,reviewStepId=step_id,sourceFile=str(source_file.relative_to(root)),
        internalSourceFile=str(internal_file.relative_to(root)),row=row,**extra)

questions = []
for code, card in cards.items():
    n = catalog_lessons[code]["practiceCount"]
    if not n:
        continue
    source_file = card.parent/"练习题_学员版.md"
    internal_file = card.parent/"答案与命题记录_内部版.md"
    text, internal = read(source_file), read(internal_file)
    heads = sections(text, r'^#{2,3} ([^\n]*'+practice_id+r'[^\n]*)$')
    records = {m[1]:b for m,b in sections(internal,r'^#{2,3} ('+practice_id+r')$')}
    assert len(heads)==len(records)==n, code
    for h, body in heads:
        sid = re.search(practice_id,h[1])[0]
        rec = records[sid]
        if sid in sample_questions:
            questions.append(sample_questions[sid])
            continue
        typ = required(r'单选|多选',h[1],sid)[0]
        stem = re.sub(r'^\*\*题干：\*\*','',re.split(r'^(?:- )?[A-D][.．、][ \t]',body,maxsplit=1,flags=re.M)[0]).strip()
        opts = option_lines(body)
        answer = required(r'(?:题型/正确答案：\*\*[^／]+／|正确答案：)([A-D、]+)',rec,sid)[1]
        rev = int(required(r'question_revision(?:：\*\*|=)(\d+)',rec,sid)[1])
        point = required(r'K[1-7]-[A-Z]+-\d+',rec,sid)[0]
        why = re.search(r'\*\*总体解析：\*\*([^\n]+)',rec)
        rows = re.findall(r'^\| ([A-D])(?:\.[^|]+)? \| (正确|错误) \| (.+?) \|$',rec,re.M)
        industry = re.search(r'主要行业(制造|零售|金融|政务|医疗|教育|法务)',rec)
        if code in ("05-01","05-02"):
            industry = None
        summary = required(r'^\| '+sid+r' \| [^\n]+$',internal,sid,re.M)[0]
        diff = required(r'基础|中等|综合',summary,sid)[0]
        cog = re.search(r'认知层级：\*\*(?:基础／|中等／|综合／)?(理解|应用|分析)',rec)
        anchor = re.search(r'图文教程\.md#([\w.-]+)',rec)
        item = make_row(sid,stem,opts,typ,answer,why[1] if why else "",rows,code,point,diff,
            cog[1] if cog else None,"practice",industry[1] if industry else "",rev,
            source_file,internal_file,anchor[1] if anchor else None)
        questions.append(item)
assert len(questions)==240 and len({q["sourceId"] for q in questions})==240

papers={}
for pool in ("m1","m2"):
    upper=pool.upper()
    folder=exactly_one(f"ADP-FDE*09*/{upper}_*")
    learner=folder/(upper+"_学员卷.md")
    answer_file=folder/(upper+"_答案与逐项解析_内部版.md")
    record=folder/(upper+"_命题与组卷记录_内部版.md")
    learner_text, answers, paper_record = read(learner), read(answer_file), read(record)
    assert "paper_revision=2" in learner_text and "paper_revision=2" in paper_record
    records={m[0]:m[1:] for m in re.findall(r'^\| ('+mock_id+r') \| (K\d) \| (\d\d-\d\d) \| ([\w-]+) \| (基础|中等|综合) \| (理解|应用|分析) \| [^|]+ \| ([^|]+?) \|(?: [12] \|)?$',paper_record,re.M)}
    keys={m[1]:b for m,b in sections(answers,r'^### ('+mock_id+r')$')}
    items=[]
    heads=sections(learner_text,r'^### (\d{3})｜('+mock_id+r')｜(单选|多选)｜([\d.]+)分｜修订(\d+)$')
    assert len(heads)==len(records)==len(keys)==60
    for h,body in heads:
        position,sid,typ,score,revision=h.groups()
        opts=option_lines(body)
        stem=re.split(r'^- [A-D]\.\s',body,maxsplit=1,flags=re.M)[0].strip()
        key=keys[sid]
        assert required(r'^\*\*题干：\*\*(.+)$',key,sid,re.M)[1]==stem
        why=required(r'^\*\*总体解析：\*\*(.+)$',key,sid,re.M)[1]
        answer=required(r'\*\*正确答案：([A-D、]+)。',key,sid)[1]
        assert f"question_revision={revision}" in key
        rows=re.findall(r'^\| ([A-D])\. (.+?) \| (正确|错误) \| (.+?) \|$',key,re.M)
        assert [(k,opt) for k,opt,_,_ in rows]==opts
        domain,code,point,diff,cog,industry=records[sid]
        assert domain==point[:2] and int(position)==len(items)+1 and float(score)==(1.5 if typ=="单选" else 2)
        ch=digest((stem+"\n"+"\n".join(k+". "+v for k,v in opts)).encode())
        payload="\n".join([sid,"paper_revision=2",f"question_revision={revision}",f"type={typ}",f"score={score}",
            "key="+answer.replace("、",""),"stem="+stem,"overall="+why]+[f"{k}. {v}\t{judge}\t{reason}" for k,v,judge,reason in rows])
        ah=digest(payload.encode())
        frozen=required(r'^\| .*\['+sid+r'\].*$',frozen_items,sid,re.M)[0]
        assert f"| {revision} | {typ}/{score} | {domain}/{code}/{point} | `{ch}` | `{ah}` |" in frozen,sid
        items.append(make_row(sid,stem,opts,typ,answer,why,[(k,v,w) for k,_,v,w in rows],code,point,diff,cog,
            pool,industry,int(revision),learner,answer_file,paperRevision=2,
            position=int(position),score=float(score),contentSha256=ch,answerSha256=ah))
    assert Counter(q["revision"] for q in items)==({1:16,2:44} if pool=="m1" else {1:36,2:24})
    questions.extend(items)
    papers[pool]=dict(sourceId="ADPFDE-"+upper, revision=2, minutes=90,
        score=100, sourceFile=str(learner.relative_to(root)), recordFile=str(record.relative_to(root)),
        dualReview="user-confirmed-record-pending", actualAdministration="NOT_RUN")

diag=exactly_one("ADP-FDE*第10批*/诊断选题与解析_内部版.md")
diagrows=re.findall(r'^\| (\d{2}) \| ('+practice_id+r') \| (\d+) \| (单选|多选) \| ([A-D、]+) \| ([\w-]+) \|',
    read(diag),re.M)
practice_by_id={q["sourceId"]:q for q in questions if q["row"]["pool"]=="practice"}
def ref(q):
    return dict(id=q["row"]["id"],revision=q["revision"])
diagnostic=[]
for pos,sid,revision,typ,answer,point in diagrows:
    q=practice_by_id[sid]
    assert int(pos)==len(diagnostic)+1 and q["revision"]==int(revision) and q["sourcePoint"]==point
    assert "".join(q["row"]["answer"]).upper()==answer.replace("、","")
    assert q["row"]["type"]==("single" if typ=="单选" else "multiple")
    diagnostic.append(ref(q))
assert len(diagnostic)==20 and len({d["id"] for d in diagnostic})==20
blueprint={pool:[ref(q) for q in questions if q["row"]["pool"]==pool] for pool in ("practice","m1","m2")}
blueprint["diagnostic"]=diagnostic
rules=dict(minutes=90,scoreUnits=dict(single=3,multiple=4),maxUnits=200,unitsPerPoint=2,
    multipleChoiceScoring="all-or-nothing",
    domains={d["id"]:counts for d,counts in zip(outline["domains"],[[4,2],[2,2],[8,5],[10,5],[6,3],[6,1],[4,2]])})
assert len(course["lessons"])==40 and len(questions)==360
assert len({re.sub(r"\s+","",q["row"]["stem"]).casefold() for q in questions})==360
args.output.mkdir(parents=True,exist_ok=True)
def write(file,data):
    (args.output/file).write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
write("course.json",bundle)
write("questions.internal.json",questions)
write("blueprint.json",dict(revision=2,manifest=blueprint,rules=rules,papers=papers,
    diagnosticSource=str(diag.relative_to(root)),diagnosticRevision=2))
write("practice.internal.json",dict(units=last,qualitySetBlock=quality,
    migrationLesson="05-04",materials=restricted_materials))
write("manifest.json",dict(outlineVersion="1.3",distribution="local-controlled",
    media="pending",adpOperation="NOT_RUN",teaching="NOT_RUN",
    minutesBudget=580,sources=source_hashes))
print(f"{len(course['lessons'])} lessons, {len(questions)} questions, {len(diagnostic)} diagnostic refs, {len(source_hashes)} source digests")
