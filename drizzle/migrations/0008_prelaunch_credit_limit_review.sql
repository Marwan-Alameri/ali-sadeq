ALTER TABLE public.credit_accounts ADD COLUMN requested_limit numeric CHECK (requested_limit > 0 AND requested_limit <= 1000000000);
COMMENT ON COLUMN public.credit_accounts.requested_limit IS 'Merchant proposal; does not change active purchasing ceiling until platform approval.';
CREATE OR REPLACE FUNCTION public.request_credit(p_user uuid,p_limit numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT (public.has_role(auth.uid(),'admin') OR public.is_platform_admin()) THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF p_limit IS NULL OR p_limit<=0 OR p_limit>1000000000 OR p_limit<>round(p_limit,2) OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user) THEN RAISE EXCEPTION 'العميل أو السقف غير صالح'; END IF;
INSERT INTO public.credit_accounts(user_id,credit_limit,requested_limit,requested_by) VALUES(p_user,0,p_limit,auth.uid()) ON CONFLICT(user_id) DO UPDATE SET requested_limit=excluded.requested_limit,requested_by=auth.uid(),status=CASE WHEN credit_accounts.status='approved' THEN 'approved' ELSE 'pending' END,updated_at=now();
END $$;
CREATE OR REPLACE FUNCTION public.review_credit(p_user uuid,p_approve boolean,p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.credit_accounts; v_limit numeric; BEGIN
IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'الاعتماد لإدارة المنصة حصراً'; END IF;
IF p_approve IS NULL OR length(coalesce(p_note,''))>1000 THEN RAISE EXCEPTION 'بيانات غير صالحة'; END IF;
SELECT * INTO a FROM public.credit_accounts WHERE user_id=p_user FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'لا يوجد طلب اعتماد'; END IF;
v_limit:=coalesce(a.requested_limit,a.credit_limit);
IF p_approve AND (v_limit<=0 OR v_limit<a.balance) THEN RAISE EXCEPTION 'السقف المقترح أقل من الدين أو غير صالح'; END IF;
UPDATE public.credit_accounts SET credit_limit=CASE WHEN p_approve THEN v_limit ELSE credit_limit END,requested_limit=NULL,status=CASE WHEN p_approve THEN 'approved' WHEN a.status='approved' AND a.requested_limit IS NOT NULL THEN 'approved' ELSE 'rejected' END,reviewed_by=auth.uid(),review_note=p_note,updated_at=now() WHERE user_id=p_user;
IF p_approve THEN INSERT INTO public.user_roles(user_id,role) VALUES(p_user,'credit') ON CONFLICT DO NOTHING; ELSIF NOT (a.status='approved' AND a.requested_limit IS NOT NULL) THEN DELETE FROM public.user_roles WHERE user_id=p_user AND role='credit'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.set_credit_limit(p_user uuid,p_limit numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'تعديل السقف المعتمد لإدارة المنصة حصراً'; END IF;
IF p_limit IS NULL OR p_limit<=0 OR p_limit>1000000000 OR p_limit<>round(p_limit,2) THEN RAISE EXCEPTION 'السقف غير صالح'; END IF;
PERFORM 1 FROM public.credit_accounts WHERE user_id=p_user AND balance<=p_limit FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'السقف أقل من الدين الحالي أو الحساب غير موجود'; END IF;
UPDATE public.credit_accounts SET credit_limit=p_limit,requested_limit=NULL,reviewed_by=auth.uid(),updated_at=now() WHERE user_id=p_user;
END $$;
ALTER POLICY "Product image reads" ON storage.objects USING (bucket_id='product-images' AND (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.products p WHERE p.image_url='product-images/'||name)));
REVOKE ALL ON FUNCTION public.request_credit(uuid,numeric),public.review_credit(uuid,boolean,text),public.set_credit_limit(uuid,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_credit(uuid,numeric),public.review_credit(uuid,boolean,text),public.set_credit_limit(uuid,numeric) TO authenticated;