import importlib.machinery
import importlib.util
import json
from pathlib import Path
import re
import sys
sys.dont_write_bytecode = True
loader = importlib.machinery.SourceFileLoader("isolation", "/tmp/learn-i01-rds-isolation.I4aRd7")
spec = importlib.util.spec_from_loader(loader.name, loader)
db = importlib.util.module_from_spec(spec)
loader.exec_module(db)
manifest = json.loads(Path(__file__).with_name("manifest.json").read_text())
nonce = manifest["runId"]
if not re.fullmatch(r"[a-f0-9]{24}", nonce):
    raise ValueError("unsafe run id")
actor = "i01-" + nonce
sql = f"""BEGIN READ ONLY;
SET LOCAL statement_timeout='12s';
DO $cleanup$
BEGIN
 IF current_database()<>'zhiqiranxyz' OR session_user<>'zhiqiranxyz'
   OR NOT EXISTS(SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
   OR EXISTS(SELECT FROM public.learn_accounts WHERE user_id IN ('{actor}','{actor}-other'))
   OR EXISTS(SELECT FROM public.learn_jobs WHERE id='{actor}-job')
   OR EXISTS(SELECT FROM public.learn_goals WHERE id='{actor}-goal')
   OR EXISTS(SELECT FROM public.learn_security_journal WHERE event->'row'->>'identityHash'=public.learn_private_id('{actor}'))
   OR (SELECT count(*) FROM pg_roles WHERE NOT rolcanlogin AND NOT rolinherit
       AND rolname IN ('learn_collector_runtime','learn_conversion_runtime','learn_document_runtime',
         'learn_identity_runtime','learn_preview_runtime','learn_recovery_runtime','learn_web_runtime','learn_worker_runtime')
       AND has_database_privilege(oid,'zhiqiranxyz','CONNECT')
       AND NOT has_database_privilege(oid,'zhiqiranxyztest','CONNECT')) <> 8
   OR has_database_privilege('zhiqiranxyztest','zhiqiranxyz','CONNECT')
   OR has_database_privilege('zhiqiranxyz','zhiqiranxyztest','CONNECT')
 THEN RAISE EXCEPTION 'I01_CLEANUP_OR_ISOLATION_UNCONFIRMED'; END IF;
END $cleanup$;
SELECT 'PASS_NO_TEST_ROWS_EIGHT_NOLOGIN_BIDIRECTIONAL_ACL' AS result;
ROLLBACK;
"""
code, _, _ = db.run("i01-post-run-reconcile",db.owner,db.owner,sql,True,timeout=70)
sys.exit(code)
