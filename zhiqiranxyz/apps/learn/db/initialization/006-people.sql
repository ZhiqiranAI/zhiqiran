-- Empty-L1 initialization by DB owner only; never runtime DDL or real migration.
BEGIN;
CREATE TABLE public.learn_people_admins (
 user_id text REFERENCES public.learn_accounts(user_id), subject_id text REFERENCES public.learn_subjects(id),
 expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false, PRIMARY KEY(user_id,subject_id)
);
CREATE TABLE public.learn_people_revisions (subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id), revision bigint NOT NULL DEFAULT 0);
CREATE TABLE public.learn_class_details (class_id text PRIMARY KEY REFERENCES public.learn_classes(id), title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160));
CREATE TABLE public.learn_class_teachers (
 class_id text REFERENCES public.learn_classes(id), user_id text REFERENCES public.learn_accounts(user_id),
 expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false, PRIMARY KEY(class_id,user_id)
);
CREATE TABLE public.learn_invitations (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 class_id text REFERENCES public.learn_classes(id), duty text CHECK(duty IN ('teacher','editor','preview','people_admin','content_review','safety_review','teaching_review','artifact_review','publish')),
 recipient_id text NOT NULL, issued_by text NOT NULL REFERENCES public.learn_accounts(user_id),
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'),
 access_until timestamptz NOT NULL, invite_until timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','revoked')),
 CHECK((class_id IS NULL) <> (duty IS NULL)), CHECK(invite_until<=access_until)
);
CREATE UNIQUE INDEX learn_one_active_cohort_enrollment ON public.learn_enrollments(user_id,class_id) WHERE class_id IS NOT NULL AND active;
CREATE FUNCTION public.learn_people_allowed(p_subject text,p_actor text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_people_admins a JOIN public.learn_accounts u USING(user_id)
 WHERE a.subject_id=p_subject AND a.user_id=p_actor AND u.active AND NOT a.revoked AND a.expires_at>statement_timestamp())
$$;
-- Only called by authorized commands / recipient acceptance; never granted to Web.
CREATE FUNCTION public.learn_set_course_duty(p_subject text,p_user text,p_duty text,p_active boolean,p_until timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_duty='people_admin' THEN
  INSERT INTO public.learn_people_admins VALUES(p_user,p_subject,p_until,NOT p_active) ON CONFLICT(user_id,subject_id) DO UPDATE SET expires_at=excluded.expires_at,revoked=excluded.revoked;
  IF NOT p_active THEN UPDATE public.learn_invitations SET state='revoked' WHERE subject_id=p_subject AND issued_by=p_user AND state='pending'; END IF;
 ELSIF p_duty='editor' THEN
  INSERT INTO public.learn_course_editors VALUES(p_user,p_subject,p_until,NOT p_active) ON CONFLICT(user_id,subject_id) DO UPDATE SET expires_at=excluded.expires_at,revoked=excluded.revoked;
 ELSIF p_duty IN ('teacher','preview') THEN
  INSERT INTO public.learn_subject_grants(user_id,subject_id,surface,capability,revoked,expires_at)
   VALUES(p_user,p_subject,CASE WHEN p_duty='teacher' THEN 'teacher' ELSE 'management' END,CASE WHEN p_duty='teacher' THEN 'read' ELSE 'preview' END,NOT p_active,p_until)
   ON CONFLICT(user_id,subject_id,surface,capability) DO UPDATE SET expires_at=excluded.expires_at,revoked=excluded.revoked;
  IF p_duty='teacher' THEN
   UPDATE public.learn_class_teachers SET revoked=true WHERE user_id=p_user AND (NOT p_active OR expires_at>p_until) AND class_id IN(SELECT id FROM public.learn_classes WHERE subject_id=p_subject);
  END IF;
 ELSIF p_duty IN ('content_review','safety_review','teaching_review','artifact_review','publish') THEN
  INSERT INTO public.learn_publish_grants(user_id,subject_id,capability,expires_at,revoked) VALUES(p_user,p_subject,p_duty,p_until,NOT p_active)
   ON CONFLICT(user_id,subject_id,capability) DO UPDATE SET expires_at=excluded.expires_at,revoked=excluded.revoked;
 ELSE RAISE EXCEPTION 'INVALID_DUTY' USING ERRCODE='22023'; END IF;
 UPDATE public.learn_invitations SET state='revoked' WHERE subject_id=p_subject AND recipient_id=p_user AND duty=p_duty AND state='pending';
END $$;
CREATE FUNCTION public.learn_people_command(p jsonb,p_id text,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); subject text:=p->>'subjectId'; action text:=p->>'action';
 cls public.learn_classes; target text:=p->>'userId'; expiry timestamptz:=(p->>'accessUntil')::timestamptz; rev bigint; v_active boolean:=(p->>'active')::boolean;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT public.learn_people_allowed(subject,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 -- Serialize every command, including invitation acceptance, on the course row.
 PERFORM 1 FROM public.learn_subjects WHERE id=subject FOR UPDATE;
 INSERT INTO public.learn_people_revisions VALUES(subject,0) ON CONFLICT DO NOTHING;
 SELECT revision INTO rev FROM public.learn_people_revisions WHERE subject_id=subject;
 IF (p->>'expectedRevision')::bigint IS DISTINCT FROM rev THEN RAISE EXCEPTION 'STALE_PEOPLE' USING ERRCODE='23505'; END IF;
 IF action NOT IN('create_class','class_policy','invite','revoke_invite','member','duty','class_teacher') OR action IS NULL THEN RAISE EXCEPTION 'INVALID_PEOPLE' USING ERRCODE='22023'; END IF;
 IF action<>'revoke_invite' AND expiry IS NULL THEN RAISE EXCEPTION 'INVALID_EXPIRY' USING ERRCODE='22023'; END IF;
 IF action IN('create_class','invite') OR v_active=true THEN
  IF expiry<=statement_timestamp() THEN RAISE EXCEPTION 'EXPIRED_GRANT' USING ERRCODE='22023'; END IF;
 END IF;
 IF p ? 'classId' AND action<>'create_class' THEN
  SELECT * INTO cls FROM public.learn_classes WHERE id=p->>'classId' AND subject_id=subject FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CLASS_SCOPE' USING ERRCODE='42501'; END IF;
 END IF;
 IF action='create_class' THEN
  IF p->>'classId' IS NULL OR p->>'offeringId' IS NULL OR coalesce(length(p->>'title'),0) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'INVALID_CLASS' USING ERRCODE='22023'; END IF;
  INSERT INTO public.learn_offerings VALUES(p->>'offeringId',subject,'offline_cohort') ON CONFLICT DO NOTHING;
  INSERT INTO public.learn_classes(id,subject_id,offering_id,access_until) VALUES(p->>'classId',subject,p->>'offeringId',expiry);
  INSERT INTO public.learn_class_details VALUES(p->>'classId',p->>'title');
 ELSIF action='class_policy' THEN
  IF cls.id IS NULL OR p->>'state' NOT IN('active','archived') OR NOT p ? 'alumniAccess' THEN RAISE EXCEPTION 'INVALID_POLICY' USING ERRCODE='22023'; END IF;
  UPDATE public.learn_classes SET state=p->>'state',alumni_access_enabled=(p->>'alumniAccess')::boolean,access_until=expiry WHERE id=cls.id;
  -- Tightening retires pending invitations permanently, even if policy restored.
  IF expiry<cls.access_until OR (p->>'state'='archived' AND (p->>'alumniAccess')::boolean=false) THEN
   UPDATE public.learn_invitations SET state='revoked' WHERE class_id=cls.id AND state='pending';
  END IF;
 ELSIF action='invite' THEN
  IF ((p->>'classId') IS NULL)=((p->>'duty') IS NULL) OR p->>'recipientId' IS NULL OR p->>'recipientId'=actor OR
    p_hash IS NULL OR p_id IS NULL OR (p->>'inviteUntil')::timestamptz<=statement_timestamp() OR p->>'inviteUntil' IS NULL THEN RAISE EXCEPTION 'INVALID_INVITE' USING ERRCODE='22023'; END IF;
  IF cls.id IS NOT NULL AND (cls.state<>'active' OR expiry>cls.access_until) THEN RAISE EXCEPTION 'CLASS_CLOSED' USING ERRCODE='42501'; END IF;
  INSERT INTO public.learn_invitations(id,subject_id,class_id,duty,recipient_id,issued_by,token_hash,access_until,invite_until)
   VALUES(p_id,subject,p->>'classId',p->>'duty',p->>'recipientId',actor,p_hash,expiry,(p->>'inviteUntil')::timestamptz);
 ELSIF action='revoke_invite' THEN
  UPDATE public.learn_invitations SET state='revoked' WHERE id=p->>'invitationId' AND subject_id=subject AND state='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'INVITE_SCOPE' USING ERRCODE='42501'; END IF;
 ELSIF action='duty' THEN
  IF v_active IS NULL OR (target=actor AND v_active) THEN RAISE EXCEPTION 'INVALID_DUTY' USING ERRCODE='42501'; END IF;
  IF v_active AND NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=target AND active) THEN RAISE EXCEPTION 'INACTIVE_ACCOUNT' USING ERRCODE='42501'; END IF;
  PERFORM public.learn_set_course_duty(subject,target,p->>'duty',v_active,expiry);
 ELSIF action='member' THEN
  IF cls.id IS NULL OR v_active IS NULL OR NOT EXISTS(SELECT 1 FROM public.learn_memberships WHERE class_id=cls.id AND user_id=target) THEN RAISE EXCEPTION 'MEMBER_SCOPE' USING ERRCODE='42501'; END IF;
  IF v_active AND (expiry>cls.access_until OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=target AND active)) THEN RAISE EXCEPTION 'MEMBER_SCOPE' USING ERRCODE='42501'; END IF;
  UPDATE public.learn_memberships SET active=(p->>'active')::boolean,access_until=expiry WHERE class_id=cls.id AND user_id=target;
  UPDATE public.learn_enrollments SET active=false WHERE class_id=cls.id AND user_id=target;
  UPDATE public.learn_enrollments SET active=v_active,valid_until=expiry WHERE id=(SELECT e.id FROM public.learn_enrollments e WHERE e.class_id=cls.id AND e.user_id=target ORDER BY e.valid_from DESC,e.id DESC LIMIT 1);
  UPDATE public.learn_invitations SET state='revoked' WHERE class_id=cls.id AND recipient_id=target AND state='pending';
 ELSIF action='class_teacher' THEN
  IF cls.id IS NULL OR v_active IS NULL THEN RAISE EXCEPTION 'CLASS_SCOPE' USING ERRCODE='42501'; END IF;
  IF v_active AND (expiry>cls.access_until OR NOT EXISTS(SELECT 1 FROM public.learn_subject_grants g JOIN public.learn_accounts a USING(user_id) WHERE g.user_id=target AND g.subject_id=subject AND g.surface='teacher' AND g.capability='read' AND NOT g.revoked AND g.expires_at>=expiry AND a.active)) THEN RAISE EXCEPTION 'TEACHER_SCOPE' USING ERRCODE='42501'; END IF;
  INSERT INTO public.learn_class_teachers VALUES(cls.id,target,expiry,NOT v_active) ON CONFLICT(class_id,user_id) DO UPDATE SET expires_at=excluded.expires_at,revoked=excluded.revoked;
 END IF;
 UPDATE public.learn_people_revisions SET revision=revision+1 WHERE subject_id=subject RETURNING revision INTO rev;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'people.'||action,subject);
 RETURN jsonb_build_object('revision',rev,'invitationId',CASE WHEN action='invite' THEN p_id ELSE NULL END);
END $$;
CREATE FUNCTION public.learn_invitation(p_hash text,p_accept boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); inv public.learn_invitations; cls public.learn_classes; title text; class_title text;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' OR actor IS NULL OR actor='' THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO inv FROM public.learn_invitations WHERE token_hash=p_hash;
 IF NOT FOUND OR inv.recipient_id<>actor THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.learn_subjects WHERE id=inv.subject_id FOR UPDATE;
 SELECT * INTO inv FROM public.learn_invitations WHERE token_hash=p_hash FOR UPDATE;
 IF inv.state='revoked' OR inv.invite_until<=statement_timestamp() OR inv.access_until<=statement_timestamp() OR
 EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND NOT active) OR
 (inv.state='pending' AND NOT public.learn_people_allowed(inv.subject_id,inv.issued_by)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF inv.class_id IS NOT NULL THEN
  SELECT * INTO cls FROM public.learn_classes WHERE id=inv.class_id AND subject_id=inv.subject_id;
  IF NOT FOUND OR (inv.state='pending' AND (cls.state<>'active' OR cls.access_until<inv.access_until)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT coalesce(d.title,c.id) INTO class_title FROM public.learn_classes c LEFT JOIN public.learn_class_details d ON d.class_id=c.id WHERE c.id=inv.class_id;
 END IF;
 IF p_accept AND inv.state='pending' THEN
  -- Minimal local projection of the verified SSO identity, never central registration.
  INSERT INTO public.learn_accounts(user_id) VALUES(actor) ON CONFLICT DO NOTHING;
  IF inv.class_id IS NOT NULL THEN
   INSERT INTO public.learn_memberships VALUES(inv.class_id,actor,true,inv.access_until) ON CONFLICT(class_id,user_id) DO UPDATE SET active=true,access_until=excluded.access_until;
   -- A fresh explicit invitation retires previous cohort entitlements. Self-paced untouched.
   UPDATE public.learn_enrollments SET active=false WHERE user_id=actor AND class_id=inv.class_id;
   INSERT INTO public.learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until)
    VALUES('invite-'||inv.id,actor,inv.subject_id,cls.offering_id,'offline_cohort',cls.id,inv.access_until);
  ELSE
   PERFORM public.learn_set_course_duty(inv.subject_id,actor,inv.duty,true,inv.access_until);
  END IF;
  UPDATE public.learn_invitations SET state='accepted' WHERE id=inv.id;
  INSERT INTO public.learn_people_revisions VALUES(inv.subject_id,1) ON CONFLICT(subject_id) DO UPDATE SET revision=learn_people_revisions.revision+1;
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'people.invitation.accept',inv.id);
  inv.state:='accepted';
 END IF;
 SELECT s.title INTO title FROM public.learn_subjects s WHERE id=inv.subject_id;
 RETURN jsonb_build_object('subjectTitle',title,'classTitle',class_title,'duty',inv.duty,'accessUntil',inv.access_until,'inviteUntil',inv.invite_until,'state',inv.state);
END $$;
CREATE FUNCTION public.learn_people_index() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT EXISTS(SELECT 1 FROM public.learn_subjects s WHERE public.learn_people_allowed(s.id,actor)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('subjects',coalesce(jsonb_agg(jsonb_build_object(
 'id',s.id,'title',s.title,'revision',coalesce(r.revision,0),
 'classes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',coalesce(d.title,c.id),'offeringId',c.offering_id,'state',c.state,'alumniAccess',c.alumni_access_enabled,'accessUntil',c.access_until,
  'members',(SELECT coalesce(jsonb_agg(jsonb_build_object('userId',m.user_id,'active',m.active,'accessUntil',m.access_until) ORDER BY m.user_id),'[]') FROM public.learn_memberships m WHERE m.class_id=c.id),
  'teachers',(SELECT coalesce(jsonb_agg(jsonb_build_object('userId',t.user_id,'active',NOT t.revoked,'accessUntil',t.expires_at) ORDER BY t.user_id),'[]') FROM public.learn_class_teachers t WHERE t.class_id=c.id)) ORDER BY c.id),'[]') FROM public.learn_classes c LEFT JOIN public.learn_class_details d ON d.class_id=c.id WHERE c.subject_id=s.id),
 'duties',(SELECT coalesce(jsonb_agg(jsonb_build_object('userId',g.user_id,'duty',g.duty,'active',NOT g.revoked,'accessUntil',g.expires_at) ORDER BY g.user_id,g.duty),'[]') FROM (
  SELECT user_id,'people_admin' duty,revoked,expires_at FROM public.learn_people_admins WHERE subject_id=s.id
  UNION ALL SELECT user_id,'editor',revoked,expires_at FROM public.learn_course_editors WHERE subject_id=s.id
  UNION ALL SELECT user_id,CASE WHEN surface='teacher' THEN 'teacher' ELSE 'preview' END,revoked,expires_at FROM public.learn_subject_grants WHERE subject_id=s.id AND ((surface='teacher' AND capability='read') OR (surface='management' AND capability='preview'))
  UNION ALL SELECT user_id,capability,revoked,expires_at FROM public.learn_publish_grants WHERE subject_id=s.id) g),
 'invitations',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.id,'recipientId',i.recipient_id,'classId',i.class_id,'duty',i.duty,'state',CASE WHEN i.state='pending' AND i.invite_until<=statement_timestamp() THEN 'expired' ELSE i.state END,'accessUntil',i.access_until,'inviteUntil',i.invite_until) ORDER BY i.id),'[]') FROM public.learn_invitations i WHERE i.subject_id=s.id)
 ) ORDER BY s.id),'[]')) INTO result FROM public.learn_subjects s LEFT JOIN public.learn_people_revisions r ON r.subject_id=s.id WHERE public.learn_people_allowed(s.id,actor);
 RETURN result;
END $$;
-- Class-scoped teacher operations must pass BOTH this check and their course role.
CREATE FUNCTION public.learn_class_teacher_allowed(p_class text,p_actor text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_class_teachers t JOIN public.learn_classes c ON c.id=t.class_id JOIN public.learn_accounts a ON a.user_id=t.user_id JOIN public.learn_subject_grants g ON g.user_id=t.user_id AND g.subject_id=c.subject_id
 WHERE t.class_id=p_class AND t.user_id=p_actor AND a.active AND NOT t.revoked AND t.expires_at>statement_timestamp() AND c.state='active' AND c.access_until>statement_timestamp() AND g.surface='teacher' AND g.capability='read' AND NOT g.revoked AND g.expires_at>statement_timestamp())
$$;
CREATE FUNCTION public.learn_my_classes() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); result jsonb;
BEGIN
 IF current_setting('learn.surface',true) NOT IN('learner','teacher') OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('learner',CASE WHEN current_setting('learn.surface',true)='learner' THEN
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'subjectId',c.subject_id,'title',coalesce(d.title,c.id),'enrollmentId',e.id,'sessions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',coalesce(sd.title,x.id)) ORDER BY x.id),'[]') FROM public.learn_sessions x LEFT JOIN public.learn_session_details sd ON sd.session_id=x.id WHERE x.class_id=c.id AND x.opened),'accessUntil',least(c.access_until,m.access_until,e.valid_until)) ORDER BY c.id),'[]')
   FROM public.learn_enrollments e JOIN public.learn_classes c ON c.id=e.class_id JOIN public.learn_memberships m ON m.class_id=c.id AND m.user_id=e.user_id LEFT JOIN public.learn_class_details d ON d.class_id=c.id
   WHERE e.user_id=actor AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp() AND c.access_until>statement_timestamp() AND (c.state='active' OR c.alumni_access_enabled)) ELSE '[]'::jsonb END,
 'teacher',CASE WHEN current_setting('learn.surface',true)='teacher' THEN
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'subjectId',c.subject_id,'title',coalesce(d.title,c.id),'accessUntil',least(c.access_until,t.expires_at,g.expires_at)) ORDER BY c.id),'[]')
   FROM public.learn_class_teachers t JOIN public.learn_classes c ON c.id=t.class_id LEFT JOIN public.learn_class_details d ON d.class_id=c.id JOIN public.learn_subject_grants g ON g.user_id=t.user_id AND g.subject_id=c.subject_id AND g.surface='teacher' AND g.capability='read'
   WHERE public.learn_class_teacher_allowed(c.id,actor) AND t.user_id=actor) ELSE '[]'::jsonb END) INTO result;
 RETURN result;
END $$;
DO $$ DECLARE t text; f record; BEGIN
 FOREACH t IN ARRAY ARRAY['learn_people_admins','learn_people_revisions','learn_class_details','learn_class_teachers','learn_invitations'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t); EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);
 END LOOP;
 FOR f IN SELECT oid::regprocedure signature FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN('learn_people_allowed','learn_set_course_duty','learn_people_command','learn_invitation','learn_people_index','learn_class_teacher_allowed','learn_my_classes') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.signature);
 END LOOP;
END $$;
COMMIT;
