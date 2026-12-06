DROP POLICY IF EXISTS "Signed-in users read settings" ON public.settings;
DROP POLICY IF EXISTS "Anyone reads history" ON public.price_history;
DROP POLICY IF EXISTS "Anyone reads stocks" ON public.stocks;
DROP POLICY IF EXISTS "Anyone reads announcements" ON public.announcements;

CREATE POLICY "Admin reads settings" ON public.settings
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admin reads history" ON public.price_history
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admin reads stocks" ON public.stocks
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admin reads announcements" ON public.announcements
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));