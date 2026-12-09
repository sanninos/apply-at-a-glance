ALTER TABLE public.postulaciones
  DROP CONSTRAINT postulaciones_applicant_identity_check;

ALTER TABLE public.postulaciones
  ADD CONSTRAINT postulaciones_applicant_identity_check CHECK (
    (user_id IS NOT NULL AND guest_name IS NULL AND guest_email IS NULL)
    OR
    (user_id IS NULL
      AND (guest_email IS NULL OR (char_length(guest_email) <= 254 AND guest_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
      AND (guest_name IS NULL OR char_length(btrim(guest_name)) BETWEEN 2 AND 120))
  );

DROP POLICY "Guests can create their own application" ON public.postulaciones;
CREATE POLICY "Guests can create their own application"
  ON public.postulaciones FOR INSERT TO anon
  WITH CHECK (user_id IS NULL);