CREATE TABLE public.receipt_checks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), blocked boolean NOT NULL DEFAULT false);
GRANT ALL ON public.receipt_checks TO service_role;
ALTER TABLE public.receipt_checks ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.finalize_payment_receipt(p_order uuid,p_user uuid,p_path text,p_hash text,p_ref text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM 1 FROM public.orders WHERE id=p_order AND user_id=p_user AND status='awaiting_payment' AND payment_method='haseb' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'لا يمكن تحديث هذا الطلب'; END IF;
 INSERT INTO public.payment_receipts(order_id,user_id,storage_path,image_hash,reference) VALUES(p_order,p_user,p_path,p_hash,p_ref);
 UPDATE public.orders SET payment_ref=p_ref,status='payment_review',updated_at=now() WHERE id=p_order;
END $$;
REVOKE ALL ON FUNCTION public.finalize_payment_receipt(uuid,uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_payment_receipt(uuid,uuid,text,text,text) TO service_role;