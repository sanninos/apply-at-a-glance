DROP POLICY IF EXISTS "Guests can create their own application roles" ON public.postulaciones;
DROP POLICY IF EXISTS "Guests can insert own applications" ON public.postulaciones_historial;
REVOKE INSERT ON public.postulaciones FROM anon;
REVOKE INSERT ON public.postulaciones_historial FROM anon;
DROP POLICY IF EXISTS "Guests upload a private application CV roles" ON storage.objects;