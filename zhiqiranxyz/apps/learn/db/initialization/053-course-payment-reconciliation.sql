-- Forward-only fixture reconciliation. Bank actions still happen at the provider.
BEGIN;

ALTER TABLE public.learn_course_orders DROP CONSTRAINT learn_course_orders_status_check;
ALTER TABLE public.learn_course_orders ADD CONSTRAINT learn_course_orders_status_check
  CHECK(status IN ('pending_payment','canceled','paid','refunded'));
ALTER TABLE public.learn_alipay_mock_results DROP CONSTRAINT learn_alipay_mock_results_status_check;
ALTER TABLE public.learn_alipay_mock_results ADD CONSTRAINT learn_alipay_mock_results_status_check
  CHECK(status IN ('pending','canceled','succeeded'));
ALTER TABLE public.learn_course_payments DROP CONSTRAINT learn_course_payments_channel_check;
ALTER TABLE public.learn_course_payments DROP CONSTRAINT learn_course_payments_merchant_id_check;
ALTER TABLE public.learn_course_payments ADD CONSTRAINT learn_course_payments_merchant_scope CHECK(
  (channel='alipay_mock' AND merchant_id='learn-fixture-alipay') OR (channel='wechat_mock' AND merchant_id='learn-fixture-wechat'));
ALTER TABLE public.learn_course_payments DROP CONSTRAINT learn_course_payments_transaction_no_key;
ALTER TABLE public.learn_course_payments ADD UNIQUE (channel,transaction_no);
ALTER TABLE public.learn_course_payments ADD COLUMN revoked_at timestamptz;

-- WeChat fixture statements and refunds are independently supplied channel
-- evidence. Neither learner confirmation nor reconciliation fabricates them.
CREATE TABLE public.learn_wechat_mock_results (
  transaction_no text PRIMARY KEY CHECK(transaction_no ~ '^sim_[a-f0-9-]{36}$'),
  order_no uuid NOT NULL REFERENCES public.learn_course_orders(order_no),
  amount_minor integer NOT NULL CHECK(amount_minor>0),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  status text NOT NULL CHECK(status IN ('pending','canceled','succeeded')),
  recorded_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX learn_wechat_mock_order ON public.learn_wechat_mock_results(order_no);
CREATE VIEW public.learn_test_channel_receipts AS
  SELECT 'alipay_mock'::text AS channel, 'learn-fixture-alipay'::text AS merchant_id,
    order_no,transaction_no,amount_minor,currency,status,recorded_at FROM public.learn_alipay_mock_results
  UNION ALL
  SELECT 'wechat_mock','learn-fixture-wechat',
    order_no,transaction_no,amount_minor,currency,status,recorded_at FROM public.learn_wechat_mock_results;

CREATE TABLE public.learn_course_refund_evidence (
  channel text NOT NULL CHECK(channel IN ('alipay_mock','wechat_mock')),
  refund_no text NOT NULL CHECK(refund_no ~ '^[a-zA-Z0-9_-]{1,128}$'),
  transaction_no text NOT NULL,
  order_no uuid NOT NULL REFERENCES public.learn_course_orders(order_no),
  amount_minor integer NOT NULL CHECK(amount_minor>0),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(channel,refund_no)
);
CREATE INDEX learn_course_refund_receipt ON public.learn_course_refund_evidence(channel,transaction_no);

CREATE TABLE public.learn_payment_differences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no uuid NOT NULL REFERENCES public.learn_course_orders(order_no),
  channel text NOT NULL CHECK(channel IN ('alipay_mock','wechat_mock')),
  transaction_no text NOT NULL,
  kind text NOT NULL CHECK(kind IN ('amount_mismatch','duplicate_charge','late_success')),
  state text NOT NULL CHECK(state IN ('open','acknowledged','resolved')),
  note text CHECK(length(note) BETWEEN 1 AND 500),
  detected_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  UNIQUE(channel,transaction_no,kind)
);
CREATE TABLE public.learn_payment_check_queue (
  order_no uuid PRIMARY KEY REFERENCES public.learn_course_orders(order_no),
  next_check_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  last_checked_at timestamptz,
  last_error text
);
CREATE INDEX learn_payment_check_due ON public.learn_payment_check_queue(next_check_at,order_no);

-- Keep the independent/manual entitlement apart from the enrollment projection.
CREATE TABLE public.learn_payment_enrollment_bases (
  enrollment_id text PRIMARY KEY REFERENCES public.learn_enrollments(id),
  active boolean NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL CHECK(valid_until>valid_from)
);
CREATE INDEX learn_course_payment_grants ON public.learn_course_payments(enrollment_id) WHERE revoked_at IS NULL;

DO $$DECLARE t text;BEGIN
  FOREACH t IN ARRAY ARRAY['learn_wechat_mock_results','learn_course_refund_evidence','learn_payment_differences',
    'learn_payment_check_queue','learn_payment_enrollment_bases'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);
  END LOOP;
END $$;
REVOKE ALL ON public.learn_test_channel_receipts FROM PUBLIC;

-- The first old settlement owns the original snapshot. A subsequent manual
-- write changes the enrollment revision, so retain that newer manual grant.
WITH first_payment AS (
  SELECT DISTINCT ON (enrollment_id) * FROM public.learn_course_payments ORDER BY enrollment_id,paid_at,order_no
), base AS (
  SELECT p.enrollment_id, e.active AS current_active,e.valid_from AS current_from,e.valid_until AS current_until,
    coalesce((p.prior_enrollment->>'active')::boolean,false) AS original_active,
    coalesce((p.prior_enrollment->>'validFrom')::timestamptz,p.grant_valid_from) AS original_from,
    coalesce((p.prior_enrollment->>'validUntil')::timestamptz,p.grant_valid_until) AS original_until,
    e.self_revision > coalesce((p.prior_enrollment->>'revision')::bigint +
      CASE WHEN (p.prior_enrollment->>'active')::boolean
        AND (p.prior_enrollment->>'validFrom')::timestamptz<=p.grant_valid_from
        AND (p.prior_enrollment->>'validUntil')::timestamptz>=p.grant_valid_until THEN 0 ELSE 1 END, 1) AS manual_changed
  FROM first_payment p JOIN public.learn_enrollments e ON e.id=p.enrollment_id
)
INSERT INTO public.learn_payment_enrollment_bases
SELECT enrollment_id,CASE WHEN manual_changed THEN current_active ELSE original_active END,
  CASE WHEN manual_changed THEN current_from ELSE original_from END,
  CASE WHEN manual_changed THEN current_until ELSE original_until END FROM base;

INSERT INTO public.learn_payment_check_queue(order_no)
  SELECT order_no FROM public.learn_course_orders;

CREATE FUNCTION public.learn_enqueue_payment_check() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  INSERT INTO public.learn_payment_check_queue(order_no) VALUES(NEW.order_no)
    ON CONFLICT(order_no) DO UPDATE SET next_check_at=least(public.learn_payment_check_queue.next_check_at,EXCLUDED.next_check_at);
  RETURN NULL;
END $$;
CREATE TRIGGER learn_new_course_order_check AFTER INSERT ON public.learn_course_orders
  FOR EACH ROW EXECUTE FUNCTION public.learn_enqueue_payment_check();
CREATE TRIGGER learn_alipay_channel_check AFTER INSERT OR UPDATE ON public.learn_alipay_mock_results
  FOR EACH ROW EXECUTE FUNCTION public.learn_enqueue_payment_check();
CREATE TRIGGER learn_wechat_channel_check AFTER INSERT OR UPDATE ON public.learn_wechat_mock_results
  FOR EACH ROW EXECUTE FUNCTION public.learn_enqueue_payment_check();

CREATE FUNCTION public.learn_assert_test_payment_store() RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF current_setting('learn.runtime_mode',true) IS DISTINCT FROM 'fixture' OR public.learn_first_batch_enforced()
    THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  PERFORM public.learn_assert_actor();
END $$;

CREATE FUNCTION public.learn_preserve_independent_enrollment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE grant_from timestamptz; grant_until timestamptz;
BEGIN
  IF current_setting('learn.runtime_mode',true) IS DISTINCT FROM 'fixture'
    OR current_setting('learn.payment_projection',true)='on' OR OLD.user_id<>NEW.user_id
    THEN RETURN NEW; END IF;
  -- Admin grants may repeat the existing dates. Capture the explicit grant
  -- separately from the paid projection, even when the values coincide.
  IF (NEW.active,NEW.valid_from,NEW.valid_until) IS NOT DISTINCT FROM (OLD.active,OLD.valid_from,OLD.valid_until)
    AND NEW.self_revision=OLD.self_revision THEN RETURN NEW; END IF;
  UPDATE public.learn_payment_enrollment_bases SET active=NEW.active,valid_from=NEW.valid_from,valid_until=NEW.valid_until
    WHERE enrollment_id=NEW.id;
  IF FOUND AND NEW.active THEN
    SELECT min(p.grant_valid_from),max(p.grant_valid_until) INTO grant_from,grant_until
      FROM public.learn_course_payments p WHERE p.enrollment_id=NEW.id AND p.revoked_at IS NULL
        AND p.grant_valid_from<=statement_timestamp() AND p.grant_valid_until>statement_timestamp();
    IF grant_until IS NOT NULL THEN
      NEW.valid_from:=CASE WHEN NEW.valid_until>statement_timestamp() THEN least(NEW.valid_from,grant_from) ELSE grant_from END;
      NEW.valid_until:=greatest(NEW.valid_until,grant_until);
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER learn_payment_enrollment_base BEFORE UPDATE OF active,valid_from,valid_until,self_revision
  ON public.learn_enrollments FOR EACH ROW EXECUTE FUNCTION public.learn_preserve_independent_enrollment();

CREATE FUNCTION public.learn_project_payment_enrollment(p_id text,p_open boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.learn_enrollments; b public.learn_payment_enrollment_bases;
  grant_from timestamptz; grant_until timestamptz; projected_active boolean; start_at timestamptz; end_at timestamptz;
  flag text:=coalesce(current_setting('learn.payment_projection',true),'');
BEGIN
  SELECT * INTO STRICT e FROM public.learn_enrollments WHERE id=p_id FOR UPDATE;
  SELECT * INTO STRICT b FROM public.learn_payment_enrollment_bases WHERE enrollment_id=p_id;
  -- Refund processing must not re-enable an independently blocked enrollment.
  IF NOT p_open AND NOT e.active THEN RETURN; END IF;
  SELECT min(p.grant_valid_from),max(p.grant_valid_until)
    INTO grant_from,grant_until FROM public.learn_course_payments p
    WHERE p.enrollment_id=p_id AND p.revoked_at IS NULL
      AND p.grant_valid_from<=statement_timestamp() AND p.grant_valid_until>statement_timestamp();
  projected_active:=b.active OR grant_until IS NOT NULL;
  start_at:=CASE WHEN grant_until IS NULL THEN b.valid_from
    WHEN b.active AND b.valid_until>statement_timestamp() THEN least(b.valid_from,grant_from) ELSE grant_from END;
  end_at:=CASE WHEN grant_until IS NULL THEN b.valid_until
    WHEN b.active THEN greatest(b.valid_until,grant_until) ELSE grant_until END;
  IF (e.active,e.valid_from,e.valid_until) IS DISTINCT FROM (projected_active,start_at,end_at) THEN
    PERFORM set_config('learn.payment_projection','on',true);
    UPDATE public.learn_enrollments SET active=projected_active,valid_from=start_at,valid_until=end_at,self_revision=e.self_revision+1
      WHERE id=p_id;
    PERFORM set_config('learn.payment_projection',flag,true);
  END IF;
END $$;

CREATE FUNCTION public.learn_apply_reconciled_course_payment(o public.learn_course_orders,r public.learn_test_channel_receipts)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e public.learn_enrollments; prior jsonb; paid_at timestamptz:=statement_timestamp();
BEGIN
  -- Serialize with the manual entitlement writers and retain progress identity.
  PERFORM 1 FROM public.learn_offerings WHERE id=o.offering_id AND subject_id=o.subject_id AND mode='self_paced_online' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PAYMENT_OFFERING_CHANGED' USING ERRCODE='23514'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('self:'||o.user_id||':'||o.offering_id,0));
  IF (SELECT count(*) FROM public.learn_enrollments WHERE user_id=o.user_id AND offering_id=o.offering_id AND mode='self_paced_online')>1
    THEN RAISE EXCEPTION 'AMBIGUOUS_ENROLLMENT' USING ERRCODE='23505'; END IF;
  SELECT * INTO e FROM public.learn_enrollments WHERE user_id=o.user_id AND offering_id=o.offering_id
    AND mode='self_paced_online' FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.learn_enrollments(id,user_id,subject_id,offering_id,mode,active,valid_from,valid_until)
      VALUES(gen_random_uuid()::text,o.user_id,o.subject_id,o.offering_id,'self_paced_online',false,paid_at,'infinity')
      RETURNING * INTO e;
  ELSE
    prior:=jsonb_build_object('active',e.active,'validFrom',e.valid_from,'validUntil',e.valid_until,'revision',e.self_revision);
  END IF;
  INSERT INTO public.learn_payment_enrollment_bases VALUES(e.id,e.active,e.valid_from,e.valid_until)
    ON CONFLICT(enrollment_id) DO NOTHING;
  INSERT INTO public.learn_course_payments(order_no,transaction_no,environment,channel,merchant_id,
    amount_minor,currency,paid_at,enrollment_id,prior_enrollment,grant_valid_from,grant_valid_until)
    VALUES(o.order_no,r.transaction_no,o.environment,r.channel,r.merchant_id,r.amount_minor,r.currency,
      paid_at,e.id,prior,paid_at,'infinity');
  PERFORM public.learn_project_payment_enrollment(e.id,true);
  UPDATE public.learn_course_orders SET status='paid' WHERE order_no=o.order_no;
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
    VALUES(coalesce(nullif(current_setting('learn.actor_id',true),''),'fixture-payment-worker'),'course.test_payment.settle',o.order_no::text);
END $$;

CREATE FUNCTION public.learn_test_refund_total(p_channel text,p_tx text) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT coalesce(sum(amount_minor),0) FROM public.learn_course_refund_evidence
    WHERE channel=p_channel AND transaction_no=p_tx
$$;

CREATE FUNCTION public.learn_reconcile_test_course_order(p_order uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o public.learn_course_orders; p public.learn_course_payments;
  r public.learn_test_channel_receipts; difference_kind text; closed boolean;
BEGIN
  PERFORM public.learn_assert_test_payment_store();
  SELECT * INTO o FROM public.learn_course_orders WHERE order_no=p_order AND environment='test' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO p FROM public.learn_course_payments WHERE order_no=p_order;
  FOR r IN SELECT * FROM public.learn_test_channel_receipts WHERE order_no=p_order AND status='succeeded'
    ORDER BY recorded_at,channel,transaction_no
  LOOP
    closed:=public.learn_test_refund_total(r.channel,r.transaction_no)>=r.amount_minor;
    difference_kind:=NULL;
    IF r.amount_minor<>o.amount_minor OR r.currency<>o.currency THEN
      difference_kind:='amount_mismatch';
    ELSIF p.order_no IS NOT NULL THEN
      IF (p.channel,p.transaction_no)<>(r.channel,r.transaction_no) THEN difference_kind:='duplicate_charge'; END IF;
    ELSIF NOT closed AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=o.user_id AND active) THEN
      PERFORM public.learn_apply_reconciled_course_payment(o,r);
      SELECT * INTO STRICT p FROM public.learn_course_payments WHERE order_no=p_order;
      IF o.status='canceled' THEN difference_kind:='late_success'; closed:=true; END IF;
      o.status:='paid';
    END IF;
    IF difference_kind IS NOT NULL THEN
      INSERT INTO public.learn_payment_differences(order_no,channel,transaction_no,kind,state)
        VALUES(p_order,r.channel,r.transaction_no,difference_kind,CASE WHEN closed THEN 'resolved' ELSE 'open' END)
        ON CONFLICT(channel,transaction_no,kind) DO UPDATE SET state='resolved'
        WHERE EXCLUDED.state='resolved' AND public.learn_payment_differences.state<>'resolved';
    END IF;
  END LOOP;
  IF p.order_no IS NOT NULL AND p.revoked_at IS NULL AND
    public.learn_test_refund_total(p.channel,p.transaction_no)>=p.amount_minor THEN
    PERFORM 1 FROM public.learn_offerings WHERE id=o.offering_id FOR UPDATE;
    PERFORM pg_advisory_xact_lock(hashtextextended('self:'||o.user_id||':'||o.offering_id,0));
    UPDATE public.learn_course_payments SET revoked_at=statement_timestamp() WHERE order_no=p_order;
    PERFORM public.learn_project_payment_enrollment(p.enrollment_id,false);
    UPDATE public.learn_course_orders SET status='refunded' WHERE order_no=p_order RETURNING * INTO o;
  END IF;
  UPDATE public.learn_payment_check_queue SET last_checked_at=statement_timestamp(),last_error=NULL,
    next_check_at=CASE WHEN o.status IN ('pending_payment','canceled') THEN statement_timestamp()+interval '30 seconds' ELSE 'infinity' END
    WHERE order_no=p_order;
  RETURN public.learn_course_order_view(o);
END $$;

-- Retain the task-4 confirmation seam and verify the API receipt before using
-- the same settlement transaction as the durable query worker.
CREATE OR REPLACE FUNCTION public.learn_settle_test_course_order(p_order uuid,p_receipt jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('learner'); o public.learn_course_orders; r public.learn_alipay_mock_results;
BEGIN
  SELECT * INTO o FROM public.learn_course_orders WHERE order_no=p_order AND user_id=actor AND environment='test' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF o.status IN ('paid','refunded') THEN RETURN public.learn_course_order_view(o); END IF;
  SELECT * INTO r FROM public.learn_alipay_mock_results WHERE order_no=p_order;
  IF NOT FOUND OR r.status<>'succeeded' OR r.amount_minor<>o.amount_minor OR r.currency<>o.currency
    OR public.learn_alipay_mock_receipt(r) IS DISTINCT FROM p_receipt
    THEN RAISE EXCEPTION 'INVALID_PAYMENT_RECEIPT' USING ERRCODE='23514'; END IF;
  RETURN public.learn_reconcile_test_course_order(p_order);
END $$;

CREATE FUNCTION public.learn_run_test_payment_checks(p_limit integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE entry record; checked integer:=0;
BEGIN
  PERFORM public.learn_assert_test_payment_store();
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20
    THEN RAISE EXCEPTION 'INVALID_BATCH' USING ERRCODE='22023'; END IF;
  FOR entry IN SELECT o.order_no FROM public.learn_payment_check_queue q
    JOIN public.learn_course_orders o USING(order_no) WHERE q.next_check_at<=statement_timestamp()
    ORDER BY q.next_check_at,q.order_no LIMIT p_limit FOR UPDATE OF o SKIP LOCKED
  LOOP
    BEGIN
      PERFORM public.learn_reconcile_test_course_order(entry.order_no);
    EXCEPTION WHEN OTHERS THEN
      UPDATE public.learn_payment_check_queue SET last_error=SQLSTATE,
        last_checked_at=statement_timestamp(),next_check_at=statement_timestamp()+interval '30 seconds'
        WHERE order_no=entry.order_no;
    END;
    checked:=checked+1;
  END LOOP;
  RETURN checked;
END $$;

CREATE FUNCTION public.learn_my_test_payment_check(p_order uuid,p_cancel boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('learner'); o public.learn_course_orders;
BEGIN
  SELECT * INTO o FROM public.learn_course_orders WHERE order_no=p_order AND user_id=actor AND environment='test' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF p_cancel AND o.status='pending_payment' THEN
    UPDATE public.learn_course_orders SET status='canceled' WHERE order_no=p_order RETURNING * INTO o;
    UPDATE public.learn_payment_check_queue SET next_check_at=statement_timestamp() WHERE order_no=p_order;
    INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
      VALUES(actor,'course.test_payment.cancel',p_order::text);
    RETURN public.learn_course_order_view(o);
  END IF;
  RETURN public.learn_reconcile_test_course_order(p_order);
END $$;

CREATE FUNCTION public.learn_payment_operations(p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_test_order_actor('operator'); receipt public.learn_test_channel_receipts;
  refund public.learn_course_refund_evidence; locked_order_no uuid; action text:=p->>'action';
  amount integer; label text;
BEGIN
  IF NOT public.learn_operations_allowed() THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  IF action='reconcile' THEN
    RETURN public.learn_reconcile_test_course_order((p->>'orderNo')::uuid);
  ELSIF action='acknowledge' THEN
    label:=btrim(p->>'note');
    IF label IS NULL OR length(label) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'INVALID_NOTE' USING ERRCODE='22023'; END IF;
    UPDATE public.learn_payment_differences SET state='acknowledged',note=label
      WHERE id=(p->>'id')::uuid AND state='open';
    IF FOUND THEN INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
      VALUES(actor,'course.test_payment.acknowledge',p->>'id'); END IF;
  ELSIF action='record_refund' THEN
    SELECT * INTO receipt FROM public.learn_test_channel_receipts WHERE channel=p->>'channel'
      AND transaction_no=p->>'transactionNo' AND status='succeeded';
    amount:=(p->>'amountMinor')::integer;
    IF NOT FOUND OR receipt.currency IS DISTINCT FROM p->>'currency' OR amount IS NULL OR amount<=0
      OR coalesce(p->>'refundNo','') !~ '^[a-zA-Z0-9_-]{1,128}$'
      THEN RAISE EXCEPTION 'INVALID_REFUND_EVIDENCE' USING ERRCODE='23514'; END IF;
    -- Lock order is consistent with the worker. Channel/refund ID is immutable.
    SELECT order_no INTO STRICT locked_order_no FROM public.learn_course_orders WHERE order_no=receipt.order_no AND environment='test' FOR UPDATE;
    SELECT * INTO refund FROM public.learn_course_refund_evidence WHERE channel=receipt.channel AND refund_no=p->>'refundNo';
    IF FOUND THEN
      IF (refund.transaction_no,refund.amount_minor,refund.currency) IS DISTINCT FROM (receipt.transaction_no,amount,receipt.currency)
        THEN RAISE EXCEPTION 'REFUND_EVIDENCE_CHANGED' USING ERRCODE='23505'; END IF;
    ELSE
      IF public.learn_test_refund_total(receipt.channel,receipt.transaction_no)+amount>receipt.amount_minor
        THEN RAISE EXCEPTION 'REFUND_ABOVE_RECEIPT' USING ERRCODE='23514'; END IF;
      INSERT INTO public.learn_course_refund_evidence(channel,refund_no,transaction_no,order_no,amount_minor,currency,recorded_by)
        VALUES(receipt.channel,p->>'refundNo',receipt.transaction_no,locked_order_no,amount,receipt.currency,actor);
      INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
        VALUES(actor,'course.test_payment.record_refund',locked_order_no::text);
    END IF;
    RETURN public.learn_reconcile_test_course_order(locked_order_no);
  ELSIF action IS DISTINCT FROM 'report' THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_OPERATION' USING ERRCODE='22023';
  END IF;
  RETURN (
    WITH channel_rows AS (
      SELECT r.channel,r.currency,sum(r.amount_minor) gross,
        sum(public.learn_test_refund_total(r.channel,r.transaction_no)) refunded,
        coalesce(sum(CASE WHEN applied.order_no IS NOT NULL THEN applied.amount_minor
          - public.learn_test_refund_total(r.channel,r.transaction_no) ELSE 0 END),0) credited
      FROM public.learn_test_channel_receipts r
      LEFT JOIN public.learn_course_payments applied ON applied.channel=r.channel AND applied.transaction_no=r.transaction_no
      WHERE r.status='succeeded' GROUP BY r.channel,r.currency
    )
    SELECT jsonb_build_object('channels',coalesce((SELECT jsonb_agg(jsonb_build_object(
      'channel',channel,'currency',currency,'grossMinor',gross,'refundedMinor',refunded,'netMinor',gross-refunded,
      'creditedMinor',credited,'differenceMinor',gross-refunded-credited) ORDER BY channel,currency) FROM channel_rows),'[]'),
      'differences',coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id',d.id,'orderNo',d.order_no,'channel',d.channel,'transactionNo',d.transaction_no,
        'kind',d.kind,'state',d.state,'note',d.note,'amountMinor',r.amount_minor,'currency',r.currency,
        'refundedMinor',public.learn_test_refund_total(r.channel,r.transaction_no)) ORDER BY (d.state='resolved'),d.detected_at DESC,d.id)
        FROM (SELECT * FROM public.learn_payment_differences ORDER BY (state='resolved'),detected_at DESC,id LIMIT 100) d
        JOIN public.learn_test_channel_receipts r USING(channel,transaction_no)),'[]'),
      'orders',coalesce((SELECT jsonb_agg(jsonb_build_object(
        'orderNo',o.order_no,'courseId',o.subject_id,'status',o.status,'amountMinor',o.amount_minor,
        'channel',p.channel,'transactionNo',p.transaction_no,'sourceActive',p.order_no IS NOT NULL AND p.revoked_at IS NULL,
        'receipts',coalesce((SELECT jsonb_agg(jsonb_build_object(
          'channel',receipt_row.channel,'transactionNo',receipt_row.transaction_no,'status',receipt_row.status,
          'amountMinor',receipt_row.amount_minor,'currency',receipt_row.currency,
          'refundedMinor',public.learn_test_refund_total(receipt_row.channel,receipt_row.transaction_no))
          ORDER BY receipt_row.recorded_at,receipt_row.channel,receipt_row.transaction_no)
          FROM public.learn_test_channel_receipts receipt_row WHERE receipt_row.order_no=o.order_no),'[]'),
        'effectiveAccess',EXISTS(SELECT 1 FROM public.learn_enrollments e
          JOIN public.learn_accounts a ON a.user_id=e.user_id AND a.active
          WHERE e.user_id=o.user_id AND e.offering_id=o.offering_id AND e.active
            AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp()
            AND EXISTS(SELECT 1 FROM public.learn_reader_release(o.subject_id) release WHERE release.offering_id=o.offering_id)),
        'lastCheckedAt',q.last_checked_at,'lastError',q.last_error) ORDER BY o.created_at DESC,o.order_no)
        FROM (SELECT * FROM public.learn_course_orders ORDER BY created_at DESC,order_no LIMIT 100) o
        LEFT JOIN public.learn_course_payments p USING(order_no)
        LEFT JOIN public.learn_payment_check_queue q USING(order_no)),'[]'))
  );
END $$;

REVOKE ALL ON FUNCTION public.learn_enqueue_payment_check(),public.learn_assert_test_payment_store(),
  public.learn_preserve_independent_enrollment(),public.learn_project_payment_enrollment(text,boolean),
  public.learn_apply_reconciled_course_payment(public.learn_course_orders,public.learn_test_channel_receipts),
  public.learn_test_refund_total(text,text),public.learn_reconcile_test_course_order(uuid),
  public.learn_run_test_payment_checks(integer),public.learn_my_test_payment_check(uuid,boolean),
  public.learn_payment_operations(jsonb) FROM PUBLIC;
COMMIT;
