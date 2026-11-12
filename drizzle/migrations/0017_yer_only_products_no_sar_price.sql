-- Products priced only in YER carry no Saudi price: SAR becomes 0 and is never derived.
CREATE OR REPLACE FUNCTION public.validate_product_values() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF length(trim(NEW.name))=0 OR length(NEW.name)>200 OR length(trim(NEW.unit_type))=0 OR NEW.stock_cartons<0 OR NEW.price_yer<=0 THEN RAISE EXCEPTION 'أدخل اسماً وسعراً بالريال اليمني موجباً ومخزوناُ غير سالب'; END IF;
IF NEW.yer_fixed THEN
  NEW.price_sar := 0;
  NEW.piece_price_sar := 0;
ELSIF NEW.price_sar<=0 THEN
  RAISE EXCEPTION 'أدخل سعراً بالريال السعودي أو فعّل تسعيراً ثابتاً بالريال اليمني';
END IF;
IF NEW.allow_piece AND (NEW.pieces_per_carton<2 OR NEW.pieces_per_carton>10000 OR NEW.piece_price_yer<=0 OR length(trim(NEW.piece_label))=0 OR length(NEW.piece_label)>30) THEN RAISE EXCEPTION 'أدخل اسم الوحدة الصغيرة وعددها في الكرتون (2 أو أكثر) وسعرها'; END IF;
IF NEW.allow_piece AND NOT NEW.yer_fixed AND NEW.piece_price_sar<=0 THEN RAISE EXCEPTION 'أدخل سعراً للوحدة الصغيرة بالريال السعودي أو فعّل تسعيراً ثابتاً بالريال اليمني'; END IF;
RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.place_order(p_items jsonb, p_zone text, p_neighborhood text, p_phone text, p_notes text, p_method text, p_courier_name text, p_courier_phone text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_order public.orders; v_item jsonb; v_p public.products; v_qty int; v_half boolean; v_piece boolean; v_py numeric; v_ps numeric; v_cartons int; v_sub_y numeric := 0; v_sub_s numeric := 0; v_fee_y numeric; v_fee_s numeric; v_name text; v_status text; v_ry numeric; v_rs numeric; v_cy numeric; v_cs numeric; v_rate numeric; v_title text;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول أولاُ'; END IF;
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
  v_title := CASE WHEN v_half THEN 'نصف '||v_p.unit_type WHEN v_piece THEN v_p.piece_label ELSE v_p.unit_type END;
  INSERT INTO public.order_items(order_id,product_id,name,unit_title,is_half,is_piece,cartons_reserved,quantity,price_yer,price_sar) VALUES(v_order.id,v_p.id,v_p.name,v_title,v_half,v_piece,v_cartons,v_qty,v_py,v_ps);
  UPDATE public.products SET stock_cartons=stock_cartons-v_cartons,sales_count=sales_count+v_qty WHERE id=v_p.id;
  v_sub_y := v_sub_y+v_py*v_qty; v_sub_s := v_sub_s+v_ps*v_qty;
 END LOOP;
 -- No Saudi-priced line means no Saudi side at all: the fee is not converted either.
 IF v_sub_s<=0 THEN v_sub_s := 0; v_fee_s := 0; END IF;
 v_ry := public.commission_rate(v_sub_y+v_fee_y,'YER',p_method); v_rs := public.commission_rate(v_sub_s+v_fee_s,'SAR',p_method);
 v_cy := round((v_sub_y+v_fee_y)*v_ry,2); v_cs := round((v_sub_s+v_fee_s)*v_rs,2);
 IF v_sub_y<=0 THEN RAISE EXCEPTION 'أسعار المنتجات غير صالحة'; END IF;
 UPDATE public.order_items SET price_yer=price_yer*(1+v_cy/v_sub_y), price_sar=CASE WHEN v_sub_s>0 THEN price_sar*(1+v_cs/v_sub_s) ELSE 0 END WHERE order_id=v_order.id;
 INSERT INTO public.order_financials(order_id,base_yer,base_sar,rate_yer,rate_sar,commission_yer,commission_sar) VALUES(v_order.id,v_sub_y+v_fee_y,v_sub_s+v_fee_s,v_ry,v_rs,v_cy,v_cs);
 v_sub_y := v_sub_y+v_cy; v_sub_s := v_sub_s+v_cs;
 UPDATE public.orders SET subtotal_yer=v_sub_y,subtotal_sar=v_sub_s,total_yer=v_sub_y+v_fee_y,total_sar=v_sub_s+v_fee_s,delivery_fee_sar=v_fee_s WHERE id=v_order.id;
 RETURN jsonb_build_object('id',v_order.id,'order_number',v_order.order_number);
END $function$;