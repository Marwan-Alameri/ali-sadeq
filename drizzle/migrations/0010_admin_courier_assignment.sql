CREATE OR REPLACE FUNCTION public.set_order_courier(p_order_id uuid, p_name text, p_phone text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'غير مصرح'; END IF;
  IF length(trim(coalesce(p_name,''))) < 2 OR length(trim(p_name)) > 80 THEN RAISE EXCEPTION 'اسم المندوب غير صالح'; END IF;
  IF trim(coalesce(p_phone,'')) !~ '^\+?[0-9]{7,15}$' THEN RAISE EXCEPTION 'رقم المندوب غير صالح'; END IF;
  UPDATE public.orders SET courier_name = trim(p_name), courier_phone = trim(p_phone), updated_at = now()
   WHERE id = p_order_id AND status IN ('confirmed','delivered');
  IF NOT FOUND THEN RAISE EXCEPTION 'يمكن إضافة المندوب بعد تأكيد الدفع فقط'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_order_courier(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_order_courier(uuid,text,text) TO authenticated;