REVOKE ALL ON public.order_financials FROM anon;
REVOKE ALL ON public.payment_receipts FROM anon;
REVOKE ALL ON public.receipt_checks FROM anon,authenticated;
GRANT SELECT ON public.payment_receipts TO authenticated;
GRANT SELECT ON public.order_financials TO authenticated;
GRANT ALL ON public.receipt_checks TO service_role;