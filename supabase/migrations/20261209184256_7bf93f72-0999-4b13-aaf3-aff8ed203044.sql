ALTER TABLE public.postulaciones
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS guest_name text,
  ADD COLUMN IF NOT EXISTS guest_email text,
  ADD COLUMN IF NOT EXISTS cv_file_path text,
  ADD COLUMN IF NOT EXISTS cv_file_name text;

ALTER TABLE public.postulaciones_historial
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.postulaciones
  ADD CONSTRAINT postulaciones_applicant_identity_check CHECK (
    (user_id IS NOT NULL AND guest_name IS NULL AND guest_email IS NULL)
    OR
    (user_id IS NULL
      AND guest_email IS NOT NULL
      AND char_length(guest_email) <= 254
      AND guest_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      AND (guest_name IS NULL OR char_length(btrim(guest_name)) BETWEEN 2 AND 120))
  ),
  ADD CONSTRAINT postulaciones_cv_file_check CHECK (
    (cv_file_path IS NULL AND cv_file_name IS NULL)
    OR (cv_file_path IS NOT NULL AND cv_file_name IS NOT NULL AND char_length(cv_file_name) <= 180)
  );

CREATE UNIQUE INDEX IF NOT EXISTS postulaciones_guest_job_email_idx
  ON public.postulaciones (job_id, lower(guest_email))
  WHERE user_id IS NULL;
CREATE INDEX IF NOT EXISTS postulaciones_cv_file_path_idx
  ON public.postulaciones (cv_file_path)
  WHERE cv_file_path IS NOT NULL;

GRANT INSERT ON public.postulaciones TO anon;

CREATE POLICY "Guests can create their own application"
  ON public.postulaciones FOR INSERT TO anon
  WITH CHECK (user_id IS NULL AND guest_email IS NOT NULL);

CREATE OR REPLACE FUNCTION public.postulaciones_guard_estado()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.estado := 'Enviada';
      IF current_user = 'anon' THEN NEW.user_id := NULL; END IF;
    ELSE
      NEW.estado := OLD.estado;
      NEW.user_id := OLD.user_id;
      NEW.job_id := OLD.job_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.empresa_puede_ver_cv(_path text)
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
REVOKE ALL ON FUNCTION public.empresa_puede_ver_cv(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.empresa_puede_ver_cv(text) TO authenticated;

CREATE POLICY "Guests upload a private application CV"
  ON storage.objects FOR INSERT TO anon
  WITH CHECK (
    bucket_id = 'postulaciones-cv'
    AND (storage.foldername(name))[1] = 'guest'
    AND (storage.foldername(name))[2] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND (storage.foldername(name))[3] IS NULL
    AND storage.filename(name) ~* '\.(pdf|doc|docx)$'
  );

CREATE POLICY "Users upload a private application CV"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'postulaciones-cv'
    AND (storage.foldername(name))[1] = 'users'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND (storage.foldername(name))[3] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND (storage.foldername(name))[4] IS NULL
    AND storage.filename(name) ~* '\.(pdf|doc|docx)$'
  );

CREATE POLICY "Company owners read application CVs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'postulaciones-cv' AND public.empresa_puede_ver_cv(name));

DROP FUNCTION public.empresa_candidatos();
CREATE FUNCTION public.empresa_candidatos()
 RETURNS TABLE(
   postulacion_id uuid,
   job_id bigint,
   titulo text,
   candidato text,
   estado text,
   created_at timestamptz,
   updated_at timestamptz,
   mensaje text,
   cv_snapshot jsonb,
   disponible boolean,
   contacto_email text,
   cv_file_path text,
   cv_file_name text
 )
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT
    p.id,
    j.id,
    j.titulo,
    COALESCE(
      NULLIF(btrim(pr.full_name), ''),
      NULLIF(btrim(p.guest_name), ''),
      NULLIF(btrim(p.cv_snapshot ->> 'full_name'), ''),
      'Candidato'
    ),
    p.estado,
    p.created_at,
    p.updated_at,
    p.mensaje,
    p.cv_snapshot,
    COALESCE(pr.busqueda_activa_hasta > now(), false),
    COALESCE(p.guest_email, NULLIF(p.cv_snapshot ->> 'email', '')),
    p.cv_file_path,
    p.cv_file_name
  FROM public.postulaciones p
  JOIN public."JobsDetails" j ON j.id = p.job_id
  JOIN public."Empresa" e ON e.id = j.empresa_id
  LEFT JOIN public.profiles pr ON pr.id = p.user_id
  WHERE e.owner_id = auth.uid()
  ORDER BY p.created_at DESC
$$;
REVOKE ALL ON FUNCTION public.empresa_candidatos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.empresa_candidatos() TO authenticated;