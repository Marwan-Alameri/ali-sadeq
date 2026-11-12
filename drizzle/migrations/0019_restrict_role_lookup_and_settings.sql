CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)
  AND (auth.uid() IS NULL OR _user_id=auth.uid()
       OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin')
       OR EXISTS(SELECT 1 FROM public.platform_admins WHERE user_id=auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
DROP POLICY IF EXISTS "Store settings are public" ON public.store_settings;
REVOKE SELECT ON public.store_settings FROM anon;
CREATE POLICY "Signed-in users read store settings" ON public.store_settings FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
