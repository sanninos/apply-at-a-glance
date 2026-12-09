export const APPLICATION_CV_BUCKET = "postulaciones-cv";
export const APPLICATION_CV_MAX_SIZE = 5 * 1024 * 1024;
export const APPLICATION_CV_ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export type CvFileLike = { name: string; size: number; type: string };

function extensionOf(name: string): string {
  return name.toLowerCase().split(".").pop() ?? "";
}

export function applicationCvMime(file: Pick<CvFileLike, "name" | "type">): string {
  return file.type || MIME_BY_EXTENSION[extensionOf(file.name)] || "application/octet-stream";
}

export function validateApplicationCv(file: CvFileLike): string | null {
  const extension = extensionOf(file.name);
  if (!Object.hasOwn(MIME_BY_EXTENSION, extension)) return "Elegí un archivo PDF, DOC o DOCX.";
  if (file.size <= 0) return "El archivo está vacío. Elegí otra versión de tu CV.";
  if (file.size > APPLICATION_CV_MAX_SIZE) return "El CV supera los 5 MB. Elegí un archivo más liviano.";
  return null;
}

export function formatApplicationCvSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1).replace(".0", "")} MB`;
}

export function safeApplicationCvName(name: string): string {
  const base = (name.split(/[\\/]/).pop() ?? "curriculum")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  const safe = base || "curriculum.pdf";
  if (safe.length <= 160) return safe;
  const extension = extensionOf(safe);
  const suffix = Object.hasOwn(MIME_BY_EXTENSION, extension) ? `.${extension}` : "";
  return `${safe.slice(0, 160 - suffix.length).replace(/[-.]+$/g, "")}${suffix}`;
}

export function applicationCvPath(input: { userId: string | null; applicationId: string; fileName: string }): string {
  const fileName = safeApplicationCvName(input.fileName);
  return input.userId
    ? `users/${input.userId}/${input.applicationId}/${fileName}`
    : `guest/${input.applicationId}/${fileName}`;
}

const GUEST_APPLICATIONS_KEY = "urujobs:guest-applications:v1";

type GuestStorage = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage; } catch { return null; }
}

export function guestApplicationIds(storage: Pick<Storage, "getItem"> | null = browserStorage()): number[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(GUEST_APPLICATIONS_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id): id is number => Number.isSafeInteger(id) && Number(id) > 0))].slice(-200);
  } catch { return []; }
}

export function hasGuestApplication(jobId: number, storage?: Pick<Storage, "getItem"> | null): boolean {
  return guestApplicationIds(storage).includes(jobId);
}

export function rememberGuestApplication(jobId: number, storage: GuestStorage | null = browserStorage()): void {
  if (!storage || !Number.isSafeInteger(jobId) || jobId <= 0) return;
  try {
    storage.setItem(GUEST_APPLICATIONS_KEY, JSON.stringify([...guestApplicationIds(storage).filter((id) => id !== jobId), jobId].slice(-200)));
  } catch { /* A blocked local store must not undo a successful application. */ }
}
