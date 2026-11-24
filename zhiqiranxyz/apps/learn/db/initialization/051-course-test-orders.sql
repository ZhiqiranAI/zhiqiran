-- Forward-only. This slice can create test orders but cannot settle payments
-- or grant access. Real runtime cannot use the sales/order RPCs.
BEGIN;

CREATE TABLE public.learn_course_sales (
  subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id),
  amount_minor integer NOT NULL CHECK(amount_minor > 0),
  currency text NOT NULL CHECK(currency='CNY'),
  listed boolean NOT NULL,
  revision integer NOT NULL CHECK(revision > 0)
);

CREATE TABLE public.learn_course_orders (
  order_no uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES public.learn_accounts(user_id),
  subject_id text NOT NULL REFERENCES public.learn_subjects(id),
  offering_id text NOT NULL,
  title text NOT NULL,
  amount_minor integer NOT NULL CHECK(amount_minor > 0),
  currency text NOT NULL CHECK(currency='CNY'),
  environment text NOT NULL CHECK(environment='test'),
  channel text NOT NULL CHECK(channel='alipay_mock'),
  status text NOT NULL CHECK(status='pending_payment'),
  return_path text NOT NULL,
  protected_lessons jsonb NOT NULL CHECK(jsonb_typeof(protected_lessons)='array'),
  quote text NOT NULL CHECK(quote ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  FOREIGN KEY(offering_id, subject_id) REFERENCES public.learn_offerings(id, subject_id)
);
CREATE UNIQUE INDEX learn_course_order_pending_scope
  ON public.learn_course_orders(user_id,offering_id,return_path,quote)
  WHERE status='pending_payment';
CREATE INDEX learn_course_order_owner ON public.learn_course_orders(user_id,created_at DESC,order_no DESC);

ALTER TABLE public.learn_course_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_course_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_course_sales,public.learn_course_orders FROM PUBLIC;

CREATE FUNCTION public.learn_test_order_actor(p_surface text) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=nullif(current_setting('learn.actor_id',true),'');
BEGIN
  IF current_setting('learn.runtime_mode',true) IS DISTINCT FROM 'fixture'
    OR public.learn_first_batch_enforced()
    OR current_setting('learn.surface',true) IS DISTINCT FROM p_surface
    OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active)
  THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  PERFORM public.learn_assert_actor();
  RETURN actor;
END $$;

-- Sale settings use the existing course editor scope and its own revision.
CREATE FUNCTION public.learn_manage_course_sale(
  p_subject text,p_revision integer,p_amount integer,p_listed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('management');
  sale public.learn_course_sales; release record;
BEGIN
  IF NOT coalesce(public.learn_publish_capability(p_subject,'prepare'),false)
    THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  IF p_revision IS NOT NULL THEN
    IF p_amount IS NULL OR p_amount<=0 OR p_listed IS NULL
      THEN RAISE EXCEPTION 'INVALID_SALE' USING ERRCODE='22023'; END IF;
    PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  END IF;
  SELECT * INTO sale FROM public.learn_course_sales WHERE subject_id=p_subject;
  IF p_revision IS NOT NULL THEN
    IF p_revision IS DISTINCT FROM coalesce(sale.revision,0)
      THEN RAISE EXCEPTION 'SALE_CHANGED' USING ERRCODE='23505'; END IF;
    IF p_listed THEN
      SELECT * INTO release FROM public.learn_reader_release(p_subject);
      IF NOT FOUND OR NOT coalesce(release.payload#>>'{markdownSource,access}' IN ('paid','mixed'),false)
        THEN RAISE EXCEPTION 'COURSE_NOT_SELLABLE' USING ERRCODE='23514'; END IF;
    END IF;
    INSERT INTO public.learn_course_sales VALUES(p_subject,p_amount,'CNY',p_listed,p_revision+1)
    ON CONFLICT(subject_id) DO UPDATE SET amount_minor=EXCLUDED.amount_minor,
      listed=EXCLUDED.listed,revision=EXCLUDED.revision
    RETURNING * INTO sale;
    INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
      VALUES(actor,'course.test_sale.configure',p_subject);
  END IF;
  RETURN jsonb_build_object('amountMinor',sale.amount_minor,'currency','CNY',
    'listed',coalesce(sale.listed,false),'revision',coalesce(sale.revision,0));
END $$;

CREATE FUNCTION public.learn_course_checkout(p_subject text,p_lesson text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE outline jsonb; release record; sale public.learn_course_sales;
  paid jsonb; path text; result jsonb;
BEGIN
  PERFORM public.learn_test_order_actor('learner');
  IF p_subject IS NULL OR p_subject !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$'
    OR (p_lesson IS NOT NULL AND p_lesson !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$')
    THEN RETURN '{"state":"unavailable"}'; END IF;
  SELECT * INTO release FROM public.learn_reader_release(p_subject);
  IF NOT FOUND THEN RETURN '{"state":"unavailable"}'; END IF;
  outline:=public.learn_read_online_course(p_subject,NULL,false);
  IF outline->>'state' IS DISTINCT FROM 'ready' THEN RETURN '{"state":"unavailable"}'; END IF;

  path:='/courses/'||p_subject;
  IF p_lesson IS NOT NULL THEN
    IF NOT (outline->'lessons' @> jsonb_build_array(jsonb_build_object('id',p_lesson)))
      THEN RETURN '{"state":"unavailable"}'; END IF;
    path:=path||'/lessons/'||p_lesson;
  END IF;
  IF outline->>'entitled'='true' THEN RETURN jsonb_build_object('state','entitled','returnPath',path); END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',l->>'id','title',l->>'title') ORDER BY pos),'[]')
    INTO paid FROM jsonb_array_elements(outline->'lessons') WITH ORDINALITY e(l,pos) WHERE l->>'free'='false';
  result:=jsonb_build_object('title',outline->>'title','returnPath',path);
  SELECT * INTO sale FROM public.learn_course_sales WHERE subject_id=p_subject AND listed;
  IF NOT FOUND OR paid='[]' OR (p_lesson IS NOT NULL AND NOT (paid @> jsonb_build_array(jsonb_build_object('id',p_lesson))))
    THEN RETURN result||'{"state":"off_sale"}'; END IF;
  RETURN result||jsonb_build_object('state','available','offeringId',release.offering_id,
    'amountMinor',sale.amount_minor,'currency',sale.currency,'protectedLessons',paid,
    'quote',public.learn_publish_hash(jsonb_build_array(release.digest,release.offering_id,sale.revision,
      sale.amount_minor,sale.currency,paid)));
END $$;

CREATE FUNCTION public.learn_course_order_view(o public.learn_course_orders) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object('orderNo',o.order_no,'courseId',o.subject_id,'offeringId',o.offering_id,
    'title',o.title,'amountMinor',o.amount_minor,'currency',o.currency,'channel',o.channel,
    'environment',o.environment,'status',o.status,'returnPath',o.return_path,
    'protectedLessons',o.protected_lessons,'createdAt',o.created_at)
$$;

CREATE FUNCTION public.learn_create_course_order(p_subject text,p_lesson text,p_quote text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('learner');
  checkout jsonb; o public.learn_course_orders;
BEGIN
  -- Serialize administration and publication changes with order placement.
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  PERFORM 1 FROM public.learn_course_sales WHERE subject_id=p_subject FOR SHARE;
  checkout:=public.learn_course_checkout(p_subject,p_lesson);
  IF checkout->>'state' IS DISTINCT FROM 'available' THEN RETURN checkout; END IF;
  IF checkout->>'quote' IS DISTINCT FROM p_quote THEN RETURN '{"state":"quote_changed"}'; END IF;

  INSERT INTO public.learn_course_orders(user_id,subject_id,offering_id,title,amount_minor,currency,
    environment,channel,status,return_path,protected_lessons,quote)
  VALUES(actor,p_subject,checkout->>'offeringId',checkout->>'title',(checkout->>'amountMinor')::integer,
    checkout->>'currency','test','alipay_mock','pending_payment',checkout->>'returnPath',checkout->'protectedLessons',p_quote)
  ON CONFLICT(user_id,offering_id,return_path,quote) WHERE status='pending_payment' DO NOTHING
  RETURNING * INTO o;
  IF NOT FOUND THEN
    SELECT * INTO STRICT o FROM public.learn_course_orders WHERE user_id=actor AND offering_id=checkout->>'offeringId'
      AND return_path=checkout->>'returnPath' AND quote=p_quote AND status='pending_payment';
  ELSE
    INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'course.test_order.create',o.order_no::text);
  END IF;
  RETURN jsonb_build_object('state','ordered','order',public.learn_course_order_view(o));
END $$;

CREATE FUNCTION public.learn_my_course_orders(p_order uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('learner'); result jsonb;
BEGIN
  IF p_order IS NOT NULL THEN
    SELECT public.learn_course_order_view(o) INTO result
      FROM public.learn_course_orders o WHERE o.order_no=p_order AND o.user_id=actor;
    RETURN result;
  END IF;
  RETURN (SELECT coalesce(jsonb_agg(public.learn_course_order_view(recent) ORDER BY created_at DESC,order_no DESC),'[]')
    FROM (SELECT o.* FROM public.learn_course_orders o WHERE o.user_id=actor ORDER BY created_at DESC,order_no DESC LIMIT 50) recent);
END $$;

REVOKE ALL ON FUNCTION public.learn_test_order_actor(text),public.learn_manage_course_sale(text,integer,integer,boolean),
  public.learn_course_checkout(text,text),public.learn_course_order_view(public.learn_course_orders),
  public.learn_create_course_order(text,text,text),public.learn_my_course_orders(uuid) FROM PUBLIC;
COMMIT;
