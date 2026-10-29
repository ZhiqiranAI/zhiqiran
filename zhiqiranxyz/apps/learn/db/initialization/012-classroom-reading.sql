-- Read-only teacher-to-learner projection scope. Never grants enrollment or file delivery.
BEGIN;
CREATE FUNCTION public.learn_projection_scope(p_class text,p_session text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; actor text:=current_setting('learn.actor_id',true);
BEGIN
 IF current_setting('learn.surface',true) NOT IN('teacher','projection') OR NOT public.learn_class_teacher_allowed(p_class,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT jsonb_build_object('subjectId',c.subject_id,'classId',c.id,'classTitle',coalesce(cd.title,c.id),'sessionId',s.id,'sessionTitle',coalesce(sd.title,s.id),'lessonId',s.lesson_id) INTO result FROM public.learn_classes c JOIN public.learn_sessions s ON s.class_id=c.id AND s.id=p_session LEFT JOIN public.learn_class_details cd ON cd.class_id=c.id LEFT JOIN public.learn_session_details sd ON sd.session_id=s.id WHERE c.id=p_class AND s.opened;
 IF result IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.learn_projection_scope(text,text) FROM PUBLIC;
COMMIT;
