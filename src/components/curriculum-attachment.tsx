import { useState, type DragEvent } from "react";
import { Check, FileText, LoaderCircle, Paperclip, ShieldCheck, Trash2, UploadCloud } from "lucide-react";
import {
  APPLICATION_CV_ACCEPT,
  formatApplicationCvSize,
  validateApplicationCv,
  type ReusableApplicationCv,
} from "@/lib/application-attachments";

interface CurriculumAttachmentProps {
  storedCvAvailable: boolean;
  storedCvPending: boolean;
  previousFile: ReusableApplicationCv | null;
  usePreviousFile: boolean;
  onUsePreviousFileChange: (use: boolean) => void;
  file: File | null;
  onFileChange: (file: File | null) => void;
  disabled: boolean;
}

export function CurriculumAttachment({ storedCvAvailable, storedCvPending, previousFile, usePreviousFile, onUsePreviousFileChange, file, onFileChange, disabled }: CurriculumAttachmentProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const previousVisible = Boolean(previousFile && usePreviousFile && !file);
  const selectedVisible = Boolean(file || previousVisible || (!previousFile && storedCvAvailable));

  function choose(next: File | null) {
    const validation = next ? validateApplicationCv(next) : null;
    setError(validation ?? "");
    onFileChange(next && !validation ? next : null);
  }
  function drop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault(); setDragging(false);
    if (!disabled) choose(event.dataTransfer.files[0] ?? null);
  }
  const input = <input className="application-cv-input" type="file" accept={APPLICATION_CV_ACCEPT} disabled={disabled} onChange={event => { choose(event.target.files?.[0] ?? null); event.target.value = ""; }} />;
  const otherLabel = <label className="application-cv-other">{input}<Paperclip aria-hidden="true" />Elegir otro archivo</label>;

  return <div className="application-attachment">
    <div className="application-attachment-heading"><div><h3>Currículum</h3><p>Adjuntá tu CV para que la empresa pueda conocerte.</p></div><span>Opcional</span></div>
    {storedCvPending && <div className="application-cv-loading"><LoaderCircle aria-hidden="true" />Cargando tu CV guardado…</div>}
    {!storedCvPending && previousVisible && previousFile && <div className="application-cv-selected">
      <span className="application-cv-file-icon"><FileText aria-hidden="true" /></span>
      <div className="application-cv-file-copy"><strong>{previousFile.name}</strong><span>Tu último CV adjunto · se reutilizará</span></div>
      <button type="button" className="application-cv-remove" aria-label="No usar el CV anterior" title="No usar el CV anterior" disabled={disabled} onClick={() => onUsePreviousFileChange(false)}><Trash2 /></button>
      {otherLabel}
    </div>}
    {!storedCvPending && file && <div className="application-cv-selected">
      <span className="application-cv-file-icon"><FileText aria-hidden="true" /></span>
      <div className="application-cv-file-copy"><strong>{file.name}</strong><span>{formatApplicationCvSize(file.size)} · listo para adjuntar</span></div>
      <button type="button" className="application-cv-remove" aria-label="Quitar archivo" disabled={disabled} onClick={() => choose(null)}><Trash2 /></button>
      {otherLabel}
    </div>}
    {!storedCvPending && !file && !previousFile && storedCvAvailable && <div className="application-cv-stored">
      <span className="application-cv-file-icon"><FileText aria-hidden="true" /></span>
      <div className="application-cv-file-copy"><strong>Tu currículum de URUJOBS</strong><span>Se adjuntará una copia actualizada.</span></div>
      <span className="application-cv-check"><Check aria-hidden="true" /></span>
      {otherLabel}
    </div>}
    {!storedCvPending && !selectedVisible && <label
      className={`application-cv-dropzone${dragging ? " is-dragging" : ""}`}
      onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      {input}
      <span className="application-cv-upload-icon"><UploadCloud aria-hidden="true" /></span>
      <strong>Arrastrá tu CV o tocá para buscarlo</strong>
      <span>PDF, DOC o DOCX · máximo 5 MB</span>
    </label>}
    {error && <p className="application-cv-error" role="alert">{error}</p>}
    <p className="application-cv-privacy"><ShieldCheck aria-hidden="true" />Archivo privado: solo lo verá la empresa de esta oferta.</p>
  </div>;
}
