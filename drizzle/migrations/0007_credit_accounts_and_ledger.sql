CREATE TABLE public.credit_accounts (user_id uuid PRIMARY KEY, credit_limit numeric NOT NULL DEFAULT 0 CHECK(credit_limit>=0), balance numeric NOT NULL DEFAULT 0 CHECK(balance>=0), status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','suspended')), requested_by uuid, reviewed_by uuid, review_note text, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.credit_accounts TO authenticated;
GRANT ALL ON public.credit_accounts TO service_role;
ALTER TABLE public.credit_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Credit account read" ON public.credit_accounts FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.has_role(auth.uid(),'admin') OR public.is_platform_admin());
CREATE TABLE public.credit_ledger (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.credit_accounts(user_id), order_id uuid REFERENCES public.orders(id), kind text NOT NULL CHECK(kind IN ('debt','payment','reversal')), amount numeric NOT NULL CHECK(amount>0), reference text NOT NULL, actor_id uuid, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,kind,reference));
GRANT SELECT ON public.credit_ledger TO authenticated;
GRANT ALL ON public.credit_ledger TO service_role;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Credit ledger read" ON public.credit_ledger FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.has_role(auth.uid(),'admin') OR public.is_platform_admin());
CREATE POLICY "Platform profile read" ON public.profiles FOR SELECT TO authenticated USING(public.is_platform_admin());
CREATE POLICY "Platform order read" ON public.orders FOR SELECT TO authenticated USING(public.is_platform_admin());
CREATE POLICY "Platform item read" ON public.order_items FOR SELECT TO authenticated USING(public.is_platform_admin());
CREATE OR REPLACE FUNCTION public.request_credit(p_user uuid,p_limit numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT (public.has_role(auth.uid(),'admin') OR public.is_platform_admin()) THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF p_limit IS NULL OR p_limit<=0 OR p_limit>1000000000 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user) THEN RAISE EXCEPTION 'العميل أو السقف غير صالح'; END IF;
INSERT INTO public.credit_accounts(user_id,credit_limit,requested_by) VALUES(p_user,p_limit,auth.uid()) ON CONFLICT(user_id) DO UPDATE SET credit_limit=excluded.credit_limit, requested_by=auth.uid(),status='pending',updated_at=now() WHERE credit_accounts.status<>'approved';
IF NOT FOUND THEN RAISE EXCEPTION 'العميل معتمد بالفعل؛ استخدم تعديل السقف'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.review_credit(p_user uuid,p_approve boolean,p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'الاعتماد لإدارة المنصة حصراً'; END IF;
IF p_approve IS NULL OR length(coalesce(p_note,''))>1000 THEN RAISE EXCEPTION 'بيانات غير صالحة'; END IF;
PERFORM 1 FROM public.credit_accounts WHERE user_id=p_user FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'لا يوجد طلب اعتماد'; END IF;
UPDATE public.credit_accounts SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,reviewed_by=auth.uid(),review_note=p_note,updated_at=now() WHERE user_id=p_user;
IF p_approve THEN INSERT INTO public.user_roles(user_id,role) VALUES(p_user,'credit') ON CONFLICT DO NOTHING; ELSE DELETE FROM public.user_roles WHERE user_id=p_user AND role='credit'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.set_credit_limit(p_user uuid,p_limit numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT (public.has_role(auth.uid(),'admin') OR public.is_platform_admin()) THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF p_limit IS NULL OR p_limit<=0 OR p_limit>1000000000 THEN RAISE EXCEPTION 'السقف غير صالح'; END IF;
PERFORM 1 FROM public.credit_accounts WHERE user_id=p_user AND balance<=p_limit FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'السقف أقل من الدين الحالي أو الحساب غير موجود'; END IF;
UPDATE public.credit_accounts SET credit_limit=p_limit,updated_at=now() WHERE user_id=p_user;
END $$;
CREATE OR REPLACE FUNCTION public.record_credit_payment(p_user uuid,p_amount numeric,p_reference text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v_balance numeric; BEGIN
IF NOT (public.has_role(auth.uid(),'admin') OR public.is_platform_admin()) THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2) OR length(trim(coalesce(p_reference,'')))<3 OR length(p_reference)>100 THEN RAISE EXCEPTION 'المبلغ أو المرجع غير صالح'; END IF;
SELECT balance INTO v_balance FROM public.credit_accounts WHERE user_id=p_user FOR UPDATE;
IF NOT FOUND OR p_amount>v_balance THEN RAISE EXCEPTION 'السداد يتجاوز الدين الحالي'; END IF;
INSERT INTO public.credit_ledger(user_id,kind,amount,reference,actor_id) VALUES(p_user,'payment',p_amount,trim(p_reference),auth.uid());
UPDATE public.credit_accounts SET balance=balance-p_amount,updated_at=now() WHERE user_id=p_user;
END $$;
CREATE OR REPLACE FUNCTION public.enforce_credit_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.credit_accounts; BEGIN
IF NEW.payment_method='credit' THEN SELECT * INTO a FROM public.credit_accounts WHERE user_id=NEW.user_id FOR UPDATE;
IF NOT FOUND OR a.status<>'approved' THEN RAISE EXCEPTION 'البيع بالأجل يتطلب اعتماد إدارة المنصة'; END IF; END IF; RETURN NEW; END $$;
CREATE TRIGGER enforce_credit_order BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.enforce_credit_order();
CREATE OR REPLACE FUNCTION public.post_credit_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.credit_accounts; v_debt numeric; BEGIN
IF NEW.payment_method<>'credit' THEN RETURN NEW; END IF;
SELECT * INTO a FROM public.credit_accounts WHERE user_id=NEW.user_id FOR UPDATE;
IF NEW.total_yer>0 AND OLD.total_yer=0 THEN
IF a.status<>'approved' OR a.balance+NEW.total_yer>a.credit_limit THEN RAISE EXCEPTION 'تجاوز الطلب السقف الائتماني المتاح'; END IF;
INSERT INTO public.credit_ledger(user_id,order_id,kind,amount,reference,actor_id) VALUES(NEW.user_id,NEW.id,'debt',NEW.total_yer,NEW.id::text,auth.uid());
UPDATE public.credit_accounts SET balance=balance+NEW.total_yer,updated_at=now() WHERE user_id=NEW.user_id;
END IF;
IF NEW.status='cancelled' AND OLD.status<>'cancelled' THEN SELECT amount INTO v_debt FROM public.credit_ledger WHERE order_id=NEW.id AND kind='debt';
IF v_debt IS NOT NULL THEN IF a.balance<v_debt THEN RAISE EXCEPTION 'لا يمكن إلغاء طلب تمت تسوية دينه؛ راجع السدادات أولاً'; END IF;
INSERT INTO public.credit_ledger(user_id,order_id,kind,amount,reference,actor_id) VALUES(NEW.user_id,NEW.id,'reversal',v_debt,NEW.id::text,auth.uid());
UPDATE public.credit_accounts SET balance=balance-v_debt,updated_at=now() WHERE user_id=NEW.user_id; END IF; END IF;
RETURN NEW; END $$;
CREATE TRIGGER post_credit_order AFTER UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.post_credit_order();
REVOKE ALL ON FUNCTION public.request_credit(uuid,numeric),public.review_credit(uuid,boolean,text),public.set_credit_limit(uuid,numeric),public.record_credit_payment(uuid,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_credit(uuid,numeric),public.review_credit(uuid,boolean,text),public.set_credit_limit(uuid,numeric),public.record_credit_payment(uuid,numeric,text) TO authenticated;
REVOKE ALL ON FUNCTION public.enforce_credit_order(),public.post_credit_order() FROM PUBLIC,anon,authenticated;
INSERT INTO public.credit_accounts(user_id,credit_limit,balance,status) SELECT user_id,0,sum(total_yer),'suspended' FROM public.orders WHERE payment_method='credit' AND status<>'cancelled' GROUP BY user_id;
INSERT INTO public.credit_ledger(user_id,order_id,kind,amount,reference) SELECT user_id,id,'debt',total_yer,id::text FROM public.orders WHERE payment_method='credit' AND status<>'cancelled' AND total_yer>0;