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
import { ensureDeviceAccount, isAnonymousUser } from "@/lib/anonymous-access";
import {
  APPLICATION_CV_BUCKET,
  applicationCvMime,
  applicationCvPath,
  resolveReusableApplicationCv,
  reusableApplicationCv,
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
  const [usePreviousFile, setUsePreviousFile] = useState(true);

  const cv = useQuery({
    queryKey: ["curriculum-snapshot", user?.id],
    enabled: open && Boolean(user),
    queryFn: async () => {
      const { data, error: cvError } = await supabase.from("curriculums").select("*").eq("user_id", user!.id).maybeSingle();
      if (cvError) throw cvError;
      return data;
    },
  });
  const previousCv = useQuery({
    queryKey: ["application-latest-cv", user?.id],
    enabled: open && Boolean(user),
    queryFn: async () => {
      const { data, error: previousError } = await supabase
        .from("postulaciones")
        .select("cv_file_path, cv_file_name")
        .eq("user_id", user!.id)
        .not("cv_file_path", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (previousError) throw previousError;
      return data;
    },
  });
  const previousFile = reusableApplicationCv(previousCv.data);

  useEffect(() => { if (open) { setError(""); setUsePreviousFile(true); } }, [open]);

  async function confirmApply() {
    if (busy) return;
    if (cvFile) {
      const fileError = validateApplicationCv(cvFile);
      if (fileError) { setError(fileError); return; }
    }

    setBusy(true);
    setError("");
    try {
      const account = await ensureDeviceAccount(user);
      const applicationId = crypto.randomUUID();
      const reusedCv = resolveReusableApplicationCv(previousFile, cvFile, usePreviousFile);
      let cvFilePath = reusedCv?.path ?? null;
      if (cvFile) {
        cvFilePath = applicationCvPath({ userId: account.id, applicationId, fileName: cvFile.name });
        const { error: uploadError } = await supabase.storage
          .from(APPLICATION_CV_BUCKET)
          .upload(cvFilePath, cvFile, { contentType: applicationCvMime(cvFile), cacheControl: "3600", upsert: false });
        if (uploadError) throw uploadError;
      }

      let snapshot: Record<string, unknown> | null = null;
      if (!cvFilePath && cv.data) {
        const { id: _id, user_id: _userId, created_at: _createdAt, updated_at: _updatedAt, ...rest } = cv.data;
        snapshot = rest;
      }
      const { error: insertError } = await (supabase.from("postulaciones") as any).insert({
        id: applicationId,
        user_id: account.id,
        job_id: jobId,
        mensaje: null,
        cv_snapshot: snapshot,
        cv_file_path: cvFilePath,
        cv_file_name: cvFile ? cvFile.name.slice(0, 180) : reusedCv?.name ?? null,
      });
      if (insertError) throw insertError;

      trackEvent("postulacion", {
        job_id: jobId,
        con_cv: Boolean(cvFilePath || snapshot),
        metodo: isAnonymousUser(account) ? "anonima" : "cuenta",
      });
      void queryClient.invalidateQueries({ queryKey: ["application", String(jobId)] });
      void queryClient.invalidateQueries({ queryKey: ["applications", account.id] });
      void queryClient.invalidateQueries({ queryKey: ["application-latest-cv", account.id] });
      onApplied();
      onOpenChange(false);
      setCvFile(null);
    } catch (caught) {
      const code = caught && typeof caught === "object" && "code" in caught ? String(caught.code) : "";
      setError(code === "23505" ? "Ya te postulaste a esta oferta." : caught instanceof Error && caught.message.includes("cuenta anónima") ? caught.message : "No pudimos enviar tu postulación. Revisá tu conexión e intentá nuevamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="application-dialog">
        <DialogHeader className="application-dialog-header">
          <span className="application-dialog-kicker">{user ? isAnonymousUser(user) ? "Cuenta anónima de este teléfono" : "Postulación con tu cuenta" : "Crearemos tu cuenta de este teléfono"}</span>
          <DialogTitle>Postulate a este puesto</DialogTitle>
          <DialogDescription>{jobTitle}</DialogDescription>
        </DialogHeader>

        <form className="application-form" onSubmit={(event) => { event.preventDefault(); void confirmApply(); }}>
          <CurriculumAttachment
            file={cvFile}
            storedCvAvailable={Boolean(cv.data)}
            storedCvPending={Boolean(user) && cv.isPending}
            previousFile={previousFile}
            usePreviousFile={usePreviousFile}
            onUsePreviousFileChange={setUsePreviousFile}
            disabled={busy}
            onFileChange={(file) => { setCvFile(file); setError(""); }}
          />
          {user && !cv.isPending && !cv.data && !cvFile && !previousFile && (
            <Link to="/editar-curriculum" className="application-edit-cv">Completar mi CV en URUJOBS</Link>
          )}
          {cv.isError && !cvFile && <p className="application-cv-error" role="alert">No pudimos cargar tu CV guardado. Podés adjuntar un archivo.</p>}
          {previousCv.isError && <p className="application-cv-error" role="alert">No pudimos recuperar tu último CV adjunto. Podés elegir un archivo nuevo.</p>}

          {error && <p className="application-submit-error" role="alert">{error}</p>}
          <DialogFooter className="application-dialog-footer">
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={busy || (Boolean(user) && (cv.isPending || previousCv.isPending))}>
              <Send aria-hidden="true" />{busy ? "Enviando…" : user && previousCv.isPending ? "Buscando tu último CV…" : "Enviar postulación"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
