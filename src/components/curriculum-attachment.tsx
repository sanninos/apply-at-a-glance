import { useRef, useState, type DragEvent } from "react";
import { Check, FileCheck2, FileText, LoaderCircle, LockKeyhole, UploadCloud, X } from "lucide-react";
import {
  APPLICATION_CV_ACCEPT,
  formatApplicationCvSize,
  validateApplicationCv,
} from "@/lib/application-attachments";

type Props = {
  file: File | null;
  storedCvAvailable: boolean;
  storedCvPending: boolean;
  disabled?: boolean;
  onFileChange: (file: File | null) => void;
};

export function CurriculumAttachment({ file, storedCvAvailable, storedCvPending, disabled = false, onFileChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  function chooseFile(next: File | null) {
    setDragging(false);
    if (!next) {
      setError("");
      onFileChange(null);
      return;
    }
    const validation = validateApplicationCv(next);
    setError(validation ?? "");
    onFileChange(validation ? null : next);
  }

  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (disabled) return;
    chooseFile(event.dataTransfer.files?.[0] ?? null);
  }

  return (
    <section className="application-attachment" aria-labelledby="application-cv-heading">
      <div className="application-attachment-heading">
        <div>
          <h3 id="application-cv-heading">Currículum</h3>
          <p>Sumá tu CV para que la empresa te conozca mejor.</p>
        </div>
        <span>Opcional</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        className="application-cv-input"
        accept={APPLICATION_CV_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        onChange={(event) => {
          chooseFile(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />

      {storedCvPending && !file ? (
        <div className="application-cv-loading" role="status">
          <LoaderCircle aria-hidden="true" />
          <span>Buscando tu CV de URUJOBS…</span>
        </div>
      ) : file ? (
        <div className="application-cv-selected">
          <div className="application-cv-file-icon"><FileCheck2 aria-hidden="true" /></div>
          <div className="application-cv-file-copy">
            <strong title={file.name}>{file.name}</strong>
            <span>{formatApplicationCvSize(file.size)} · Listo para adjuntar</span>
          </div>
          <span className="application-cv-check" aria-label="Archivo validado"><Check aria-hidden="true" /></span>
          <button type="button" className="application-cv-remove" aria-label="Quitar currículum" disabled={disabled} onClick={() => chooseFile(null)}>
            <X aria-hidden="true" />
          </button>
        </div>
      ) : storedCvAvailable ? (
        <div className="application-cv-stored">
          <div className="application-cv-file-icon"><FileText aria-hidden="true" /></div>
          <div className="application-cv-file-copy">
            <strong>Mi CV de URUJOBS</strong>
            <span>Se adjuntará la versión guardada en tu perfil.</span>
          </div>
          <span className="application-cv-check" aria-label="CV listo"><Check aria-hidden="true" /></span>
          <button type="button" className="application-cv-other" disabled={disabled} onClick={() => inputRef.current?.click()}>
            <UploadCloud aria-hidden="true" /> Usar otro archivo
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`application-cv-dropzone${dragging ? " is-dragging" : ""}`}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragEnter={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={drop}
        >
          <span className="application-cv-upload-icon"><UploadCloud aria-hidden="true" /></span>
          <strong>Arrastrá tu CV o tocá para buscarlo</strong>
          <span>PDF, DOC o DOCX · Máximo 5 MB</span>
        </button>
      )}

      {error && <p className="application-cv-error" role="alert">{error}</p>}
      <p className="application-cv-privacy"><LockKeyhole aria-hidden="true" /> Tu CV solo lo verá la empresa de esta oferta.</p>
    </section>
  );
}
