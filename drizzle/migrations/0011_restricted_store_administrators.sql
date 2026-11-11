CREATE TABLE public.store_administrators (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.store_administrators TO authenticated;
GRANT ALL ON public.store_administrators TO service_role;
ALTER TABLE public.store_administrators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or own limited role" ON public.store_administrators FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.is_platform_admin());
CREATE FUNCTION public.can_manage_orders() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_role(auth.uid(),'admin') OR public.is_platform_admin() OR EXISTS(SELECT 1 FROM public.store_administrators WHERE user_id=auth.uid()) $$;
REVOKE ALL ON FUNCTION public.can_manage_orders() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.can_manage_orders() TO authenticated,service_role;
CREATE POLICY "Limited administrator orders" ON public.orders FOR SELECT TO authenticated USING(public.can_manage_orders());
CREATE POLICY "Limited administrator order items" ON public.order_items FOR SELECT TO authenticated USING(public.can_manage_orders());
CREATE POLICY "Limited administrator receipts" ON public.payment_receipts FOR SELECT TO authenticated USING(public.can_manage_orders());
CREATE POLICY "Limited administrator receipt files" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='payment-receipts' AND public.can_manage_orders());
CREATE OR REPLACE FUNCTION public.set_order_status(p_order_id uuid,p_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v_old text; BEGIN
IF NOT public.can_manage_orders() THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF p_status IS NULL OR p_status NOT IN ('confirmed','delivered','cancelled') THEN RAISE EXCEPTION 'حالة غير صالحة'; END IF;
SELECT status INTO v_old FROM public.orders WHERE id=p_order_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
IF v_old IN ('cancelled','delivered') THEN RAISE EXCEPTION 'لا يمكن تغيير الطلب المغلق'; END IF;
IF p_status='confirmed' AND v_old<>'payment_review' THEN RAISE EXCEPTION 'يلزم رفع سند ومراجعة الدفع أولاً'; END IF;
IF p_status='delivered' AND v_old<>'confirmed' THEN RAISE EXCEPTION 'الطلب غير مؤكد'; END IF;
IF p_status='cancelled' THEN UPDATE public.products p SET stock_cartons=p.stock_cartons+x.c,sales_count=greatest(0,p.sales_count-x.q) FROM (SELECT product_id,sum(CASE WHEN is_half THEN ceil(quantity/2.0)::int ELSE quantity END) c,sum(quantity) q FROM public.order_items WHERE order_id=p_order_id GROUP BY product_id) x WHERE p.id=x.product_id; END IF;
UPDATE public.orders SET status=p_status,updated_at=now() WHERE id=p_order_id; END $$;
CREATE OR REPLACE FUNCTION public.set_order_courier(p_order_id uuid,p_name text,p_phone text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.can_manage_orders() THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF length(trim(coalesce(p_name,'')))<2 OR length(trim(p_name))>80 THEN RAISE EXCEPTION 'اسم المندوب غير صالح'; END IF;
IF trim(coalesce(p_phone,'')) !~ '^\+?[0-9]{7,15}$' THEN RAISE EXCEPTION 'رقم المندوب غير صالح'; END IF;
UPDATE public.orders SET courier_name=trim(p_name),courier_phone=trim(p_phone),updated_at=now() WHERE id=p_order_id AND status IN ('confirmed','delivered');
IF NOT FOUND THEN RAISE EXCEPTION 'يمكن إضافة المندوب بعد تأكيد الدفع فقط'; END IF; END $$;
REVOKE ALL ON FUNCTION public.set_order_status(uuid,text),public.set_order_courier(uuid,text,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.set_order_status(uuid,text),public.set_order_courier(uuid,text,text) TO authenticated;
CREATE FUNCTION public.manage_store_administrator(p_user uuid,p_enabled boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'إدارة المستخدمين للمدير الكامل فقط'; END IF;
IF p_enabled IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user) THEN RAISE EXCEPTION 'حساب غير صالح'; END IF;
IF EXISTS(SELECT 1 FROM public.platform_admins WHERE user_id=p_user) OR public.has_role(p_user,'admin') THEN RAISE EXCEPTION 'لا يمكن تغيير صلاحية المدير الكامل هنا'; END IF;
IF p_enabled THEN INSERT INTO public.store_administrators(user_id,created_by) VALUES(p_user,auth.uid()) ON CONFLICT DO NOTHING; ELSE DELETE FROM public.store_administrators WHERE user_id=p_user; END IF; END $$;
REVOKE ALL ON FUNCTION public.manage_store_administrator(uuid,boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.manage_store_administrator(uuid,boolean) TO authenticated;
