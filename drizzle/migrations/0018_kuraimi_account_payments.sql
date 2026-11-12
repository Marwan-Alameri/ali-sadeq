ALTER TABLE public.store_settings
  ADD COLUMN kuraimi_yer_account_number text NOT NULL DEFAULT '',
  ADD COLUMN kuraimi_yer_account_name text NOT NULL DEFAULT '',
  ADD COLUMN kuraimi_sar_account_number text NOT NULL DEFAULT '',
  ADD COLUMN kuraimi_sar_account_name text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.save_payment_settings(p_number text, p_name text, p_rate numeric, p_sar_pricing boolean, p_yer_number text, p_yer_name text, p_sar_number text, p_sar_name text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.is_platform_admin()) THEN RAISE EXCEPTION 'غير مصرح'; END IF;
  IF trim(coalesce(p_number,'')) !~ '^[0-9]{3,20}$' OR length(trim(coalesce(p_name,'')))<3 OR length(p_name)>150 THEN RAISE EXCEPTION 'أدخل رقم نقطة واسم نقطة صحيحين'; END IF;
  IF p_rate IS NULL OR p_rate<0 OR p_rate>100000 THEN RAISE EXCEPTION 'سعر الصرف غير صالح'; END IF;
  IF (trim(coalesce(p_yer_number,''))='') <> (trim(coalesce(p_yer_name,''))='') OR (trim(coalesce(p_yer_number,''))<>'' AND (trim(p_yer_number) !~ '^[0-9]{3,30}$' OR length(trim(p_yer_name))<3 OR length(p_yer_name)>150)) THEN RAISE EXCEPTION 'أدخل رقم واسم حساب الريال اليمني معاً بشكل صحيح'; END IF;
  IF (trim(coalesce(p_sar_number,''))='') <> (trim(coalesce(p_sar_name,''))='') OR (trim(coalesce(p_sar_number,''))<>'' AND (trim(p_sar_number) !~ '^[0-9]{3,30}$' OR length(trim(p_sar_name))<3 OR length(p_sar_name)>150)) THEN RAISE EXCEPTION 'أدخل رقم واسم حساب الريال السعودي معاً بشكل صحيح'; END IF;
  UPDATE public.store_settings SET haseb_point_number=trim(p_number),haseb_point_name=trim(p_name),sar_rate=p_rate,sar_pricing=coalesce(p_sar_pricing,false),kuraimi_yer_account_number=trim(coalesce(p_yer_number,'')),kuraimi_yer_account_name=trim(coalesce(p_yer_name,'')),kuraimi_sar_account_number=trim(coalesce(p_sar_number,'')),kuraimi_sar_account_name=trim(coalesce(p_sar_name,'')),updated_at=now() WHERE id;
END $function$;

CREATE OR REPLACE FUNCTION public.place_order(p_items jsonb, p_zone text, p_neighborhood text, p_phone text, p_notes text, p_method text, p_courier_name text, p_courier_phone text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_uid uuid := auth.uid(); v_order public.orders; v_item jsonb; v_p public.products; v_qty int; v_half boolean; v_piece boolean; v_py numeric; v_ps numeric; v_cartons int; v_sub_y numeric := 0; v_sub_s numeric := 0; v_fee_y numeric; v_fee_s numeric; v_name text; v_status text; v_ry numeric; v_rs numeric; v_cy numeric; v_cs numeric; v_rate numeric; v_title text; v_settings public.store_settings;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول أولاُ'; END IF;
 IF p_items IS NULL OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)=0 OR jsonb_array_length(p_items)>200 THEN RAISE EXCEPTION 'السلة غير صالحة'; END IF;
 IF p_method IS NULL OR p_method NOT IN ('haseb','credit','kuraimi_yer','kuraimi_sar') THEN RAISE EXCEPTION 'طريقة دفع غير صالحة'; END IF;
 IF p_method='credit' AND NOT public.has_role(v_uid,'credit') THEN RAISE EXCEPTION 'الطلب بالأجل للعملاء المعتمدين فقط'; END IF;
 IF coalesce(length(regexp_replace(p_phone,'[^0-9]','','g')),0)<7 THEN RAISE EXCEPTION 'رقم الجوال مطلوب'; END IF;
 SELECT * INTO v_settings FROM public.store_settings WHERE id;
 IF p_method='kuraimi_yer' AND (v_settings.kuraimi_yer_account_number='' OR v_settings.kuraimi_yer_account_name='') THEN RAISE EXCEPTION 'لم يضبط المتجر حساب الكريمي بالريال اليمني بعد'; END IF;
 IF p_method='kuraimi_sar' AND (v_settings.kuraimi_sar_account_number='' OR v_settings.kuraimi_sar_account_name='') THEN RAISE EXCEPTION 'لم يضبط المتجر حساب الكريمي بالريال السعودي بعد'; END IF;
 IF p_method='kuraimi_sar' THEN v_fee_y:=0; v_fee_s:=0;
 ELSE
  IF p_zone='free' THEN v_fee_y := 0;
  ELSIF p_zone ~ '^[0-9]{3,7}$' THEN v_fee_y := p_zone::numeric; IF v_fee_y<500 OR v_fee_y>1000000 THEN RAISE EXCEPTION 'أجرة التوصيل تبدأ من 500 ريال'; END IF;
  ELSE v_fee_y := 1500; END IF;
  v_fee_s := CASE WHEN v_fee_y=0 THEN 0 ELSE round(v_fee_y/coalesce(nullif(v_settings.sar_rate,0),375),2) END;
 END IF;
 v_status := CASE WHEN p_method='credit' THEN 'confirmed' ELSE 'awaiting_payment' END;
 SELECT coalesce(nullif(shop_name,''),nullif(full_name,''),'عميل') INTO v_name FROM public.profiles WHERE id=v_uid;
 INSERT INTO public.orders(user_id,customer_name,phone,neighborhood,delivery_zone,delivery_fee_yer,delivery_fee_sar,payment_method,status,notes,courier_name,courier_phone) VALUES(v_uid,coalesce(v_name,'عميل'),trim(p_phone),coalesce(p_neighborhood,''),CASE WHEN p_method='kuraimi_sar' THEN 'courier_on_arrival' WHEN v_fee_y=0 THEN 'free' ELSE 'paid' END,v_fee_y,v_fee_s,p_method,v_status,nullif(trim(coalesce(p_notes,'')),''),p_courier_name,p_courier_phone) RETURNING * INTO v_order;
 FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
  v_qty := (v_item->>'quantity')::int; v_half := coalesce((v_item->>'is_half')::boolean,false); v_piece := coalesce((v_item->>'is_piece')::boolean,false);
  IF v_qty IS NULL OR v_qty<1 OR v_qty>10000 THEN RAISE EXCEPTION 'كمية غير صالحة'; END IF;
  IF v_half AND v_piece THEN RAISE EXCEPTION 'وحدة غير صالحة'; END IF;
  SELECT * INTO v_p FROM public.products WHERE id=(v_item->>'product_id')::bigint FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'منتج غير موجود'; END IF;
  IF v_half AND NOT v_p.allow_half THEN RAISE EXCEPTION 'نصف الكرتون غير متاح لـ "%"',v_p.name; END IF;
  IF v_piece AND NOT v_p.allow_piece THEN RAISE EXCEPTION 'البيع بالوحدة غير متاح لـ "%"',v_p.name; END IF;
  v_cartons := CASE WHEN v_half THEN ceil(v_qty/2.0)::int WHEN v_piece THEN ceil(v_qty::numeric/v_p.pieces_per_carton)::int ELSE v_qty END;
  IF v_p.stock_cartons<v_cartons THEN RAISE EXCEPTION 'الكمية المطلوبة من "%" غير متوفرة',v_p.name; END IF;
  v_py := CASE WHEN v_half THEN v_p.price_yer/2 WHEN v_piece THEN v_p.piece_price_yer ELSE v_p.price_yer END;
  v_ps := CASE WHEN v_half THEN v_p.price_sar/2 WHEN v_piece THEN v_p.piece_price_sar ELSE v_p.price_sar END;
  IF p_method='kuraimi_sar' AND v_ps<=0 THEN RAISE EXCEPTION 'المنتج "%" غير مسعر بالريال السعودي؛ احذفه من السلة أو اختر الدفع بالريال اليمني',v_p.name; END IF;
  v_title := CASE WHEN v_half THEN 'نصف '||v_p.unit_type WHEN v_piece THEN v_p.piece_label ELSE v_p.unit_type END;
  INSERT INTO public.order_items(order_id,product_id,name,unit_title,is_half,is_piece,cartons_reserved,quantity,price_yer,price_sar) VALUES(v_order.id,v_p.id,v_p.name,v_title,v_half,v_piece,v_cartons,v_qty,v_py,v_ps);
  UPDATE public.products SET stock_cartons=stock_cartons-v_cartons,sales_count=sales_count+v_qty WHERE id=v_p.id;
  v_sub_y := v_sub_y+v_py*v_qty; v_sub_s := v_sub_s+v_ps*v_qty;
 END LOOP;
 IF v_sub_s<=0 THEN v_sub_s := 0; v_fee_s := 0; END IF;
 v_ry := public.commission_rate(v_sub_y+v_fee_y,'YER',p_method); v_rs := public.commission_rate(v_sub_s+v_fee_s,'SAR',p_method);
 v_cy := round((v_sub_y+v_fee_y)*v_ry,2); v_cs := round((v_sub_s+v_fee_s)*v_rs,2);
 IF v_sub_y<=0 THEN RAISE EXCEPTION 'أسعار المنتجات غير صالحة'; END IF;
 IF p_method='kuraimi_sar' AND v_sub_s<=0 THEN RAISE EXCEPTION 'لا توجد أسعار سعودية صالحة لهذه السلة'; END IF;
 UPDATE public.order_items SET price_yer=price_yer*(1+v_cy/v_sub_y), price_sar=CASE WHEN v_sub_s>0 THEN price_sar*(1+v_cs/v_sub_s) ELSE 0 END WHERE order_id=v_order.id;
 INSERT INTO public.order_financials(order_id,base_yer,base_sar,rate_yer,rate_sar,commission_yer,commission_sar) VALUES(v_order.id,v_sub_y+v_fee_y,v_sub_s+v_fee_s,v_ry,v_rs,v_cy,v_cs);
 v_sub_y := v_sub_y+v_cy; v_sub_s := v_sub_s+v_cs;
 UPDATE public.orders SET subtotal_yer=v_sub_y,subtotal_sar=v_sub_s,total_yer=v_sub_y+v_fee_y,total_sar=v_sub_s+v_fee_s,delivery_fee_sar=v_fee_s WHERE id=v_order.id;
 RETURN jsonb_build_object('id',v_order.id,'order_number',v_order.order_number);
END $function$;

CREATE OR REPLACE FUNCTION public.finalize_payment_receipt(p_order uuid, p_user uuid, p_path text, p_hash text, p_ref text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
 PERFORM 1 FROM public.orders WHERE id=p_order AND user_id=p_user AND status='awaiting_payment' AND payment_method IN ('haseb','kuraimi_yer','kuraimi_sar') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'لا يمكن تحديث هذا الطلب'; END IF;
 INSERT INTO public.payment_receipts(order_id,user_id,storage_path,image_hash,reference) VALUES(p_order,p_user,p_path,p_hash,p_ref);
 UPDATE public.orders SET payment_ref=p_ref,status='payment_review',updated_at=now() WHERE id=p_order;
END $function$;

CREATE OR REPLACE FUNCTION public.submit_payment(p_order_id uuid, p_ref text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.payment_receipts WHERE order_id=p_order_id AND user_id=auth.uid() AND reference=trim(p_ref)) THEN RAISE EXCEPTION 'يجب رفع سند إتمام تحويل صالح ومطابق لرقم العملية'; END IF;
 UPDATE public.orders SET payment_ref=trim(p_ref),status='payment_review',updated_at=now() WHERE id=p_order_id AND user_id=auth.uid() AND payment_method IN ('haseb','kuraimi_yer','kuraimi_sar') AND status='awaiting_payment';
 IF NOT FOUND THEN RAISE EXCEPTION 'لا يمكن تحديث هذا الطلب'; END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.whatsapp_enqueue_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE kind text; params jsonb; target text; pt text; amount_text text; destination_text text; s public.store_settings;
BEGIN
 IF NEW.total_yer<=0 THEN RETURN NEW; END IF;
 SELECT * INTO s FROM public.store_settings WHERE id;
 pt:=s.haseb_point_number;
 amount_text:=CASE WHEN NEW.payment_method='kuraimi_sar' THEN NEW.total_sar::text||' ريال سعودي' ELSE NEW.total_yer::text||' ريال يمني' END;
 destination_text:=CASE NEW.payment_method WHEN 'kuraimi_yer' THEN 'خدمة حساب بالريال اليمني - بنك الكريمي، حساب '||s.kuraimi_yer_account_name||' رقم '||s.kuraimi_yer_account_number WHEN 'kuraimi_sar' THEN 'خدمة حساب بالريال السعودي - بنك الكريمي، حساب '||s.kuraimi_sar_account_name||' رقم '||s.kuraimi_sar_account_number||'؛ أجرة المندوب تدفع بالريال اليمني عند الوصول' ELSE 'خدمة حاسب - بنك الكريمي على الرقم '||coalesce(pt,'1744368') END;
 IF OLD.total_yer=0 THEN kind:='order_invoice'; target:=public.whatsapp_digits(NEW.phone);
  IF NEW.payment_method='credit' THEN kind:='order_status_update'; params:=jsonb_build_array(NEW.customer_name,NEW.order_number,'مؤكد - قيد التجهيز','يحدد المتجر المندوب لاحقاً');
  ELSE params:=jsonb_build_array(NEW.customer_name,NEW.order_number,amount_text,destination_text); END IF;
 ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.courier_phone IS DISTINCT FROM OLD.courier_phone THEN kind:='order_status_update';target:=public.whatsapp_digits(NEW.phone);params:=jsonb_build_array(NEW.customer_name,NEW.order_number,CASE NEW.status WHEN 'payment_review' THEN 'جاري التحقق من الدفع' WHEN 'confirmed' THEN 'مؤكد - قيد التجهيز' WHEN 'delivered' THEN 'تم التسليم' WHEN 'cancelled' THEN 'ملغي' ELSE 'بانتظار الدفع' END,coalesce(nullif(NEW.courier_name,''),'يحدد المتجر المندوب لاحقاً')||' '||coalesce(NEW.courier_phone,'')); ELSE RETURN NEW; END IF;
 INSERT INTO public.whatsapp_jobs(dedupe_key,order_id,recipient,payload) VALUES(NEW.id::text||':'||kind||':'||NEW.status||':'||coalesce(NEW.courier_phone,''),NEW.id,target,jsonb_build_object('template',kind,'values',params)) ON CONFLICT DO NOTHING;
 IF NEW.status IN ('payment_review','confirmed','delivered','cancelled') THEN INSERT INTO public.whatsapp_jobs(dedupe_key,order_id,recipient,payload) VALUES(NEW.id::text||':merchant:'||NEW.status,NEW.id,'967770414539',jsonb_build_object('template','merchant_order_alert','values',jsonb_build_array(NEW.order_number,NEW.customer_name,amount_text,CASE NEW.status WHEN 'payment_review' THEN 'جاري التحقق من الدفع' WHEN 'confirmed' THEN 'مؤكد - قيد التجهيز' WHEN 'delivered' THEN 'تم التسليم' ELSE 'ملغي' END))) ON CONFLICT DO NOTHING; END IF;
 RETURN NEW;
END $function$;