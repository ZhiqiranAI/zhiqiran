-- Fixture-only explicit samples. Never applied by production startup.
INSERT INTO xyz_ai_policies VALUES('default',1000000,10,30,20,60,'fixture-price-v1',0);
INSERT INTO tool_principals SELECT id,true,(extract(epoch from now())*1000)::bigint+86400000 FROM (VALUES('u1'),('u2')) v(id);
INSERT INTO tool_definitions VALUES
 ('prompt-optimizer','/prompt-optimizer','提示词工作坊',1,'preparing','["runs","prompts"]','["optimize","iterate","compare"]','{}',1),
 ('document-qa','/document-qa','资料问答实验台',2,'preparing','["runs","assets"]','["qa"]','{}',1);
INSERT INTO tool_entitlements SELECT p.id,d.id,true,p.expires_at,1 FROM tool_principals p CROSS JOIN tool_definitions d;
INSERT INTO xyz_ai_requests(id,owner_id,category,entity_id,operation,scope,idempotency_key,input_digest,snapshot,state,quota_day,success_reserved,created_at,queue_deadline)
 SELECT id,owner,'tool',tool,'sample','default',id,'fixture-sample','{}','succeeded','fixture-only',false,0,120000
 FROM (VALUES ('sample-prompt-run','u1','prompt-optimizer'),('sample-qa-run','u1','document-qa'),('sample-other-run','u2','prompt-optimizer')) v(id,owner,tool);
INSERT INTO tool_runs(id,owner_id,tool_id,input,label,sample) SELECT id,owner_id,entity_id,'{}',CASE WHEN id='sample-prompt-run' THEN '提示词演示记录（非真实执行）' WHEN id='sample-qa-run' THEN '资料问答演示记录（非真实执行）' ELSE '另一账号的演示记录' END,true FROM xyz_ai_requests;
