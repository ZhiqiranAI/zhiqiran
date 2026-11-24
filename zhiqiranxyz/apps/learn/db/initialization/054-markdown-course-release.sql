-- Install Markdown study and task data in the existing reviewed release transaction.
BEGIN;

-- Project the reviewed inputs using the existing study and task validators.
-- Any failure rolls back the candidate switch, bindings and original approvals.
CREATE FUNCTION public.learn_install_markdown_release(p_subject text,payload jsonb,plan jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE metadata jsonb:=payload->'markdownSource'; entry jsonb; source jsonb; manifest jsonb;
  lesson_id text; lesson_revision bigint; source_digest text; graph jsonb; graph_revision bigint;
  offering text:=metadata->>'offeringId';
BEGIN
  IF plan->'offeringIds' IS DISTINCT FROM jsonb_build_array(offering) THEN
    RAISE EXCEPTION 'MARKDOWN_OFFERING_MISMATCH' USING ERRCODE='23514';
  END IF;
  FOR entry IN SELECT value FROM jsonb_array_elements(metadata->'study') LOOP
    lesson_id:=entry->>'lessonId';
    manifest:=entry->'manifest';
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'nodes') n
      WHERE n->>'lessonId'=lesson_id AND public.learn_candidate_node_visible(payload,n->>'id',true))
    THEN CONTINUE; END IF;
    source:=public.learn_study_source(p_subject,lesson_id,manifest);
    source_digest:=source->>'sourceDigest';
    IF EXISTS(
      SELECT 1 FROM jsonb_array_elements(source->'assets') a
      WHERE a->>'ready' IS DISTINCT FROM 'true' OR NOT public.learn_artifact_matches(a->>'id',payload,'{}')
        OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(metadata->'media') m
          WHERE m->>'id'=a->>'id' AND m->>'sha256'=a->>'sha256' AND m->>'mime'=a->>'mime'
            AND m->>'size'=a->>'size' AND m->>'durationMs' IS NOT DISTINCT FROM a->>'durationMs')
    ) OR EXISTS(
      SELECT 1 FROM jsonb_array_elements(coalesce(manifest#>'{video,segments}','[]')) segment
      WHERE NOT EXISTS(SELECT 1 FROM public.learn_reader_bindings(p_subject,lesson_id,offering,payload) b
        WHERE b.purpose='play' AND b.asset_id=segment->>'assetId')
    ) THEN RAISE EXCEPTION 'MARKDOWN_MEDIA_CHANGED' USING ERRCODE='23514'; END IF;
    SELECT m.revision INTO lesson_revision FROM public.learn_study_maps m WHERE m.subject_id=p_subject AND m.lesson_id=entry->>'lessonId';
    lesson_revision:=coalesce(lesson_revision,0)+1;
    INSERT INTO public.learn_study_maps(subject_id,lesson_id,revision,manifest,source_digest,manifest_digest,state)
      VALUES(p_subject,entry->>'lessonId',lesson_revision,manifest,source_digest,
        encode(sha256(convert_to(manifest::text||source_digest||lesson_revision::text,'UTF8')),'hex'),'validated')
      ON CONFLICT ON CONSTRAINT learn_study_maps_pkey DO UPDATE
        SET revision=excluded.revision,manifest=excluded.manifest,source_digest=excluded.source_digest,
          manifest_digest=excluded.manifest_digest,state='validated';
  END LOOP;
  graph:=metadata->'prerequisites';
  IF graph IS NOT NULL THEN
    PERFORM public.learn_prerequisite_check(p_subject,graph);
    source_digest:=public.learn_prerequisite_source(p_subject)->>'digest';
    SELECT g.revision INTO graph_revision FROM public.learn_prerequisite_graphs g WHERE g.offering_id=offering;
    graph_revision:=coalesce(graph_revision,0)+1;
    INSERT INTO public.learn_prerequisite_graphs VALUES(p_subject,offering,graph_revision,graph,source_digest,
      public.learn_publish_hash(jsonb_build_array(graph,source_digest,graph_revision)),'validated')
      ON CONFLICT(offering_id) DO UPDATE SET revision=excluded.revision,graph=excluded.graph,
        source_digest=excluded.source_digest,fingerprint=excluded.fingerprint,state='validated';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.learn_install_markdown_release(text,jsonb,jsonb) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_publish_subject(p_id text,p_digest text,p_nonce text,p_expected_draft text,p_expected_current text,p_review_revision bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.learn_publish_candidates; node jsonb; lesson jsonb; block jsonb; b jsonb; t public.learn_publish_artifact_targets; item_state text; payload jsonb; actor text:=current_setting('learn.actor_id',true);
BEGIN
 PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject(
  (SELECT subject_id FROM public.learn_publish_candidates WHERE id=p_id)));
 c:=public.learn_assert_publish_candidate(p_id,p_digest);
 IF c.plan->>'releaseScope' IS DISTINCT FROM 'L2-self-paced-online' THEN
   RAISE EXCEPTION 'INVALID_PLAN' USING ERRCODE='22023';
 END IF;
 IF NOT coalesce(public.learn_publish_capability(c.subject_id,'publish'),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF p_nonce IS DISTINCT FROM c.publish_nonce OR p_expected_draft IS DISTINCT FROM c.draft_digest OR p_expected_current IS DISTINCT FROM c.base_digest OR p_review_revision IS DISTINCT FROM c.review_revision THEN RAISE EXCEPTION 'PUBLISH_EXPECTATION_CHANGED' USING ERRCODE='23505'; END IF;
 IF EXISTS(SELECT 1 FROM (VALUES('content'),('safety')) AS required(kind) WHERE NOT EXISTS(SELECT 1 FROM public.learn_publish_reviews r WHERE r.candidate_id=c.id AND r.kind=required.kind AND r.approved)) OR
 EXISTS(SELECT 1 FROM public.learn_publish_artifact_targets WHERE candidate_id=c.id AND (data->>'required')::boolean AND NOT approved) THEN RAISE EXCEPTION 'REVIEW_REQUIRED' USING ERRCODE='23514'; END IF;
 IF c.plan->>'target'='trial' THEN
  IF NOT coalesce(public.learn_publish_trial_audience(c.subject_id,c.plan),false) THEN RAISE EXCEPTION 'TRIAL_AUDIENCE_CHANGED' USING ERRCODE='23505'; END IF;
 ELSE
  PERFORM 1 FROM public.learn_publish_formal_admissions WHERE candidate_id=c.id FOR UPDATE;
  IF NOT coalesce((c.payload#>>'{subject,contentStatus}'='authored' OR (
    c.payload#>>'{subject,contentStatus}'='synthetic' AND c.payload?'markdownSource'
    AND current_setting('learn.runtime_mode',true)='fixture' AND NOT public.learn_first_batch_enforced()
  )),false) OR NOT public.learn_publish_formal_admitted(c) OR
   NOT EXISTS(SELECT 1 FROM public.learn_publish_reviews WHERE candidate_id=c.id AND kind='teaching' AND approved) THEN RAISE EXCEPTION 'FORMAL_NOT_ADMITTED' USING ERRCODE='23514'; END IF;
 END IF;
 -- The locked monotonic policy generation protects every captured object,
 -- condition, approval and role. Statements below use this same DB snapshot.
 item_state:=CASE WHEN c.plan->>'target'='trial' THEN 'trial' ELSE 'published' END;
 payload:=jsonb_set(c.payload,'{teachingCheck}',coalesce((SELECT jsonb_build_object('state','verified','evidence',jsonb_build_array(evidence)) FROM public.learn_publish_reviews WHERE candidate_id=c.id AND kind='teaching' AND approved),'{"state":"NOT_RUN","evidence":[]}'::jsonb));
 FOR lesson IN SELECT value FROM jsonb_array_elements(payload->'lessons') LOOP
  INSERT INTO public.learn_lessons VALUES(lesson->>'id',c.subject_id) ON CONFLICT(id) DO NOTHING;
  FOR block IN SELECT value FROM jsonb_array_elements(lesson->'blocks') LOOP
   INSERT INTO public.learn_content_items(id,subject_id,classification,body,body_digest,site_state,deleted)
   VALUES(block->>'id',c.subject_id,CASE WHEN block->>'audience'='learner' THEN 'learner' ELSE 'teacher' END,block->>'markdown',encode(sha256(convert_to(block->>'markdown','UTF8')),'hex'),item_state,false)
   ON CONFLICT(id) DO UPDATE SET classification=EXCLUDED.classification,body=EXCLUDED.body,body_digest=EXCLUDED.body_digest,site_state=EXCLUDED.site_state,deleted=false;
  END LOOP;
 END LOOP;
 FOR node IN SELECT value FROM jsonb_array_elements(payload->'nodes') LOOP
  INSERT INTO public.learn_nodes(id,subject_id,parent_id,hidden) VALUES(node->>'id',c.subject_id,NULL,(node->>'hidden')::boolean) ON CONFLICT(id) DO UPDATE SET hidden=EXCLUDED.hidden;
 END LOOP;
 FOR node IN SELECT value FROM jsonb_array_elements(payload->'nodes') LOOP
  UPDATE public.learn_nodes SET parent_id=node->>'parentId' WHERE id=node->>'id' AND subject_id=c.subject_id;
 END LOOP;
 UPDATE public.learn_nodes SET hidden=true WHERE subject_id=c.subject_id AND id NOT IN (SELECT n->>'id' FROM jsonb_array_elements(payload->'nodes') n);
 UPDATE public.learn_content_items SET site_state='withdrawn',deleted=true WHERE subject_id=c.subject_id AND id NOT IN(SELECT bl->>'id' FROM jsonb_array_elements(payload->'lessons') ls CROSS JOIN LATERAL jsonb_array_elements(ls->'blocks') bl);
 UPDATE public.learn_access_bindings SET site_state='withdrawn' WHERE subject_id=c.subject_id AND id NOT IN(SELECT x->>'id' FROM jsonb_array_elements(c.manifest->'bindings') x) AND site_state<>'withdrawn';
 FOR b IN SELECT value FROM jsonb_array_elements(c.manifest->'bindings') LOOP
  INSERT INTO public.learn_access_bindings(id,subject_id,site_state,content_id,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,stage_key)
  VALUES(b->>'id',c.subject_id,'published',CASE WHEN NOT (b->>'isAsset')::boolean THEN b->>'targetId' END,CASE WHEN (b->>'isAsset')::boolean THEN b->>'targetId' END,b->>'nodeId',b->>'lessonId','learner_delivery',b->>'offeringId','self_paced_online',b->>'audience',b->>'purpose',b->>'releaseMode',b->>'conditionDigest',b->>'releaseNonce',b->>'stageKey')
  ON CONFLICT(id) DO UPDATE SET site_state='published',content_id=EXCLUDED.content_id,asset_id=EXCLUDED.asset_id,node_id=EXCLUDED.node_id,lesson_id=EXCLUDED.lesson_id,access_scope=EXCLUDED.access_scope,offering_id=EXCLUDED.offering_id,delivery_mode=EXCLUDED.delivery_mode,audience=EXCLUDED.audience,purpose=EXCLUDED.purpose,release_mode=EXCLUDED.release_mode,condition_digest=EXCLUDED.condition_digest,release_nonce=EXCLUDED.release_nonce,stage_key=EXCLUDED.stage_key;
 END LOOP;
 FOR t IN SELECT * FROM public.learn_publish_artifact_targets WHERE candidate_id=c.id LOOP
  IF t.data->>'purpose'<>'download' THEN CONTINUE; END IF;
  INSERT INTO public.learn_download_targets(id,binding_id,asset_id,file_sha256,condition_digest,approval_nonce,active)
  VALUES(t.id,t.data->>'bindingId',t.data->>'assetId',t.data->>'fileSha256',t.data->>'conditionDigest',t.data->>'approvalNonce',t.approved)
  ON CONFLICT(id) DO UPDATE SET asset_id=EXCLUDED.asset_id,file_sha256=EXCLUDED.file_sha256,condition_digest=EXCLUDED.condition_digest,approval_nonce=EXCLUDED.approval_nonce,active=EXCLUDED.active;
  INSERT INTO public.learn_download_approvals VALUES(t.id,t.data->>'approvalNonce',t.approved) ON CONFLICT(target_id,approval_nonce) DO UPDATE SET approved=EXCLUDED.approved;
 END LOOP;
 DELETE FROM public.learn_subject_grants WHERE subject_id=c.subject_id AND capability='trial_access';
 IF c.plan->>'target'='trial' THEN
  INSERT INTO public.learn_subject_grants(user_id,subject_id,surface,capability,expires_at)
  SELECT u->>'userId',c.subject_id,u->>'surface','trial_access',(c.plan->>'trialUntil')::timestamptz FROM jsonb_array_elements(c.plan->'trialUsers') u;
 END IF;
 INSERT INTO public.learn_current_courses VALUES(c.subject_id,payload,c.candidate_digest) ON CONFLICT(subject_id) DO UPDATE SET payload=EXCLUDED.payload,content_digest=EXCLUDED.content_digest;
 UPDATE public.learn_subjects SET title=payload->'subject'->>'title',current_digest=c.candidate_digest WHERE id=c.subject_id;
 INSERT INTO public.learn_course_publications VALUES(c.subject_id,c.id,c.publish_nonce,c.plan->>'target',c.plan->>'releaseScope') ON CONFLICT(subject_id) DO UPDATE SET candidate_id=EXCLUDED.candidate_id,publish_nonce=EXCLUDED.publish_nonce,site_state=EXCLUDED.site_state,release_scope=EXCLUDED.release_scope;
 INSERT INTO public.learn_publication_outbox(subject_id,candidate_id,kind) VALUES(c.subject_id,c.id,'content_changed'),(c.subject_id,c.id,'cleanup_check');
 UPDATE public.learn_publish_candidates SET state=CASE WHEN id=c.id THEN 'published' ELSE 'stale' END,payload=NULL WHERE subject_id=c.subject_id AND state='prepared';
 IF item_state='published' AND payload?'markdownSource' THEN
  PERFORM public.learn_install_markdown_release(c.subject_id,payload,c.plan);
 END IF;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'course.publish.'||(c.plan->>'target'),c.id);
 RETURN jsonb_build_object('subjectId',c.subject_id,'currentDigest',c.candidate_digest,'siteState',c.plan->>'target','publishNonce',c.publish_nonce);
END $$;

CREATE OR REPLACE FUNCTION public.learn_read_online_course(p_subject text,p_lesson text,p_media boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  r record; actor text:=nullif(current_setting('learn.actor_id',true),'');
  surface text:=current_setting('learn.surface',true);
  enrollment text; ctx jsonb; result jsonb; directory jsonb;
  l jsonb; blocks jsonb; is_free boolean; entry record;
  m public.learn_study_maps; source jsonb; approved_manifest jsonb;
  task jsonb; contract jsonb; tasks jsonb:='[]'; files jsonb:='[]';
BEGIN
  IF (actor IS NULL AND surface IS DISTINCT FROM 'public_reader') OR
     (actor IS NOT NULL AND surface IS DISTINCT FROM 'learner') THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  PERFORM public.learn_assert_actor();
  IF NOT public.learn_first_batch_subject(p_subject) THEN RETURN '{"state":"not_found"}'; END IF;
  SELECT * INTO r FROM public.learn_reader_release(p_subject);
  IF NOT FOUND THEN
    IF (
      EXISTS(SELECT 1 FROM public.learn_current_courses cc WHERE cc.subject_id=p_subject AND cc.payload?'markdownSource')
      OR EXISTS(SELECT 1 FROM public.learn_subject_drafts d WHERE d.subject_id=p_subject AND d.payload?'markdownSource')
    ) AND EXISTS(SELECT 1 FROM public.learn_publish_candidates c WHERE c.subject_id=p_subject
      AND c.state='published' AND c.plan->>'target'='formal') AND
      (p_lesson IS NULL OR EXISTS(SELECT 1 FROM public.learn_lessons WHERE subject_id=p_subject AND id=p_lesson))
    THEN RETURN '{"state":"withdrawn"}'; END IF;
  ELSE
    SELECT e.id INTO enrollment FROM public.learn_enrollments e JOIN public.learn_accounts a ON a.user_id=e.user_id AND a.active
    WHERE e.subject_id=p_subject AND e.offering_id=r.offering_id AND e.mode='self_paced_online' AND e.user_id=actor
      AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp()
      AND public.learn_first_batch_offering(e.offering_id,e.user_id)
    ORDER BY e.valid_from DESC,e.id LIMIT 1;
    IF enrollment IS NOT NULL THEN ctx:=jsonb_build_object('kind','self_paced','enrollmentId',enrollment); END IF;
    SELECT coalesce(jsonb_agg(item ORDER BY n_order, pos),'[]') INTO directory
    FROM (
      SELECT DISTINCT ON (ls->>'id')
        jsonb_build_object('id',ls->>'id','title',ls->>'title','format',ls->>'format',
          'free',r.payload#>'{markdownSource,publicLessons}'?(ls->>'id')) item,
        (n->>'order')::integer n_order, pos
      FROM jsonb_array_elements(r.payload->'nodes') WITH ORDINALITY AS nodes(n,pos)
      JOIN LATERAL jsonb_array_elements(r.payload->'lessons') ls ON ls->>'id'=n->>'lessonId'
      WHERE n->>'audience'='learner' AND (NOT p_media OR ls->>'id'=p_lesson) AND EXISTS (
        SELECT 1 FROM public.learn_reader_bindings(p_subject,ls->>'id',r.offering_id,r.payload) b
        JOIN public.learn_content_items i ON i.id=b.content_id AND i.subject_id=p_subject
          AND i.classification='learner' AND i.site_state='published' AND NOT i.deleted
        WHERE b.purpose='read' AND b.node_id=n->>'id' AND EXISTS (
          SELECT 1 FROM jsonb_array_elements(ls->'blocks') bl
          WHERE bl->>'id'=i.id AND bl->>'audience'='learner' AND bl->>'release'='lesson'
        )
      )
      ORDER BY ls->>'id', n_order, pos
    ) entries;
    IF p_lesson IS NULL OR directory @> jsonb_build_array(jsonb_build_object('id',p_lesson)) THEN
      result:=jsonb_build_object('state','ready','title',r.payload#>>'{subject,title}',
        'introduction',r.payload#>>'{subject,introduction}','synthetic',r.payload#>>'{subject,contentStatus}'='synthetic',
        'lessons',directory,'authenticated',actor IS NOT NULL,'entitled',ctx IS NOT NULL);
      IF p_lesson IS NULL THEN RETURN result; END IF;
      is_free:=r.payload#>'{markdownSource,publicLessons}'?p_lesson;
      IF NOT is_free AND ctx IS NULL THEN RETURN result||'{"state":"purchase_required"}'; END IF;
      IF NOT is_free AND (
        NOT public.learn_prerequisite_allowed(p_subject,p_lesson,ctx)
        OR NOT public.learn_lesson_requirements_ready(p_subject,p_lesson,ctx,'{}')
      ) THEN RETURN result||'{"state":"prerequisite_required"}'; END IF;

      SELECT ls INTO l FROM jsonb_array_elements(r.payload->'lessons') ls WHERE ls->>'id'=p_lesson;
      IF NOT p_media THEN
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id',i.id,'title',bl->>'title','kind',bl->>'kind','markdown',i.body
        ) ORDER BY ord),'[]') INTO blocks
        FROM jsonb_array_elements(l->'blocks') WITH ORDINALITY AS lesson_blocks(bl,ord)
        JOIN public.learn_content_items i ON i.id=bl->>'id' AND i.subject_id=p_subject
          AND i.classification='learner' AND i.site_state='published' AND NOT i.deleted
          AND i.body=bl->>'markdown'
        WHERE bl->>'audience'='learner' AND bl->>'release'='lesson' AND EXISTS(
          SELECT 1 FROM public.learn_reader_bindings(p_subject,p_lesson,r.offering_id,r.payload) b
          WHERE b.purpose='read' AND b.content_id=i.id
        );
        IF blocks='[]' THEN RETURN '{"state":"withdrawn"}'; END IF;
        result:=result||jsonb_build_object('blocks',blocks);
        IF ctx IS NOT NULL AND public.learn_prerequisite_allowed(p_subject,p_lesson,ctx) THEN
          FOR task IN SELECT t FROM jsonb_array_elements(coalesce(r.payload#>'{markdownSource,prerequisites,tasks}','[]')) t
            WHERE t->>'entryLessonId'=p_lesson
          LOOP
            BEGIN
              contract:=public.learn_prerequisite_task(p_subject,task->>'id',ctx);
              IF contract#>>'{task,entryLessonId}'=p_lesson THEN
                tasks:=tasks||jsonb_build_array(jsonb_build_object('id',contract#>>'{task,id}',
                  'title',contract#>>'{task,title}','fingerprint',contract->>'graphFingerprint'));
              END IF;
            EXCEPTION WHEN insufficient_privilege THEN NULL;
            END;
          END LOOP;
          FOR entry IN SELECT b.id,b.asset_id FROM public.learn_reader_bindings(p_subject,p_lesson,r.offering_id,r.payload) b
            WHERE b.purpose='download' ORDER BY b.id
          LOOP
            BEGIN
              PERFORM public.learn_download_resource(entry.asset_id,entry.id,ctx);
              files:=files||jsonb_build_array(jsonb_build_object('assetId',entry.asset_id,'bindingId',entry.id,'title',entry.asset_id));
            EXCEPTION WHEN insufficient_privilege THEN NULL;
            END;
          END LOOP;
          IF tasks<>'[]' OR files<>'[]' THEN
            result:=result||jsonb_build_object('context',ctx,'tasks',tasks,'files',files);
          END IF;
        END IF;
      END IF;

      SELECT x->'manifest' INTO approved_manifest FROM jsonb_array_elements(r.payload#>'{markdownSource,study}') x
      WHERE x->>'lessonId'=p_lesson;
      SELECT * INTO m FROM public.learn_study_maps WHERE subject_id=p_subject AND lesson_id=p_lesson;
      IF m.state='validated' AND m.manifest=approved_manifest
        AND m.manifest_digest=encode(sha256(convert_to(m.manifest::text||m.source_digest||m.revision::text,'UTF8')),'hex')
        AND (NOT (approved_manifest?'video') OR EXISTS(SELECT 1 FROM public.learn_reader_bindings(p_subject,p_lesson,r.offering_id,r.payload) b
          JOIN public.learn_content_items i ON i.id=b.content_id
          WHERE i.id=m.manifest#>>'{video,blockId}' AND i.site_state='published' AND NOT i.deleted
            AND i.classification='learner' AND b.purpose='read'))
        AND NOT EXISTS(
          SELECT 1 FROM jsonb_array_elements(m.manifest#>'{video,segments}') seg
          WHERE NOT EXISTS(
            SELECT 1 FROM public.learn_reader_bindings(p_subject,p_lesson,r.offering_id,r.payload) b
            JOIN public.learn_assets a ON a.id=b.asset_id AND a.play_ready
            WHERE b.asset_id=seg->>'assetId' AND b.purpose='play'
          )
        )
      THEN
        source:=public.learn_study_source(p_subject,p_lesson,m.manifest);
        IF m.source_digest=source->>'sourceDigest' AND NOT EXISTS(
          SELECT 1 FROM jsonb_array_elements(source->'assets') a
          WHERE a->>'ready' IS DISTINCT FROM 'true' OR NOT public.learn_artifact_matches(a->>'id',r.payload,'{}')
            OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r.payload#>'{markdownSource,media}') expected
              WHERE expected->>'id'=a->>'id' AND expected->>'sha256'=a->>'sha256'
                AND expected->>'mime'=a->>'mime' AND expected->>'size'=a->>'size'
                AND expected->>'durationMs' IS NOT DISTINCT FROM a->>'durationMs')
        ) THEN
          IF NOT p_media AND ctx IS NOT NULL THEN
            result:=result||jsonb_build_object('continuation',jsonb_build_object(
              'enrollmentId',enrollment,'fingerprint',m.manifest_digest,'steps',m.manifest->'steps'));
          END IF;
          IF NOT (approved_manifest?'video') THEN RETURN result; END IF;
          RETURN result||jsonb_build_object('media',jsonb_build_object(
            'fingerprint',public.learn_publish_hash(jsonb_build_array(r.digest,m.manifest_digest)),
            'manifest',m.manifest,'source',source));
        END IF;
      END IF;
      RETURN result;
    END IF;
    IF EXISTS(SELECT 1 FROM public.learn_lessons WHERE subject_id=p_subject AND id=p_lesson)
    THEN RETURN '{"state":"withdrawn"}'; END IF;
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.learn_subject_drafts d WHERE d.subject_id=p_subject AND d.payload?'markdownSource'
      AND (p_lesson IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(d.payload->'lessons') ls WHERE ls->>'id'=p_lesson))
  ) THEN RETURN '{"state":"draft"}'; END IF;
  RETURN '{"state":"not_found"}';
END $$;

-- The compatibility route resolves a single link against the current public
-- directory. It never returns the candidate payload or any resource URL.
CREATE FUNCTION public.learn_online_legacy_target(p_subject text,p_ref text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r record; directory jsonb; target text; anchor text;
BEGIN
  SELECT * INTO r FROM public.learn_reader_release(p_subject);
  IF NOT FOUND THEN RETURN NULL; END IF;
  directory:=public.learn_read_online_course(p_subject,NULL,false)->'lessons';
  IF p_ref IS NOT NULL THEN
    SELECT l->>'id' INTO target
    FROM jsonb_array_elements(r.payload->'lessons') l
    WHERE directory @> jsonb_build_array(jsonb_build_object('id',l->>'id'))
      AND (p_ref=l->>'id' OR p_ref='lesson-'||(l->>'id') OR EXISTS(
        SELECT 1 FROM jsonb_array_elements(r.payload->'nodes') n
        WHERE n->>'id'=p_ref AND n->>'lessonId'=l->>'id' AND public.learn_candidate_node_visible(r.payload,n->>'id',true)
      ) OR EXISTS(SELECT 1 FROM jsonb_array_elements(l->'blocks') b
        WHERE b->>'id'=p_ref AND b->>'audience'='learner' AND b->>'release'='lesson'
      ) OR EXISTS(SELECT 1 FROM jsonb_array_elements(r.payload#>'{markdownSource,study}') m
        CROSS JOIN LATERAL jsonb_array_elements(m#>'{manifest,steps}') s
        WHERE m->>'lessonId'=l->>'id' AND s->>'id'=p_ref))
    ORDER BY l->>'id' LIMIT 1;
    IF target IS NOT NULL THEN
      IF EXISTS(SELECT 1 FROM jsonb_array_elements(r.payload->'lessons') l
        CROSS JOIN LATERAL jsonb_array_elements(l->'blocks') b
        WHERE l->>'id'=target AND b->>'id'=p_ref AND b->>'audience'='learner' AND b->>'release'='lesson'
      ) OR EXISTS(SELECT 1 FROM jsonb_array_elements(r.payload#>'{markdownSource,study}') m
        CROSS JOIN LATERAL jsonb_array_elements(m#>'{manifest,steps}') s
        WHERE m->>'lessonId'=target AND s->>'id'=p_ref)
      THEN anchor:=p_ref; END IF;
    END IF;
  END IF;
  RETURN jsonb_build_object('lessonId',target,'anchor',anchor);
END $$;
REVOKE ALL ON FUNCTION public.learn_online_legacy_target(text,text) FROM PUBLIC;

COMMIT;
