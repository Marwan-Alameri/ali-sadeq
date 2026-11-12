CREATE TABLE public.store_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  haseb_point_number text NOT NULL DEFAULT '1744368',
  haseb_point_name text NOT NULL DEFAULT 'محلات علي بن صادق العامري التجارية',
  sar_rate numeric NOT NULL DEFAULT 0,
  sar_pricing boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT ALL ON public.store_settings TO service_role;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Store settings are public" ON public.store_settings FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.store_settings(id) VALUES (true) ON CONFLICT DO NOTHING;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS allow_half boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.is_store_manager() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT public.has_role(auth.uid(),'admin') OR public.is_platform_admin() OR EXISTS(SELECT 1 FROM public.store_administrators WHERE user_id=auth.uid()) $$;

CREATE OR REPLACE FUNCTION public.save_store_settings(p_number text, p_name text, p_rate numeric, p_sar_pricing boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN
IF NOT (public.has_role(auth.uid(),'admin') OR public.is_platform_admin()) THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF trim(coalesce(p_number,'')) !~ '^[0-9]{3,20}$' OR length(trim(coalesce(p_name,'')))<3 OR length(p_name)>150 THEN RAISE EXCEPTION 'أدخل رقم نقطة واسم نقطة صحيحين'; END IF;
IF p_rate IS NULL OR p_rate<0 OR p_rate>100000 THEN RAISE EXCEPTION 'سعر الصرف غير صالح'; END IF;
UPDATE public.store_settings SET haseb_point_number=trim(p_number),haseb_point_name=trim(p_name),sar_rate=p_rate,sar_pricing=coalesce(p_sar_pricing,false),updated_at=now() WHERE id;
END $$;

CREATE OR REPLACE FUNCTION public.apply_sar_rate() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ DECLARE r numeric; n integer; BEGIN
IF NOT public.is_store_manager() THEN RAISE EXCEPTION 'غير مصرح'; END IF;
SELECT sar_rate INTO r FROM public.store_settings WHERE id; IF r IS NULL OR r<=0 THEN RAISE EXCEPTION 'أدخل سعر الصرف أولاً'; END IF;
UPDATE public.products SET price_yer=round(price_sar*r) WHERE price_sar>0; GET DIAGNOSTICS n=ROW_COUNT; RETURN n; END $$;

DROP POLICY IF EXISTS "Admins delete products" ON public.products;
DROP POLICY IF EXISTS "Admins insert products" ON public.products;
DROP POLICY IF EXISTS "Admins update products" ON public.products;
CREATE POLICY "Managers delete products" ON public.products FOR DELETE TO authenticated USING (public.is_store_manager());
CREATE POLICY "Managers insert products" ON public.products FOR INSERT TO authenticated WITH CHECK (public.is_store_manager());
CREATE POLICY "Managers update products" ON public.products FOR UPDATE TO authenticated USING (public.is_store_manager());

CREATE POLICY "Limited administrator credit accounts" ON public.credit_accounts FOR SELECT TO authenticated USING (public.is_store_manager());
CREATE POLICY "Limited administrator credit ledger" ON public.credit_ledger FOR SELECT TO authenticated USING (public.is_store_manager());
CREATE POLICY "Limited administrator profiles" ON public.profiles FOR SELECT TO authenticated USING (public.is_store_manager());

CREATE OR REPLACE FUNCTION public.request_credit(p_user uuid, p_limit numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$ BEGIN
IF NOT public.is_store_manager() THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF p_limit IS NULL OR p_limit<=0 OR p_limit>1000000000 OR p_limit<>round(p_limit,2) OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user) THEN RAISE EXCEPTION 'العميل أو السقف غير صالح'; END IF;
INSERT INTO public.credit_accounts(user_id,credit_limit,requested_limit,requested_by) VALUES(p_user,0,p_limit,auth.uid()) ON CONFLICT(user_id) DO UPDATE SET requested_limit=excluded.requested_limit,requested_by=auth.uid(),status=CASE WHEN credit_accounts.status='approved' THEN 'approved' ELSE 'pending' END,updated_at=now();
END $function$;

CREATE OR REPLACE FUNCTION public.record_credit_payment(p_user uuid, p_amount numeric, p_reference text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$ DECLARE v_balance numeric; BEGIN
IF NOT public.is_store_manager() THEN RAISE EXCEPTION 'غير مصرح'; END IF;
IF p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2) OR length(trim(coalesce(p_reference,'')))<3 OR length(p_reference)>100 THEN RAISE EXCEPTION 'المبلغ أو المرجع غير صالح'; END IF;
SELECT balance INTO v_balance FROM public.credit_accounts WHERE user_id=p_user FOR UPDATE;
IF NOT FOUND OR p_amount>v_balance THEN RAISE EXCEPTION 'السداد يتجاوز الدين الحالي'; END IF;
INSERT INTO public.credit_ledger(user_id,kind,amount,reference,actor_id) VALUES(p_user,'payment',p_amount,trim(p_reference),auth.uid());
UPDATE public.credit_accounts SET balance=balance-p_amount,updated_at=now() WHERE user_id=p_user;
END $function$;

CREATE OR REPLACE FUNCTION public.place_order(p_items jsonb, p_zone text, p_neighborhood text, p_phone text, p_notes text, p_method text, p_courier_name text, p_courier_phone text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_order public.orders; v_item jsonb; v_p public.products; v_qty int; v_half boolean; v_py numeric; v_ps numeric; v_cartons int; v_sub_y numeric := 0; v_sub_s numeric := 0; v_fee_y numeric; v_fee_s numeric; v_name text; v_status text; v_ry numeric; v_rs numeric; v_cy numeric; v_cs numeric; v_rate numeric;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول أولاً'; END IF;
 IF p_items IS NULL OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)=0 OR jsonb_array_length(p_items)>200 THEN RAISE EXCEPTION 'السلة غير صالحة'; END IF;
 IF p_method IS NULL OR p_method NOT IN ('haseb','credit') THEN RAISE EXCEPTION 'طريقة دفع غير صالحة'; END IF;
 IF p_method='credit' AND NOT public.has_role(v_uid,'credit') THEN RAISE EXCEPTION 'الطلب بالأجل للعملاء المعتمدين فقط'; END IF;
 IF coalesce(length(regexp_replace(p_phone,'[^0-9]','','g')),0)<7 THEN RAISE EXCEPTION 'رقم الجوال مطلوب'; END IF;
 IF p_zone='free' THEN v_fee_y := 0;
 ELSIF p_zone ~ '^[0-9]{3,7}$' THEN v_fee_y := p_zone::numeric; IF v_fee_y<500 OR v_fee_y>1000000 THEN RAISE EXCEPTION 'أجرة التوصيل تبدأ من 500 ريال'; END IF;
 ELSE v_fee_y := 1500; END IF;
 SELECT nullif(sar_rate,0) INTO v_rate FROM public.store_settings WHERE id;
 v_fee_s := CASE WHEN v_fee_y=0 THEN 0 ELSE round(v_fee_y/coalesce(v_rate,375),2) END;
 v_status := CASE WHEN p_method='credit' THEN 'confirmed' ELSE 'awaiting_payment' END;
 SELECT coalesce(nullif(shop_name,''),nullif(full_name,''),'عميل') INTO v_name FROM public.profiles WHERE id=v_uid;
 INSERT INTO public.orders(user_id,customer_name,phone,neighborhood,delivery_zone,delivery_fee_yer,delivery_fee_sar,payment_method,status,notes,courier_name,courier_phone) VALUES(v_uid,coalesce(v_name,'عميل'),trim(p_phone),coalesce(p_neighborhood,''),CASE WHEN v_fee_y=0 THEN 'free' ELSE 'paid' END,v_fee_y,v_fee_s,p_method,v_status,nullif(trim(coalesce(p_notes,'')),''),p_courier_name,p_courier_phone) RETURNING * INTO v_order;
 FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
  v_qty := (v_item->>'quantity')::int; v_half := coalesce((v_item->>'is_half')::boolean,false);
  IF v_qty IS NULL OR v_qty<1 OR v_qty>1000 THEN RAISE EXCEPTION 'كمية غير صالحة'; END IF;
  SELECT * INTO v_p FROM public.products WHERE id=(v_item->>'product_id')::bigint FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'منتج غير موجود'; END IF;
  IF v_half AND NOT v_p.allow_half THEN RAISE EXCEPTION 'نصف الكرتون غير متاح لـ "%"',v_p.name; END IF;
  v_cartons := CASE WHEN v_half THEN ceil(v_qty/2.0)::int ELSE v_qty END;
  IF v_p.stock_cartons<v_cartons THEN RAISE EXCEPTION 'الكمية المطلوبة من "%" غير متوفرة',v_p.name; END IF;
  v_py := CASE WHEN v_half THEN v_p.price_yer/2 ELSE v_p.price_yer END;
  v_ps := CASE WHEN v_half THEN v_p.price_sar/2 ELSE v_p.price_sar END;
  INSERT INTO public.order_items(order_id,product_id,name,unit_title,is_half,quantity,price_yer,price_sar) VALUES(v_order.id,v_p.id,v_p.name,CASE WHEN v_half THEN 'نصف '||v_p.unit_type ELSE v_p.unit_type END,v_half,v_qty,v_py,v_ps);
  UPDATE public.products SET stock_cartons=stock_cartons-v_cartons,sales_count=sales_count+v_qty WHERE id=v_p.id;
  v_sub_y := v_sub_y+v_py*v_qty; v_sub_s := v_sub_s+v_ps*v_qty;
 END LOOP;
 v_ry := public.commission_rate(v_sub_y+v_fee_y,'YER',p_method); v_rs := public.commission_rate(v_sub_s+v_fee_s,'SAR',p_method);
 v_cy := round((v_sub_y+v_fee_y)*v_ry,2); v_cs := round((v_sub_s+v_fee_s)*v_rs,2);
 IF v_sub_y<=0 OR v_sub_s<=0 THEN RAISE EXCEPTION 'أسعار المنتجات غير صالحة'; END IF;
 UPDATE public.order_items SET price_yer=price_yer*(1+v_cy/v_sub_y),price_sar=price_sar*(1+v_cs/v_sub_s) WHERE order_id=v_order.id;
 INSERT INTO public.order_financials(order_id,base_yer,base_sar,rate_yer,rate_sar,commission_yer,commission_sar) VALUES(v_order.id,v_sub_y+v_fee_y,v_sub_s+v_fee_s,v_ry,v_rs,v_cy,v_cs);
 v_sub_y := v_sub_y+v_cy; v_sub_s := v_sub_s+v_cs;
 UPDATE public.orders SET subtotal_yer=v_sub_y,subtotal_sar=v_sub_s,total_yer=v_sub_y+v_fee_y,total_sar=v_sub_s+v_fee_s WHERE id=v_order.id;
 RETURN jsonb_build_object('id',v_order.id,'order_number',v_order.order_number);
END $function$;

CREATE OR REPLACE FUNCTION public.whatsapp_enqueue_order()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE kind text; params jsonb; target text; pt text; BEGIN
IF NEW.total_yer<=0 THEN RETURN NEW; END IF;
SELECT haseb_point_number INTO pt FROM public.store_settings WHERE id;
IF OLD.total_yer=0 THEN kind:='order_invoice'; target:=public.whatsapp_digits(NEW.phone); IF NEW.payment_method='credit' THEN kind:='order_status_update'; params:=jsonb_build_array(NEW.customer_name,NEW.order_number,'مؤكد - قيد التجهيز','يحدد المتجر المندوب لاحقاً'); ELSE params:=jsonb_build_array(NEW.customer_name,NEW.order_number,NEW.total_yer::text,coalesce(pt,'1744368')); END IF;
ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.courier_phone IS DISTINCT FROM OLD.courier_phone THEN kind:='order_status_update';target:=public.whatsapp_digits(NEW.phone);params:=jsonb_build_array(NEW.customer_name,NEW.order_number,CASE NEW.status WHEN 'payment_review' THEN 'جاري التحقق من الدفع' WHEN 'confirmed' THEN 'مؤكد - قيد التجهيز' WHEN 'delivered' THEN 'تم التسليم' WHEN 'cancelled' THEN 'ملغي' ELSE 'بانتظار الدفع' END,coalesce(nullif(NEW.courier_name,''),'يحدد المتجر المندوب لاحقاً')||' '||coalesce(NEW.courier_phone,'')); ELSE RETURN NEW; END IF;
INSERT INTO public.whatsapp_jobs(dedupe_key,order_id,recipient,payload) VALUES(NEW.id::text||':'||kind||':'||NEW.status||':'||coalesce(NEW.courier_phone,''),NEW.id,target,jsonb_build_object('template',kind,'values',params)) ON CONFLICT DO NOTHING;
IF NEW.status IN ('payment_review','confirmed','delivered','cancelled') THEN INSERT INTO public.whatsapp_jobs(dedupe_key,order_id,recipient,payload) VALUES(NEW.id::text||':merchant:'||NEW.status,NEW.id,'967736520627',jsonb_build_object('template','merchant_order_alert','values',jsonb_build_array(NEW.order_number,NEW.customer_name,NEW.total_yer::text,CASE NEW.status WHEN 'payment_review' THEN 'جاري التحقق من الدفع' WHEN 'confirmed' THEN 'مؤكد - قيد التجهيز' WHEN 'delivered' THEN 'تم التسليم' ELSE 'ملغي' END))) ON CONFLICT DO NOTHING; END IF;
RETURN NEW; END $function$;

CREATE OR REPLACE FUNCTION public.reset_store_operations() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN
IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'للمدير الكامل فقط'; END IF;
DELETE FROM public.whatsapp_jobs WHERE id IS NOT NULL;
DELETE FROM public.whatsapp_status_events WHERE delivery_id IS NOT NULL;
DELETE FROM public.whatsapp_inbound_messages WHERE id IS NOT NULL;
DELETE FROM public.whatsapp_webhook_events WHERE delivery_id IS NOT NULL;
DELETE FROM public.credit_ledger WHERE id IS NOT NULL;
DELETE FROM public.credit_accounts WHERE user_id IS NOT NULL;
DELETE FROM public.payment_receipts WHERE id IS NOT NULL;
DELETE FROM public.receipt_checks WHERE id IS NOT NULL;
DELETE FROM public.order_financials WHERE order_id IS NOT NULL;
DELETE FROM public.order_items WHERE id IS NOT NULL;
DELETE FROM public.orders WHERE id IS NOT NULL;
DELETE FROM public.store_administrators WHERE user_id IS NOT NULL;
DELETE FROM auth.users WHERE id NOT IN (SELECT user_id FROM public.platform_admins);
UPDATE public.products SET sales_count=0 WHERE id IS NOT NULL;
ALTER SEQUENCE public.order_number_seq RESTART WITH 1;
END $$;
REVOKE ALL ON FUNCTION public.reset_store_operations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_store_operations() TO authenticated;