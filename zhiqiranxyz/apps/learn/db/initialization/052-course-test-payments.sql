-- Forward-only settlement for test orders. No production channel or payment endpoint.
BEGIN;

ALTER TABLE public.learn_course_orders DROP CONSTRAINT learn_course_orders_status_check;
ALTER TABLE public.learn_course_orders ADD CONSTRAINT learn_course_orders_status_check
  CHECK(status IN ('pending_payment','paid'));

-- Independent simulator receipt. It survives an interrupted order settlement.
CREATE TABLE public.learn_alipay_mock_results (
  order_no uuid PRIMARY KEY REFERENCES public.learn_course_orders(order_no),
  transaction_no text NOT NULL UNIQUE DEFAULT ('sim_'||gen_random_uuid()::text)
    CHECK(transaction_no ~ '^sim_[a-f0-9-]{36}$'),
  amount_minor integer NOT NULL CHECK(amount_minor > 0),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  status text NOT NULL CHECK(status IN ('pending','succeeded')),
  recorded_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

-- One accepted settlement and one enrollment grant source per order. The
-- existing enrollment remains the account's learning identity. Preserve its
-- prior grant fields for source-specific reconciliation in F16-03.
CREATE TABLE public.learn_course_payments (
  order_no uuid PRIMARY KEY REFERENCES public.learn_course_orders(order_no),
  transaction_no text NOT NULL UNIQUE CHECK(transaction_no ~ '^sim_[a-f0-9-]{36}$'),
  environment text NOT NULL CHECK(environment='test'),
  channel text NOT NULL CHECK(channel='alipay_mock'),
  merchant_id text NOT NULL CHECK(merchant_id='learn-fixture-alipay'),
  amount_minor integer NOT NULL CHECK(amount_minor > 0),
  currency text NOT NULL CHECK(currency='CNY'),
  paid_at timestamptz NOT NULL,
  enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id),
  prior_enrollment jsonb,
  grant_valid_from timestamptz NOT NULL,
  grant_valid_until timestamptz NOT NULL CHECK(grant_valid_until > grant_valid_from)
);
ALTER TABLE public.learn_alipay_mock_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_course_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_alipay_mock_results,public.learn_course_payments FROM PUBLIC;

CREATE FUNCTION public.learn_alipay_mock_receipt(r public.learn_alipay_mock_results) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object(
    'merchantOrderNo',r.order_no,'transactionNo',r.transaction_no,'merchantId','learn-fixture-alipay',
    'amountMinor',r.amount_minor,'currency',r.currency,'status',r.status,'simulated',true
  )
$$;

CREATE FUNCTION public.learn_simulate_alipay_payment(p_order uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('learner');
  o public.learn_course_orders; r public.learn_alipay_mock_results;
BEGIN
  SELECT * INTO o FROM public.learn_course_orders
    WHERE order_no=p_order AND user_id=actor AND environment='test' AND channel='alipay_mock' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO r FROM public.learn_alipay_mock_results WHERE order_no=p_order;
  IF NOT FOUND AND o.status='pending_payment' THEN
    INSERT INTO public.learn_alipay_mock_results(order_no,amount_minor,currency,status)
      VALUES(o.order_no,o.amount_minor,o.currency,'succeeded')
      ON CONFLICT(order_no) DO NOTHING RETURNING * INTO r;
    IF NOT FOUND THEN
      SELECT * INTO STRICT r FROM public.learn_alipay_mock_results WHERE order_no=p_order;
    END IF;
  END IF;
  IF r.order_no IS NULL THEN RETURN NULL; END IF;
  RETURN public.learn_alipay_mock_receipt(r);
END $$;

CREATE FUNCTION public.learn_settle_test_course_order(p_order uuid,p_receipt jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('learner');
  o public.learn_course_orders; r public.learn_alipay_mock_results;
  e public.learn_enrollments; prior jsonb;
  paid_at timestamptz:=statement_timestamp();
  grant_until timestamptz:='infinity';
BEGIN
  SELECT * INTO o FROM public.learn_course_orders
    WHERE order_no=p_order AND user_id=actor AND environment='test' AND channel='alipay_mock' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF o.status='paid' THEN RETURN public.learn_course_order_view(o); END IF;

  SELECT * INTO r FROM public.learn_alipay_mock_results WHERE order_no=p_order FOR SHARE;
  -- Verify provider provenance and the original order snapshot again inside the
  -- write transaction. A client or fabricated result cannot create a grant.
  IF NOT FOUND OR r.status<>'succeeded' OR r.amount_minor<>o.amount_minor OR r.currency<>o.currency
    OR public.learn_alipay_mock_receipt(r) IS DISTINCT FROM p_receipt
    THEN RAISE EXCEPTION 'INVALID_PAYMENT_RECEIPT' USING ERRCODE='23514'; END IF;

  -- Follow the existing self enrollment lock order and preserve the enrollment ID.
  PERFORM 1 FROM public.learn_offerings WHERE id=o.offering_id AND subject_id=o.subject_id
    AND mode='self_paced_online' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PAYMENT_OFFERING_CHANGED' USING ERRCODE='23514'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('self:'||actor||':'||o.offering_id,0));
  IF (SELECT count(*) FROM public.learn_enrollments WHERE user_id=actor AND offering_id=o.offering_id
    AND mode='self_paced_online')>1
    THEN RAISE EXCEPTION 'AMBIGUOUS_ENROLLMENT' USING ERRCODE='23505'; END IF;
  SELECT * INTO e FROM public.learn_enrollments WHERE user_id=actor AND offering_id=o.offering_id
    AND mode='self_paced_online' FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_from,valid_until)
      VALUES(gen_random_uuid()::text,actor,o.subject_id,o.offering_id,'self_paced_online',paid_at,grant_until)
      RETURNING * INTO e;
  ELSE
    prior:=jsonb_build_object('active',e.active,'validFrom',e.valid_from,'validUntil',e.valid_until,'revision',e.self_revision);
    IF NOT e.active OR e.valid_from>paid_at OR e.valid_until<grant_until THEN
      UPDATE public.learn_enrollments SET active=true,
        valid_from=CASE WHEN e.active AND e.valid_until>paid_at THEN least(e.valid_from,paid_at) ELSE paid_at END,
        valid_until=grant_until,self_revision=e.self_revision+1 WHERE id=e.id RETURNING * INTO e;
    END IF;
  END IF;

  INSERT INTO public.learn_course_payments(order_no,transaction_no,environment,channel,merchant_id,
    amount_minor,currency,paid_at,enrollment_id,prior_enrollment,grant_valid_from,grant_valid_until)
  VALUES(o.order_no,r.transaction_no,o.environment,o.channel,'learn-fixture-alipay',r.amount_minor,
    r.currency,paid_at,e.id,prior,paid_at,grant_until);
  UPDATE public.learn_course_orders SET status='paid' WHERE order_no=o.order_no RETURNING * INTO o;
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
    VALUES(actor,'course.test_payment.settle',o.order_no::text);
  RETURN public.learn_course_order_view(o);
END $$;

REVOKE ALL ON FUNCTION public.learn_alipay_mock_receipt(public.learn_alipay_mock_results),
  public.learn_simulate_alipay_payment(uuid),public.learn_settle_test_course_order(uuid,jsonb) FROM PUBLIC;
COMMIT;
