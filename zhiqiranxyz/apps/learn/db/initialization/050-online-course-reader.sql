-- Forward-only. The reader projects the current formal publication; it cannot
-- create an offering, enroll an account, review a candidate or publish content.
BEGIN;

CREATE FUNCTION public.learn_reader_release(p_subject text)
RETURNS TABLE(payload jsonb, digest text, offering_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT cc.payload, cc.content_digest, o.id
  FROM public.learn_subjects s
  JOIN public.learn_current_courses cc ON cc.subject_id=s.id AND cc.content_digest=s.current_digest
  JOIN public.learn_course_publications p ON p.subject_id=s.id AND p.site_state='formal'
    AND p.release_scope='L2-self-paced-online'
  JOIN public.learn_publish_candidates c ON c.id=p.candidate_id AND c.subject_id=s.id
    AND c.state='published' AND c.candidate_digest=cc.content_digest AND c.publish_nonce=p.publish_nonce
    AND c.plan->>'target'='formal' AND c.plan->>'releaseScope'=p.release_scope
  JOIN public.learn_offerings o ON o.id=cc.payload#>>'{markdownSource,offeringId}'
    AND o.subject_id=s.id AND o.mode='self_paced_online' AND c.plan->'offeringIds'?o.id
  WHERE s.id=p_subject AND public.learn_first_batch_subject(s.id)
    AND public.learn_first_batch_offering(o.id,NULL)
    AND public.learn_publish_formal_admitted(c)
    AND cc.payload#>'{subject,deliveryModes}'?'self_paced'
    AND cc.payload#>>'{subject,distributionScope}' IS NULL
    AND NOT EXISTS(SELECT 1 FROM public.learn_controlled_courses WHERE subject_id=s.id)
    AND (
      cc.payload#>>'{subject,contentStatus}'='authored'
      OR (cc.payload#>>'{subject,contentStatus}'='synthetic' AND NOT public.learn_first_batch_enforced())
    )
$$;

-- Keep authenticated legacy reads for this course tied to its current release
-- and offering too. The old trial route still uses its existing trial grants.
CREATE FUNCTION public.learn_reader_legacy_allowed(p_subject text,p_context jsonb)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.learn_current_courses c WHERE c.subject_id=p_subject AND c.payload?'markdownSource'
  ) OR EXISTS (
    SELECT 1 FROM public.learn_course_publications p JOIN public.learn_current_courses cc USING(subject_id)
    JOIN public.learn_publish_candidates c ON c.id=p.candidate_id AND c.subject_id=p.subject_id
      AND c.candidate_digest=cc.content_digest AND c.publish_nonce=p.publish_nonce
    WHERE p.subject_id=p_subject AND p.site_state='trial' AND c.state='published'
  ) OR EXISTS (
    SELECT 1 FROM public.learn_reader_release(p_subject) r
    JOIN public.learn_enrollments e ON e.subject_id=p_subject AND e.offering_id=r.offering_id
    WHERE e.id=p_context->>'enrollmentId' AND e.user_id=current_setting('learn.actor_id',true)
  )
$$;

CREATE OR REPLACE FUNCTION public.learn_read_current_course_before_controlled(p_subject text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_first_batch_assert(public.learn_first_batch_context(p_subject,p_context));
  IF NOT public.learn_reader_legacy_allowed(p_subject,p_context) OR (
    EXISTS (SELECT 1 FROM public.learn_course_publications WHERE subject_id=p_subject AND site_state='trial')
    AND NOT EXISTS (
      SELECT 1 FROM public.learn_subject_grants
      WHERE user_id=current_setting('learn.actor_id',true) AND subject_id=p_subject
        AND surface=current_setting('learn.surface',true) AND capability='trial_access'
        AND NOT revoked AND expires_at>statement_timestamp()
    )
  ) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  RETURN public.learn_read_current_course_base(p_subject,p_context);
END $$;

CREATE OR REPLACE FUNCTION public.learn_resolve_access(p_kind text,p_resource text,p_action text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE subject text;
BEGIN
  IF p_context->>'kind'='cohort' OR current_setting('learn.surface',true) IN ('teacher','projection') THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF p_kind='content' THEN SELECT subject_id INTO subject FROM public.learn_content_items WHERE id=p_resource;
  ELSIF p_kind='object' THEN SELECT subject_id INTO subject FROM public.learn_assets WHERE id=p_resource;
  END IF;
  IF subject IS NOT NULL AND (
    NOT coalesce(public.learn_controlled_allowed(subject),false)
    OR (current_setting('learn.surface',true)='learner' AND NOT public.learn_reader_legacy_allowed(subject,p_context))
  ) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  RETURN public.learn_resolve_access_before_controlled(p_kind,p_resource,p_action,p_context);
END $$;

-- A live, visible learner binding is required even for public reading.
CREATE FUNCTION public.learn_reader_bindings(p_subject text,p_lesson text,p_offering text,p_payload jsonb)
RETURNS SETOF public.learn_access_bindings LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
  WITH RECURSIVE live(id) AS (
    SELECT id FROM public.learn_nodes WHERE subject_id=p_subject AND parent_id IS NULL AND NOT hidden
    UNION ALL
    SELECT n.id FROM public.learn_nodes n JOIN live ON n.parent_id=live.id WHERE n.subject_id=p_subject AND NOT n.hidden
  )
  SELECT b.* FROM public.learn_access_bindings b JOIN live ON live.id=b.node_id
  WHERE b.subject_id=p_subject AND b.lesson_id=p_lesson AND b.offering_id=p_offering
    AND b.site_state='published' AND b.delivery_mode='self_paced_online' AND b.audience='learner'
    AND b.access_scope='learner_delivery' AND b.release_mode='self_paced_prerequisite'
    AND b.personal_condition='[]' AND public.learn_candidate_node_visible(p_payload,b.node_id,true)
    AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'nodes') n
      WHERE n->>'id'=b.node_id AND n->>'lessonId'=p_lesson)
$$;

CREATE FUNCTION public.learn_read_online_course(p_subject text,p_lesson text,p_media boolean)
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
      IF m.state='validated' AND approved_manifest?'video' AND m.manifest=approved_manifest
        AND m.manifest_digest=encode(sha256(convert_to(m.manifest::text||m.source_digest||m.revision::text,'UTF8')),'hex')
        AND EXISTS(SELECT 1 FROM public.learn_reader_bindings(p_subject,p_lesson,r.offering_id,r.payload) b
          JOIN public.learn_content_items i ON i.id=b.content_id
          WHERE i.id=m.manifest#>>'{video,blockId}' AND i.site_state='published' AND NOT i.deleted
            AND i.classification='learner' AND b.purpose='read')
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

REVOKE ALL ON FUNCTION public.learn_reader_release(text),public.learn_reader_legacy_allowed(text,jsonb),
  public.learn_reader_bindings(text,text,text,jsonb),public.learn_read_online_course(text,text,boolean) FROM PUBLIC;
COMMIT;
