import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useAccess } from "@/components/access-provider";
import { CurriculumAttachment } from "@/components/curriculum-attachment";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import {
  APPLICATION_CV_BUCKET,
  applicationCvMime,
  applicationCvPath,
  rememberGuestApplication,
  validateApplicationCv,
} from "@/lib/application-attachments";

type Props = {
  jobId: number;
  jobTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplied: () => void;
};

export function JobApplicationDialog({ jobId, jobTitle, open, onOpenChange, onApplied }: Props) {
  const { user } = useAccess();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);

  const cv = useQuery({
    queryKey: ["curriculum-snapshot", user?.id],
    enabled: open && Boolean(user),
    queryFn: async () => {
      const { data, error: cvError } = await supabase.from("curriculums").select("*").eq("user_id", user!.id).maybeSingle();
      if (cvError) throw cvError;
      return data;
    },
  });

  useEffect(() => { if (open) setError(""); }, [open]);

  async function confirmApply() {
    if (busy) return;
    if (cvFile) {
      const fileError = validateApplicationCv(cvFile);
      if (fileError) { setError(fileError); return; }
    }

    setBusy(true);
    setError("");
    try {
      const applicationId = crypto.randomUUID();
      let cvFilePath: string | null = null;
      if (cvFile) {
        cvFilePath = applicationCvPath({ userId: user?.id ?? null, applicationId, fileName: cvFile.name });
        const { error: uploadError } = await supabase.storage
          .from(APPLICATION_CV_BUCKET)
          .upload(cvFilePath, cvFile, { contentType: applicationCvMime(cvFile), cacheControl: "3600", upsert: false });
        if (uploadError) throw uploadError;
      }

      let snapshot: Record<string, unknown> | null = null;
      if (user && !cvFile && cv.data) {
        const { id: _id, user_id: _userId, created_at: _createdAt, updated_at: _updatedAt, ...rest } = cv.data;
        snapshot = rest;
      }
      const { error: insertError } = await (supabase.from("postulaciones") as any).insert({
        id: applicationId,
        user_id: user?.id ?? null,
        job_id: jobId,
        mensaje: null,
        cv_snapshot: snapshot,
        cv_file_path: cvFilePath,
        cv_file_name: cvFile ? cvFile.name.slice(0, 180) : null,
      });
      if (insertError) throw insertError;

      if (!user) rememberGuestApplication(jobId);
      trackEvent("postulacion", {
        job_id: jobId,
        con_cv: Boolean(cvFile || snapshot),
        metodo: user ? "cuenta" : "invitado",
      });
      if (user) {
        void queryClient.invalidateQueries({ queryKey: ["application", String(jobId)] });
        void queryClient.invalidateQueries({ queryKey: ["applications", user.id] });
      }
      onApplied();
      onOpenChange(false);
      setCvFile(null);
    } catch (caught) {
      const code = caught && typeof caught === "object" && "code" in caught ? String(caught.code) : "";
      setError(code === "23505"
        ? user ? "Ya te postulaste a esta oferta." : "Ya existe una postulación para esta oferta."
        : "No pudimos enviar tu postulación. Revisá tu conexión e intentá nuevamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="application-dialog">
        <DialogHeader className="application-dialog-header">
          <span className="application-dialog-kicker">{user ? "Postulación con tu cuenta" : "Postulación sin registro"}</span>
          <DialogTitle>Postulate a este puesto</DialogTitle>
          <DialogDescription>{jobTitle}</DialogDescription>
        </DialogHeader>

        <form className="application-form" onSubmit={(event) => { event.preventDefault(); void confirmApply(); }}>
          <CurriculumAttachment
            file={cvFile}
            storedCvAvailable={Boolean(cv.data)}
            storedCvPending={Boolean(user) && cv.isPending}
            disabled={busy}
            onFileChange={(file) => { setCvFile(file); setError(""); }}
          />
          {user && !cv.isPending && !cv.data && !cvFile && (
            <Link to="/editar-curriculum" className="application-edit-cv">Completar mi CV en URUJOBS</Link>
          )}
          {cv.isError && !cvFile && <p className="application-cv-error" role="alert">No pudimos cargar tu CV guardado. Podés adjuntar un archivo.</p>}

          {error && <p className="application-submit-error" role="alert">{error}</p>}
          <DialogFooter className="application-dialog-footer">
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={busy || (Boolean(user) && cv.isPending)}>
              <Send aria-hidden="true" />{busy ? "Enviando…" : "Enviar postulación"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
