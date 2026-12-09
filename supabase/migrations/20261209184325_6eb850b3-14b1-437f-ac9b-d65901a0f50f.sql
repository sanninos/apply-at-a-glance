DROP POLICY "Company owners read application CVs" ON storage.objects;
DROP FUNCTION public.empresa_puede_ver_cv(text);

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE FUNCTION private.empresa_puede_ver_cv(_path text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.postulaciones p
    JOIN public."JobsDetails" j ON j.id = p.job_id
    JOIN public."Empresa" e ON e.id = j.empresa_id
    WHERE p.cv_file_path = _path
      AND e.owner_id = auth.uid()
  )
$$;
REVOKE ALL ON FUNCTION private.empresa_puede_ver_cv(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.empresa_puede_ver_cv(text) TO authenticated;

CREATE POLICY "Company owners read application CVs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'postulaciones-cv' AND private.empresa_puede_ver_cv(name));