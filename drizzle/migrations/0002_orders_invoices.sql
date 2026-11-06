CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 100001;

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE DEFAULT ('AS-' || nextval('public.order_number_seq')::text),
  user_id uuid NOT NULL,
  customer_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  neighborhood text NOT NULL DEFAULT '',
  delivery_zone text NOT NULL DEFAULT 'free',
  delivery_fee_yer numeric NOT NULL DEFAULT 0,
  delivery_fee_sar numeric NOT NULL DEFAULT 0,
  subtotal_yer numeric NOT NULL DEFAULT 0,
  subtotal_sar numeric NOT NULL DEFAULT 0,
  total_yer numeric NOT NULL DEFAULT 0,
  total_sar numeric NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'haseb',
  payment_ref text,
  status text NOT NULL DEFAULT 'awaiting_payment',
  notes text,
  courier_name text,
  courier_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.order_items (
  id bigserial PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id bigint,
  name text NOT NULL,
  unit_title text NOT NULL,
  is_half boolean NOT NULL DEFAULT false,
  quantity integer NOT NULL,
  price_yer numeric NOT NULL,
  price_sar numeric NOT NULL
);
CREATE INDEX ON public.orders(user_id, created_at DESC);
CREATE INDEX ON public.order_items(order_id);

GRANT SELECT ON public.orders TO authenticated;
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.orders TO service_role;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own or admin read orders" ON public.orders FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own or admin read items" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));

CREATE OR REPLACE FUNCTION public.place_order(
  p_items jsonb, p_zone text, p_neighborhood text, p_phone text, p_notes text,
  p_method text, p_courier_name text, p_courier_phone text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders;
  v_item jsonb; v_p public.products;
  v_qty int; v_half boolean; v_py numeric; v_ps numeric; v_cartons int;
  v_sub_y numeric := 0; v_sub_s numeric := 0; v_fee_y numeric; v_fee_s numeric;
  v_name text; v_status text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول أولاً'; END IF;
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN RAISE EXCEPTION 'السلة فارغة'; END IF;
  IF p_method NOT IN ('haseb','credit') THEN RAISE EXCEPTION 'طريقة دفع غير صالحة'; END IF;
  IF p_method = 'credit' AND NOT public.has_role(v_uid, 'credit') THEN RAISE EXCEPTION 'الطلب بالأجل للعملاء المعتمدين فقط'; END IF;
  IF coalesce(length(trim(p_phone)),0) < 7 THEN RAISE EXCEPTION 'رقم الجوال مطلوب'; END IF;

  v_fee_y := CASE WHEN p_zone = 'free' THEN 0 ELSE 1500 END;
  v_fee_s := CASE WHEN p_zone = 'free' THEN 0 ELSE 4 END;
  v_status := CASE WHEN p_method = 'credit' THEN 'confirmed' ELSE 'awaiting_payment' END;
  SELECT coalesce(nullif(shop_name,''), nullif(full_name,''), 'عميل') INTO v_name FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.orders(user_id, customer_name, phone, neighborhood, delivery_zone, delivery_fee_yer, delivery_fee_sar, payment_method, status, notes, courier_name, courier_phone)
  VALUES (v_uid, coalesce(v_name,'عميل'), trim(p_phone), coalesce(p_neighborhood,''), CASE WHEN p_zone='free' THEN 'free' ELSE 'paid' END, v_fee_y, v_fee_s, p_method, v_status, nullif(trim(coalesce(p_notes,'')),''), p_courier_name, p_courier_phone)
  RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::int;
    v_half := coalesce((v_item->>'is_half')::boolean, false);
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 1000 THEN RAISE EXCEPTION 'كمية غير صالحة'; END IF;
    SELECT * INTO v_p FROM public.products WHERE id = (v_item->>'product_id')::bigint FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'منتج غير موجود'; END IF;
    v_cartons := CASE WHEN v_half THEN ceil(v_qty / 2.0)::int ELSE v_qty END;
    IF v_p.stock_cartons < v_cartons THEN RAISE EXCEPTION 'الكمية المطلوبة من "%" غير متوفرة', v_p.name; END IF;
    v_py := CASE WHEN v_half THEN ceil(v_p.price_yer / 2) + 500 ELSE v_p.price_yer END;
    v_ps := CASE WHEN v_half THEN ceil(v_p.price_sar / 2) + 2 ELSE v_p.price_sar END;
    INSERT INTO public.order_items(order_id, product_id, name, unit_title, is_half, quantity, price_yer, price_sar)
    VALUES (v_order.id, v_p.id, v_p.name, CASE WHEN v_half THEN 'نصف ' || v_p.unit_type ELSE v_p.unit_type END, v_half, v_qty, v_py, v_ps);
    UPDATE public.products SET stock_cartons = stock_cartons - v_cartons, sales_count = sales_count + v_qty WHERE id = v_p.id;
    v_sub_y := v_sub_y + v_py * v_qty;
    v_sub_s := v_sub_s + v_ps * v_qty;
  END LOOP;

  UPDATE public.orders SET subtotal_yer = v_sub_y, subtotal_sar = v_sub_s,
    total_yer = v_sub_y + v_fee_y, total_sar = v_sub_s + v_fee_s
  WHERE id = v_order.id;
  RETURN jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number);
END $$;

CREATE OR REPLACE FUNCTION public.submit_payment(p_order_id uuid, p_ref text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(length(trim(p_ref)),0) < 3 THEN RAISE EXCEPTION 'أدخل رقم عملية حاسب'; END IF;
  UPDATE public.orders SET payment_ref = trim(p_ref), status = 'payment_review', updated_at = now()
  WHERE id = p_order_id AND user_id = auth.uid() AND status IN ('awaiting_payment','payment_review');
  IF NOT FOUND THEN RAISE EXCEPTION 'لا يمكن تحديث هذا الطلب'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_order_status(p_order_id uuid, p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_old text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'غير مصرح'; END IF;
  IF p_status NOT IN ('awaiting_payment','payment_review','confirmed','delivered','cancelled') THEN RAISE EXCEPTION 'حالة غير صالحة'; END IF;
  SELECT status INTO v_old FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
  IF v_old = 'cancelled' THEN RAISE EXCEPTION 'الطلب ملغي مسبقاً'; END IF;
  IF p_status = 'cancelled' THEN
    UPDATE public.products p SET stock_cartons = p.stock_cartons + x.c, sales_count = greatest(0, p.sales_count - x.q)
    FROM (SELECT product_id, sum(CASE WHEN is_half THEN ceil(quantity/2.0)::int ELSE quantity END) c, sum(quantity) q
          FROM public.order_items WHERE order_id = p_order_id GROUP BY product_id) x
    WHERE p.id = x.product_id;
  END IF;
  UPDATE public.orders SET status = p_status, updated_at = now() WHERE id = p_order_id;
END $$;

REVOKE ALL ON FUNCTION public.place_order(jsonb,text,text,text,text,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_payment(uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_order_status(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(jsonb,text,text,text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_payment(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_order_status(uuid,text) TO authenticated;