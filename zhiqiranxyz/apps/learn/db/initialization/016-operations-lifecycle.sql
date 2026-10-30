-- Empty-L1 initialization only. Independent real forward SQL and roles require I admission.
BEGIN;
ALTER TABLE public.learn_enrollments ALTER CONSTRAINT learn_enrollments_class_id_user_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE public.learn_goals ALTER CONSTRAINT learn_goals_enrollment_id_user_id_fkey DEFERRABLE INITIALLY IMMEDIATE;
CREATE TABLE public.learn_storage_registration(object_key text PRIMARY KEY REFERENCES public.learn_storage_objects(object_key),created_at timestamptz NOT NULL DEFAULT statement_timestamp());
INSERT INTO public.learn_storage_registration(object_key) SELECT object_key FROM public.learn_storage_objects;
CREATE FUNCTION public.learn_register_storage_time() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN INSERT INTO public.learn_storage_registration(object_key) VALUES(NEW.object_key);RETURN NULL;END $$;
CREATE TRIGGER learn_storage_time AFTER INSERT ON public.learn_storage_objects FOR EACH ROW EXECUTE FUNCTION public.learn_register_storage_time();
CREATE TABLE public.learn_maintenance_runs(day date PRIMARY KEY,state text NOT NULL CHECK(state IN('running','failed','succeeded')),attempts integer NOT NULL DEFAULT 1 CHECK(attempts BETWEEN 1 AND 3),generation bigint NOT NULL DEFAULT 1,worker text NOT NULL,lease_until timestamptz NOT NULL,next_at timestamptz NOT NULL,backup_id text,finished_at timestamptz);
CREATE TABLE public.learn_operations_grants(user_id text PRIMARY KEY REFERENCES public.learn_accounts(user_id),expires_at timestamptz NOT NULL,revoked boolean NOT NULL DEFAULT false);
CREATE TABLE public.learn_recovery_boundary(id boolean PRIMARY KEY CHECK(id),quarantined boolean NOT NULL DEFAULT false,verified_head text);
INSERT INTO public.learn_recovery_boundary VALUES(true,false,NULL);
CREATE TABLE public.learn_privacy_salt(id boolean PRIMARY KEY CHECK(id),secret text NOT NULL);
INSERT INTO public.learn_privacy_salt VALUES(true,gen_random_uuid()::text||gen_random_uuid()::text);
CREATE FUNCTION public.learn_private_id(p text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT encode(sha256(convert_to(secret||p,'UTF8')),'hex') FROM public.learn_privacy_salt WHERE id$$;
CREATE TABLE public.learn_erased_accounts(identity_hash text PRIMARY KEY,erased_at timestamptz NOT NULL);
CREATE TABLE public.learn_account_events(user_id text PRIMARY KEY,revision bigint NOT NULL CHECK(revision>0),status text NOT NULL CHECK(status IN('active','disabled','deleted')));
CREATE TABLE public.learn_privacy_deletions(id text PRIMARY KEY,user_id text NOT NULL,kind text NOT NULL CHECK(kind IN('account','goal')),target_id text NOT NULL,requested_at timestamptz NOT NULL DEFAULT statement_timestamp(),purge_at timestamptz NOT NULL DEFAULT statement_timestamp()+interval '30 days',state text NOT NULL CHECK(state IN('pending','restored','purged')),UNIQUE(user_id,kind,target_id));
CREATE TABLE public.learn_failure_requests(request_id text PRIMARY KEY CHECK(request_id ~ '^[a-f0-9]{16}$'),user_id text,code text NOT NULL CHECK(code ~ '^[A-Z_]{1,80}$'),status integer NOT NULL CHECK(status BETWEEN 400 AND 599),occurred_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE TABLE public.learn_support_tickets(id text PRIMARY KEY,user_id text NOT NULL,request_id text REFERENCES public.learn_failure_requests(request_id) ON DELETE SET NULL,category text NOT NULL CHECK(category IN('access','download','content','account','other')),description text NOT NULL CHECK(length(description) BETWEEN 1 AND 1000),state text NOT NULL DEFAULT 'open' CHECK(state IN('open','processing','resolved')),revision bigint NOT NULL DEFAULT 1,reader_id text,reader_until timestamptz,created_at timestamptz NOT NULL DEFAULT statement_timestamp(),updated_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE TABLE public.learn_security_cursor(id boolean PRIMARY KEY CHECK(id),seq bigint NOT NULL CHECK(seq>=0));
INSERT INTO public.learn_security_cursor VALUES(true,0);
CREATE TABLE public.learn_security_journal(seq bigint PRIMARY KEY,event jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT statement_timestamp());
-- Security journal is independently archived before recovery. No content bodies or secrets.
CREATE FUNCTION public.learn_security_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;head bigint;
BEGIN
 IF TG_TABLE_NAME='learn_accounts' THEN r:=jsonb_build_object('identityHash',public.learn_private_id(r->>'user_id'),'active',r->'active');
 ELSIF TG_TABLE_NAME='learn_account_events' THEN r:=jsonb_build_object('identityHash',public.learn_private_id(r->>'user_id'),'status',r->'status','revision',r->'revision');
 ELSIF TG_TABLE_NAME='learn_goals' THEN r:=jsonb_build_object('identityHash',public.learn_private_id(r->>'user_id'),'targetHash',public.learn_private_id(r->>'id'),'deleted',r->'deleted');
 ELSIF TG_TABLE_NAME='learn_privacy_deletions' THEN r:=jsonb_build_object('identityHash',public.learn_private_id(r->>'user_id'),'targetHash',public.learn_private_id(r->>'target_id'),'kind',r->'kind','purgeAt',r->'purge_at','state',r->'state');
 ELSIF TG_TABLE_NAME='learn_erased_accounts' THEN r:=jsonb_build_object('identityHash',r->>'identity_hash');
 ELSE r:=jsonb_build_object('recordHash',public.learn_private_id(r::text));END IF;
 UPDATE public.learn_security_cursor SET seq=seq+1 WHERE id RETURNING seq INTO head;
 IF head IS NULL THEN RAISE EXCEPTION 'SECURITY_CURSOR_MISSING' USING ERRCODE='23514';END IF;
 INSERT INTO public.learn_security_journal(seq,event) VALUES(head,jsonb_build_object('table',TG_TABLE_NAME,'operation',TG_OP,'row',r));
 RETURN NULL;
END $$;
DO $$DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['learn_accounts','learn_account_events','learn_privacy_deletions','learn_erased_accounts','learn_goals','learn_memberships','learn_enrollments','learn_subject_grants','learn_publish_grants','learn_class_teachers','learn_people_admins','learn_course_editors','learn_operations_grants','learn_classes','learn_course_creators','learn_trial_test_accounts','learn_learning_checkpoints','learn_current_courses','learn_support_tickets','learn_access_bindings','learn_download_targets','learn_download_approvals','learn_sessions','learn_delivery_grants','learn_content_items'] LOOP
 EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);
END LOOP;END $$;
CREATE FUNCTION public.learn_account_recreation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_erased_accounts WHERE identity_hash=public.learn_private_id(NEW.user_id)) THEN RAISE EXCEPTION 'ERASED_IDENTITY' USING ERRCODE='42501';END IF;RETURN NEW;
END $$;
CREATE TRIGGER learn_account_recreation_guard BEFORE INSERT ON public.learn_accounts FOR EACH ROW EXECUTE FUNCTION public.learn_account_recreation_guard();
REVOKE ALL ON FUNCTION public.learn_account_recreation_guard() FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.learn_assert_actor() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a text:=current_setting('learn.actor_id',true);BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined) OR EXISTS(SELECT 1 FROM public.learn_erased_accounts WHERE identity_hash=public.learn_private_id(a)) OR EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=a AND NOT active AND NOT (current_setting('learn.surface',true)='account' AND EXISTS(SELECT 1 FROM public.learn_privacy_deletions WHERE user_id=a AND kind='account' AND state='pending' AND purge_at>statement_timestamp()))) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION public.learn_operations_allowed() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT current_setting('learn.surface',true)='operator' AND EXISTS(SELECT 1 FROM public.learn_operations_grants g JOIN public.learn_accounts a USING(user_id) WHERE g.user_id=current_setting('learn.actor_id',true) AND a.active AND NOT g.revoked AND g.expires_at>statement_timestamp()) AND NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)
$$;
-- Account state changes invalidate jobs and rights immediately. Reactivation never restores them.
CREATE FUNCTION public.learn_stop_account(p_user text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 UPDATE public.learn_enrollments SET active=false WHERE user_id=p_user;
 UPDATE public.learn_memberships SET active=false WHERE user_id=p_user;
 UPDATE public.learn_subject_grants SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_publish_grants SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_people_admins SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_course_editors SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_class_teachers SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_operations_grants SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_course_creators SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_trial_test_accounts SET revoked=true WHERE user_id=p_user;
 UPDATE public.learn_invitations SET state='revoked' WHERE (recipient_id=p_user OR issued_by=p_user) AND state='pending';
 UPDATE public.learn_file_review_requests SET state='stale' WHERE actor_id=p_user AND state IN('prepared','rendered');
 UPDATE public.learn_jobs SET state='canceled',lease_until=NULL WHERE user_id=p_user AND state IN('queued','running','succeeded');
 UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE user_id=p_user AND state IN('queued','running','succeeded');
END $$;
CREATE FUNCTION public.learn_account_stopped() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF OLD.active AND NOT NEW.active THEN PERFORM public.learn_stop_account(NEW.user_id);END IF;RETURN NULL;
END $$;
CREATE TRIGGER learn_account_stopped AFTER UPDATE ON public.learn_accounts FOR EACH ROW EXECUTE FUNCTION public.learn_account_stopped();
CREATE FUNCTION public.learn_goal_privacy_stopped() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF NEW.deleted AND NOT OLD.deleted THEN UPDATE public.learn_jobs j SET state='canceled',lease_until=NULL WHERE j.user_id=NEW.user_id AND j.state IN('queued','running','succeeded') AND (j.input->>'resourceId'=NEW.id OR j.input#>>'{context,goalId}'=NEW.id OR EXISTS(SELECT 1 FROM public.learn_artifact_dependencies d WHERE d.output_asset_id=j.input->>'resourceId' AND d.source_kind='goal' AND d.source_id=NEW.id));END IF;RETURN NULL;
END $$;
CREATE TRIGGER learn_goal_privacy_stopped AFTER UPDATE ON public.learn_goals FOR EACH ROW EXECUTE FUNCTION public.learn_goal_privacy_stopped();
REVOKE ALL ON FUNCTION public.learn_goal_privacy_stopped() FROM PUBLIC;
CREATE FUNCTION public.learn_identity_event(p_user text,p_revision bigint,p_status text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE prior public.learn_account_events;BEGIN
 IF p_user IS NULL OR length(p_user) NOT BETWEEN 1 AND 128 OR p_revision<=0 OR p_status NOT IN('active','disabled','deleted') THEN RAISE EXCEPTION 'INVALID_IDENTITY_EVENT' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_user));SELECT * INTO prior FROM public.learn_account_events WHERE user_id=p_user FOR UPDATE;
 IF FOUND AND (prior.revision>p_revision OR (prior.revision=p_revision AND prior.status<>p_status)) THEN RAISE EXCEPTION 'STALE_IDENTITY_EVENT' USING ERRCODE='23505';END IF;
 IF FOUND AND prior.revision=p_revision THEN RETURN jsonb_build_object('status',prior.status);END IF;
 IF EXISTS(SELECT 1 FROM public.learn_erased_accounts WHERE identity_hash=public.learn_private_id(p_user)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 INSERT INTO public.learn_account_events VALUES(p_user,p_revision,p_status) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,status=excluded.status;
 IF p_status<>'active' THEN
  UPDATE public.learn_accounts SET active=false WHERE user_id=p_user;
  IF p_status='deleted' THEN INSERT INTO public.learn_privacy_deletions(id,user_id,kind,target_id,state) VALUES(gen_random_uuid()::text,p_user,'account',p_user,'pending') ON CONFLICT(user_id,kind,target_id) DO NOTHING;END IF;
 END IF;
 -- Central active is identity confirmation only, never an entitlement/reactivation grant.
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES('identity-service','account.'||p_status,public.learn_private_id(p_user));
 RETURN jsonb_build_object('status',p_status);
END $$;
CREATE FUNCTION public.learn_record_failure(p_id text,p_actor text,p_code text,p_status integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 INSERT INTO public.learn_failure_requests(request_id,user_id,code,status) VALUES(p_id,CASE WHEN EXISTS(SELECT 1 FROM public.learn_erased_accounts WHERE identity_hash=public.learn_private_id(p_actor)) THEN NULL ELSE p_actor END,p_code,p_status) ON CONFLICT DO NOTHING;
END $$;
CREATE FUNCTION public.learn_account_data(p_export boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);result jsonb;BEGIN
 PERFORM public.learn_assert_actor();
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'account' OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 result:=jsonb_build_object('active',(SELECT active FROM public.learn_accounts WHERE user_id=actor),'deletions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'targetId',target_id,'purgeAt',purge_at,'state',state)),'[]') FROM public.learn_privacy_deletions WHERE user_id=actor),'goals',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'objective',objective,'revision',revision)),'[]') FROM public.learn_goals WHERE user_id=actor AND NOT deleted AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active)),'tickets',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'requestId',request_id,'category',category,'description',description,'state',state,'revision',revision,'readerId',reader_id,'readerUntil',reader_until) ORDER BY created_at DESC),'[]') FROM public.learn_support_tickets WHERE user_id=actor AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active)),'failures',(SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',request_id,'code',code,'status',status) ORDER BY occurred_at DESC),'[]') FROM (SELECT * FROM public.learn_failure_requests WHERE user_id=actor ORDER BY occurred_at DESC LIMIT 50) f));
 IF EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN result:=result||jsonb_build_object('assets',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'mime',a.mime,'sha256',a.current_sha256)),'[]') FROM public.learn_assets a JOIN public.learn_storage_objects o ON o.object_key=a.object_key WHERE a.user_id=actor AND o.owner_scope='personal' AND o.owner_id=actor AND a.classification='personal' AND o.state='ready' AND NOT EXISTS(SELECT 1 FROM public.learn_artifact_dependencies d LEFT JOIN public.learn_goals g ON g.id=d.source_id AND d.source_kind='goal' WHERE d.output_asset_id=a.id AND (d.source_kind<>'goal' OR g.id IS NULL OR g.user_id<>actor OR g.deleted))));END IF;
 IF p_export THEN
  IF NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  result:=result||jsonb_build_object('memberships',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.learn_memberships m WHERE user_id=actor),'enrollments',(SELECT coalesce(jsonb_agg(to_jsonb(e)),'[]') FROM public.learn_enrollments e WHERE user_id=actor),'outcomes',(SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]') FROM public.learn_task_outcomes o JOIN public.learn_enrollments e ON e.id=o.enrollment_id WHERE e.user_id=actor),'checkpoints',(SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') FROM public.learn_learning_checkpoints c JOIN public.learn_enrollments e ON e.id=c.enrollment_id WHERE e.user_id=actor),'assets',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'mime',a.mime,'sha256',a.current_sha256)),'[]') FROM public.learn_assets a JOIN public.learn_storage_objects o ON o.object_key=a.object_key WHERE a.user_id=actor AND o.owner_scope='personal' AND o.owner_id=actor AND a.classification='personal' AND o.state='ready' AND NOT EXISTS(SELECT 1 FROM public.learn_artifact_dependencies d LEFT JOIN public.learn_goals g ON g.id=d.source_id AND d.source_kind='goal' WHERE d.output_asset_id=a.id AND (d.source_kind<>'goal' OR g.id IS NULL OR g.user_id<>actor OR g.deleted))));
 END IF;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_privacy_command(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);a text:=p->>'action';g public.learn_goals;d public.learn_privacy_deletions;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'account' THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF a='restore' THEN
  SELECT * INTO d FROM public.learn_privacy_deletions WHERE id=p->>'id' AND user_id=actor AND state='pending' AND purge_at>statement_timestamp() FOR UPDATE;
  IF NOT FOUND OR (d.kind='goal' AND NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active)) OR (d.kind='account' AND EXISTS(SELECT 1 FROM public.learn_account_events WHERE user_id=actor AND status<>'active')) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  UPDATE public.learn_privacy_deletions SET state='restored' WHERE id=d.id;
  IF d.kind='goal' THEN UPDATE public.learn_goals SET deleted=false,revision=revision+1 WHERE id=d.target_id AND user_id=actor;
  ELSE UPDATE public.learn_accounts SET active=true WHERE user_id=actor;END IF;
 ELSIF a IN('delete_goal','close_account') THEN
  IF NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) OR p->>'confirm' IS DISTINCT FROM 'DELETE_AFTER_30_DAYS' THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  IF a='delete_goal' THEN
   SELECT * INTO g FROM public.learn_goals WHERE id=p->>'id' AND user_id=actor AND NOT deleted FOR UPDATE;
   IF NOT FOUND OR g.revision IS DISTINCT FROM (p->>'revision')::bigint THEN RAISE EXCEPTION 'STALE_GOAL' USING ERRCODE='23505';END IF;
   UPDATE public.learn_goals SET deleted=true,revision=revision+1 WHERE id=g.id;
  END IF;
  INSERT INTO public.learn_privacy_deletions(id,user_id,kind,target_id,state) VALUES(gen_random_uuid()::text,actor,CASE WHEN a='delete_goal' THEN 'goal' ELSE 'account' END,CASE WHEN a='delete_goal' THEN g.id ELSE actor END,'pending') ON CONFLICT(user_id,kind,target_id) DO UPDATE SET state='pending',requested_at=statement_timestamp(),purge_at=statement_timestamp()+interval '30 days';
  IF a='close_account' THEN UPDATE public.learn_accounts SET active=false WHERE user_id=actor;END IF;
 ELSE RAISE EXCEPTION 'INVALID_PRIVACY' USING ERRCODE='22023';END IF;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'privacy.'||a,coalesce(d.id,g.id,public.learn_private_id(actor)));
 RETURN jsonb_build_object('state','recorded');
END $$;
CREATE FUNCTION public.learn_support_command(p jsonb,p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);t public.learn_support_tickets;a text:=p->>'action';BEGIN
 PERFORM public.learn_assert_actor();
 IF NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF a='create' AND current_setting('learn.surface',true)='account' THEN
  IF p->>'requestId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learn_failure_requests WHERE request_id=p->>'requestId' AND user_id=actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  INSERT INTO public.learn_support_tickets(id,user_id,request_id,category,description) VALUES(p_id,actor,p->>'requestId',p->>'category',p->>'description');
  RETURN jsonb_build_object('id',p_id,'state','open');
 END IF;
 SELECT * INTO t FROM public.learn_support_tickets WHERE id=p->>'id' FOR UPDATE;
 IF NOT FOUND OR t.revision IS DISTINCT FROM (p->>'revision')::bigint THEN RAISE EXCEPTION 'STALE_TICKET' USING ERRCODE='23505';END IF;
 IF a='share' AND current_setting('learn.surface',true)='account' AND t.user_id=actor THEN
  IF p->>'readerId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learn_operations_grants WHERE user_id=p->>'readerId' AND NOT revoked AND expires_at>statement_timestamp()) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  UPDATE public.learn_support_tickets SET reader_id=p->>'readerId',reader_until=statement_timestamp()+interval '7 days',revision=revision+1,updated_at=statement_timestamp() WHERE id=t.id;
 ELSIF a='status' AND public.learn_operations_allowed() THEN
  IF p->>'state' NOT IN('open','processing','resolved') THEN RAISE EXCEPTION 'INVALID_TICKET' USING ERRCODE='22023';END IF;
  UPDATE public.learn_support_tickets SET state=p->>'state',revision=revision+1,updated_at=statement_timestamp() WHERE id=t.id;
 ELSE RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'support.'||a,t.id);RETURN jsonb_build_object('id',t.id,'revision',t.revision+1);
END $$;
CREATE FUNCTION public.learn_operations_index() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);BEGIN
 IF NOT public.learn_operations_allowed() THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('tickets',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'requestId',request_id,'category',category,'state',state,'revision',revision,'description',CASE WHEN reader_id=actor AND reader_until>statement_timestamp() THEN description ELSE NULL END) ORDER BY created_at DESC),'[]') FROM (SELECT * FROM public.learn_support_tickets ORDER BY created_at DESC LIMIT 100) t),'audit',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'actor',public.learn_private_id(actor_user_id),'action',action,'target',public.learn_private_id(target_id),'at',occurred_at) ORDER BY id DESC),'[]') FROM (SELECT * FROM public.learn_audit_events ORDER BY id DESC LIMIT 100) a),'jobs',(SELECT coalesce(jsonb_object_agg(state,n),'{}') FROM (SELECT state,count(*) n FROM public.learn_jobs GROUP BY state) j),'packages',(SELECT coalesce(jsonb_object_agg(state,n),'{}') FROM (SELECT state,count(*) n FROM public.learn_package_jobs GROUP BY state) j),'roles',jsonb_build_object('coursePeople',(SELECT count(*) FROM public.learn_people_admins WHERE NOT revoked AND expires_at>statement_timestamp()),'fileReviewers',(SELECT count(*) FROM public.learn_publish_grants WHERE NOT revoked AND expires_at>statement_timestamp() AND capability='artifact_review')),'maintenance',(SELECT coalesce(jsonb_agg(jsonb_build_object('day',day,'state',state,'attempts',attempts)),'[]') FROM (SELECT * FROM public.learn_maintenance_runs ORDER BY day DESC LIMIT 7) m),'recovery','READY','retention',jsonb_build_object('personalDays',30,'logDays',90,'backupDays',30));
END $$;
-- Personal object purge tickets are private and persisted before physical deletion.
CREATE TABLE public.learn_personal_purge_objects(object_key text PRIMARY KEY,state text NOT NULL CHECK(state IN('pending','deleted')));
CREATE FUNCTION public.learn_purge_person(p_user text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE pseudonym text:='erased.'||public.learn_private_id(p_user);col record;BEGIN
 SET CONSTRAINTS public.learn_enrollments_class_id_user_id_fkey,public.learn_goals_enrollment_id_user_id_fkey DEFERRED;
 INSERT INTO public.learn_erased_accounts VALUES(public.learn_private_id(p_user),statement_timestamp()) ON CONFLICT DO NOTHING;
 UPDATE public.learn_accounts SET active=false WHERE user_id=p_user;
 INSERT INTO public.learn_personal_purge_objects SELECT object_key,'pending' FROM public.learn_storage_objects WHERE owner_scope='personal' AND owner_id=p_user ON CONFLICT DO NOTHING;
 UPDATE public.learn_storage_objects SET state='deleting' WHERE owner_scope='personal' AND owner_id=p_user;
 DELETE FROM public.learn_task_outcomes WHERE enrollment_id IN(SELECT id FROM public.learn_enrollments WHERE user_id=p_user);
 DELETE FROM public.learn_learning_checkpoints WHERE actor_id=p_user OR enrollment_id IN(SELECT id FROM public.learn_enrollments WHERE user_id=p_user);
 UPDATE public.learn_goals SET objective='',deleted=true,revision=revision+1 WHERE user_id=p_user;
 DELETE FROM public.learn_support_tickets WHERE user_id=p_user;
 DELETE FROM public.learn_failure_requests WHERE user_id=p_user;
 UPDATE public.learn_classroom_commands SET result='{}',payload_hash='' WHERE actor_id=p_user;
 UPDATE public.learn_file_review_commands SET result='{}',payload_hash='' WHERE actor_id=p_user;
 UPDATE public.learn_jobs SET input='{}',output_ref=NULL,source_digest='',request_digest='',idempotency_key=id WHERE user_id=p_user;
 UPDATE public.learn_package_jobs SET inputs='[]',context='{}',request_key=id WHERE user_id=p_user;
 UPDATE public.learn_offline_delivery_notes SET note='[erased]' WHERE actor_id=p_user;
 UPDATE public.learn_audit_events SET target_id=pseudonym WHERE target_id=p_user;
 UPDATE public.learn_publish_reviews SET evidence='[erased]' WHERE reviewer=p_user;
 UPDATE public.learn_file_review_requests SET note=NULL WHERE actor_id=p_user OR decided_by=p_user;
 -- Keep course/admin referential integrity while removing identifiable actors.
 INSERT INTO public.learn_accounts(user_id,active) VALUES(pseudonym,false) ON CONFLICT DO NOTHING;
 FOR col IN SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name LIKE 'learn_%' AND table_name NOT IN('learn_accounts','learn_security_journal','learn_privacy_salt') AND data_type='text' AND column_name IN('user_id','actor_id','actor_user_id','recipient_id','issued_by','decided_by','created_by','prepared_by','reviewed_by','published_by','owner_id','reader_id','reviewer_id','reviewer','edited_by') LOOP
  EXECUTE format('UPDATE public.%I SET %I=$1 WHERE %I=$2',col.table_name,col.column_name,col.column_name) USING pseudonym,p_user;
 END LOOP;
 UPDATE public.learn_privacy_deletions SET target_id=pseudonym WHERE kind='account' AND target_id=p_user;
 DELETE FROM public.learn_accounts WHERE user_id=p_user;
 SET CONSTRAINTS public.learn_enrollments_class_id_user_id_fkey,public.learn_goals_enrollment_id_user_id_fkey IMMEDIATE;
END $$;
CREATE FUNCTION public.learn_retention_run(p_now timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE d public.learn_privacy_deletions;counted integer:=0;BEGIN
 IF p_now IS NULL THEN RAISE EXCEPTION 'INVALID_CLOCK' USING ERRCODE='22023';END IF;
 FOR d IN SELECT * FROM public.learn_privacy_deletions WHERE state='pending' AND purge_at<=p_now FOR UPDATE LOOP
  IF d.kind='account' THEN PERFORM public.learn_purge_person(d.user_id);
  ELSE
   UPDATE public.learn_goals SET objective='',deleted=true,revision=revision+1 WHERE id=d.target_id AND user_id=d.user_id;
   INSERT INTO public.learn_personal_purge_objects SELECT a.object_key,'pending' FROM public.learn_assets a JOIN public.learn_storage_objects o ON o.object_key=a.object_key AND o.owner_scope='personal' AND o.owner_id=d.user_id JOIN public.learn_artifact_dependencies dep ON dep.output_asset_id=a.id WHERE a.user_id=d.user_id AND a.classification='personal' AND dep.source_kind='goal' AND dep.source_id=d.target_id ON CONFLICT DO NOTHING;
   UPDATE public.learn_storage_objects SET state='deleting' WHERE object_key IN(SELECT object_key FROM public.learn_personal_purge_objects WHERE state='pending');
  END IF;
  UPDATE public.learn_privacy_deletions SET state='purged' WHERE id=d.id;counted:=counted+1;
 END LOOP;
 INSERT INTO public.learn_personal_purge_objects SELECT o.object_key,'pending' FROM public.learn_storage_objects o JOIN public.learn_storage_registration r USING(object_key) WHERE o.owner_scope='personal' AND o.state='writing' AND r.created_at<=p_now-interval '7 days' AND NOT public.learn_object_referenced(o.object_key) ON CONFLICT DO NOTHING;
 UPDATE public.learn_storage_objects SET state='deleting' WHERE object_key IN(SELECT object_key FROM public.learn_personal_purge_objects WHERE state='pending');
 DELETE FROM public.learn_failure_requests f WHERE occurred_at<=p_now-interval '90 days' AND NOT EXISTS(SELECT 1 FROM public.learn_support_tickets WHERE request_id=f.request_id);
 DELETE FROM public.learn_support_tickets WHERE updated_at<=p_now-interval '90 days';
 DELETE FROM public.learn_failure_requests WHERE occurred_at<=p_now-interval '90 days';
 DELETE FROM public.learn_audit_events WHERE occurred_at<=p_now-interval '90 days';
 RETURN jsonb_build_object('purged',counted,'pendingObjects',(SELECT count(*) FROM public.learn_personal_purge_objects WHERE state='pending'));
END $$;
CREATE FUNCTION public.learn_personal_purge_pending() RETURNS TABLE(object_key text) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT object_key FROM public.learn_personal_purge_objects WHERE state='pending' ORDER BY object_key$$;
REVOKE ALL ON FUNCTION public.learn_personal_purge_pending() FROM PUBLIC;
CREATE FUNCTION public.learn_personal_purge_finish(p_key text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learn_personal_purge_objects WHERE object_key=p_key AND state='pending') THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 UPDATE public.learn_storage_objects SET state='deleted' WHERE object_key=p_key AND owner_scope='personal';UPDATE public.learn_personal_purge_objects SET state='deleted' WHERE object_key=p_key;
END $$;
CREATE FUNCTION public.learn_recovery_checkpoint() RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('events',(SELECT coalesce(jsonb_agg(jsonb_build_object('seq',seq,'event',event) ORDER BY seq),'[]') FROM public.learn_security_journal),'current',(SELECT coalesce(jsonb_object_agg(subject_id,encode(sha256(convert_to(payload::text,'UTF8')),'hex')),'{}') FROM public.learn_current_courses),'objects',(SELECT coalesce(jsonb_agg(jsonb_build_object('key',object_key,'sha256',sha256,'state',state,'size',size)),'[]') FROM public.learn_storage_objects WHERE state='ready'))
$$;
CREATE FUNCTION public.learn_recovery_lock() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 UPDATE public.learn_recovery_boundary SET quarantined=true,verified_head=NULL;
 -- Never reactivate a historical approval/nonce, role, deadline or delivery.
 UPDATE public.learn_accounts SET active=false;
 UPDATE public.learn_enrollments SET active=false;
 UPDATE public.learn_memberships SET active=false;
 UPDATE public.learn_subject_grants SET revoked=true;
 UPDATE public.learn_publish_grants SET revoked=true;
 UPDATE public.learn_class_teachers SET revoked=true;
 UPDATE public.learn_people_admins SET revoked=true;
 UPDATE public.learn_course_editors SET revoked=true;
 UPDATE public.learn_operations_grants SET revoked=true;
 UPDATE public.learn_course_creators SET revoked=true;
 UPDATE public.learn_trial_test_accounts SET revoked=true;
 UPDATE public.learn_invitations SET state='revoked' WHERE state='pending';
 UPDATE public.learn_classes SET state='archived',alumni_access_enabled=false,access_until=least(access_until,statement_timestamp());
 UPDATE public.learn_sessions SET opened=false;
 UPDATE public.learn_delivery_grants SET active=false;
 DELETE FROM public.learn_releases;
 UPDATE public.learn_download_targets SET active=false;
 UPDATE public.learn_download_approvals SET approved=false;
 UPDATE public.learn_file_review_requests SET state='stale';
 UPDATE public.learn_publish_candidates SET state='stale';
 UPDATE public.learn_jobs SET state='canceled',lease_until=NULL;
 UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL;
 UPDATE public.learn_learning_checkpoints SET active=false;
 UPDATE public.learn_support_tickets SET reader_id=NULL,reader_until=NULL;
END $$;
CREATE FUNCTION public.learn_recovery_replay(p jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e jsonb;r jsonb;u text;g text;BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 FOR e IN SELECT v->'event' FROM (
 SELECT DISTINCT ON(v#>>'{event,table}',v#>>'{event,row,identityHash}',v#>>'{event,row,targetHash}',v#>>'{event,row,kind}') v FROM jsonb_array_elements(p->'events') v
 WHERE v#>>'{event,table}' IN('learn_accounts','learn_account_events','learn_goals','learn_privacy_deletions','learn_erased_accounts')
 ORDER BY v#>>'{event,table}',v#>>'{event,row,identityHash}',v#>>'{event,row,targetHash}',v#>>'{event,row,kind}',(v->>'seq')::bigint DESC
 ) latest ORDER BY (v->>'seq')::bigint LOOP
  r:=e->'row';SELECT user_id INTO u FROM public.learn_accounts WHERE public.learn_private_id(user_id)=r->>'identityHash';
  IF e->>'table'='learn_erased_accounts' AND e->>'operation'<>'DELETE' THEN
   IF u IS NOT NULL THEN PERFORM public.learn_purge_person(u);ELSE INSERT INTO public.learn_erased_accounts VALUES(r->>'identityHash',statement_timestamp()) ON CONFLICT DO NOTHING;END IF;
  ELSIF e->>'table'='learn_account_events' AND u IS NOT NULL THEN INSERT INTO public.learn_account_events VALUES(u,(r->>'revision')::bigint,r->>'status') ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,status=excluded.status;
  ELSIF e->>'table'='learn_accounts' AND u IS NOT NULL AND r->>'active'='false' THEN UPDATE public.learn_accounts SET active=false WHERE user_id=u;
  ELSIF e->>'table'='learn_goals' AND r->>'deleted'='true' THEN UPDATE public.learn_goals SET deleted=true WHERE public.learn_private_id(id)=r->>'targetHash';
  ELSIF e->>'table'='learn_privacy_deletions' AND u IS NOT NULL AND r->>'state' IN('pending','purged') THEN
   IF r->>'kind'='account' THEN g:=u;ELSE SELECT id INTO g FROM public.learn_goals WHERE public.learn_private_id(id)=r->>'targetHash';END IF;
   IF g IS NOT NULL THEN
    INSERT INTO public.learn_privacy_deletions(id,user_id,kind,target_id,state,purge_at) VALUES(gen_random_uuid()::text,u,r->>'kind',g,'pending',(r->>'purgeAt')::timestamptz) ON CONFLICT(user_id,kind,target_id) DO UPDATE SET state='pending',purge_at=least(learn_privacy_deletions.purge_at,excluded.purge_at);
    IF r->>'state'='purged' THEN IF r->>'kind'='account' THEN PERFORM public.learn_purge_person(u);ELSE UPDATE public.learn_goals SET objective='',deleted=true WHERE id=g;END IF;END IF;
   END IF;
  END IF;
 END LOOP;
END $$;
CREATE FUNCTION public.learn_recovery_open(p_head text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF p_head IS NULL OR p_head !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'INVALID_HEAD' USING ERRCODE='22023';END IF;
 UPDATE public.learn_recovery_boundary SET quarantined=false,verified_head=p_head;
END $$;
CREATE FUNCTION public.learn_personal_resource(p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);r jsonb;BEGIN
 PERFORM public.learn_assert_actor();
 IF current_setting('learn.surface',true)<>'account' OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT jsonb_build_object('id',a.id,'objectKey',o.object_key,'sha256',o.sha256,'size',o.size,'mime',a.mime) INTO r FROM public.learn_assets a JOIN public.learn_storage_objects o ON o.object_key=a.object_key AND o.sha256=a.current_sha256 AND o.state='ready' WHERE a.id=p_id AND a.user_id=actor AND o.owner_scope='personal' AND o.owner_id=actor AND a.classification='personal' AND NOT EXISTS(SELECT 1 FROM public.learn_artifact_dependencies d LEFT JOIN public.learn_goals g ON g.id=d.source_id AND d.source_kind='goal' WHERE d.output_asset_id=a.id AND (d.source_kind<>'goal' OR g.id IS NULL OR g.user_id<>actor OR g.deleted));
 IF r IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.learn_personal_resource(text) FROM PUBLIC;
CREATE FUNCTION public.learn_recovery_confirm_actor(p_user text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined) OR NOT EXISTS(SELECT 1 FROM public.learn_account_events WHERE user_id=p_user AND status='active') OR EXISTS(SELECT 1 FROM public.learn_erased_accounts WHERE identity_hash=public.learn_private_id(p_user)) OR EXISTS(SELECT 1 FROM public.learn_privacy_deletions WHERE user_id=p_user AND kind='account' AND state IN('pending','purged')) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 UPDATE public.learn_accounts SET active=true WHERE user_id=p_user;
END $$;
REVOKE ALL ON FUNCTION public.learn_recovery_confirm_actor(text) FROM PUBLIC;
CREATE FUNCTION public.learn_claim_maintenance(p_worker text,p_now timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_maintenance_runs;BEGIN
 IF p_worker !~ '^[a-zA-Z0-9._-]{1,64}$' OR p_now IS NULL THEN RAISE EXCEPTION 'INVALID_MAINTENANCE' USING ERRCODE='22023';END IF;
 INSERT INTO public.learn_maintenance_runs(day,state,worker,lease_until,next_at) VALUES((p_now AT TIME ZONE 'UTC')::date,'running',p_worker,p_now+interval '15 minutes',p_now) ON CONFLICT DO NOTHING RETURNING * INTO r;
 IF NOT FOUND THEN
  SELECT * INTO r FROM public.learn_maintenance_runs WHERE day=(p_now AT TIME ZONE 'UTC')::date FOR UPDATE;
  IF r.state='succeeded' OR r.attempts>=3 OR r.next_at>p_now OR (r.state='running' AND r.lease_until>p_now) THEN RETURN NULL;END IF;
  UPDATE public.learn_maintenance_runs SET state='running',attempts=attempts+1,generation=generation+1,worker=p_worker,lease_until=p_now+interval '15 minutes' WHERE day=r.day RETURNING * INTO r;
 END IF;
 RETURN jsonb_build_object('day',r.day,'worker',r.worker,'generation',r.generation);
END $$;
CREATE FUNCTION public.learn_finish_maintenance(p jsonb,p_backup text,p_ok boolean,p_now timestamptz) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 UPDATE public.learn_maintenance_runs SET state=CASE WHEN p_ok THEN 'succeeded' ELSE 'failed' END,backup_id=CASE WHEN p_ok THEN p_backup ELSE NULL END,finished_at=p_now,next_at=p_now+interval '5 minutes' WHERE day=(p->>'day')::date AND worker=p->>'worker' AND generation=(p->>'generation')::bigint AND state='running' AND lease_until>p_now;
 IF NOT FOUND THEN RAISE EXCEPTION 'STALE_LEASE' USING ERRCODE='23505';END IF;
END $$;
REVOKE ALL ON FUNCTION public.learn_claim_maintenance(text,timestamptz),public.learn_finish_maintenance(jsonb,text,boolean,timestamptz),public.learn_register_storage_time() FROM PUBLIC;
CREATE FUNCTION public.learn_security_archive_version() RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT coalesce(max(seq),0) FROM public.learn_security_journal$$;
CREATE FUNCTION public.learn_security_archive_state() RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_recovery_checkpoint()-'objects'||jsonb_build_object('objects','[]'::jsonb)
$$;
REVOKE ALL ON FUNCTION public.learn_security_archive_version(),public.learn_security_archive_state() FROM PUBLIC;
-- Dedicated identities; no Web lifecycle-maintenance, replay or identity-event grant.
DO $$DECLARE t text;f record;BEGIN
 FOREACH t IN ARRAY ARRAY['learn_security_cursor','learn_storage_registration','learn_maintenance_runs','learn_operations_grants','learn_recovery_boundary','learn_privacy_salt','learn_erased_accounts','learn_account_events','learn_privacy_deletions','learn_failure_requests','learn_support_tickets','learn_security_journal','learn_personal_purge_objects'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);END LOOP;
 FOR f IN SELECT p.oid::regprocedure name FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN('learn_private_id','learn_security_record','learn_assert_actor','learn_operations_allowed','learn_stop_account','learn_account_stopped','learn_identity_event','learn_record_failure','learn_account_data','learn_privacy_command','learn_support_command','learn_operations_index','learn_purge_person','learn_retention_run','learn_personal_purge_finish','learn_recovery_checkpoint','learn_recovery_lock','learn_recovery_replay','learn_recovery_open') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.name);END LOOP;
END $$;
COMMIT;
