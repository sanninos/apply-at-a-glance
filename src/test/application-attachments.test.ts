import { describe, expect, it } from "vitest";
import {
  applicationCvMime,
  applicationCvPath,
  formatApplicationCvSize,
  guestApplicationIds,
  hasGuestApplication,
  rememberGuestApplication,
  safeApplicationCvName,
  validateApplicationCv,
} from "@/lib/application-attachments";

function file(name: string, size = 1024, type = "") {
  return { name, size, type };
}

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

describe("application CV files", () => {
  it.each(["cv.pdf", "cv.doc", "cv.docx"])("accepts %s within 5 MB", (name) => {
    expect(validateApplicationCv(file(name, 5 * 1024 * 1024))).toBeNull();
  });

  it("rejects other formats, empty files and files over 5 MB", () => {
    expect(validateApplicationCv(file("cv.exe"))).toMatch(/PDF, DOC o DOCX/);
    expect(validateApplicationCv(file("cv.pdf", 0))).toMatch(/vacío/);
    expect(validateApplicationCv(file("cv.pdf", 5 * 1024 * 1024 + 1))).toMatch(/5 MB/);
  });

  it("infers Word and PDF content types when the browser leaves them empty", () => {
    expect(applicationCvMime(file("cv.docx"))).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(applicationCvMime(file("cv.pdf"))).toBe("application/pdf");
  });

  it("creates safe private paths for guests and accounts", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(applicationCvPath({ userId: null, applicationId: id, fileName: "Mi currículum final.pdf" })).toBe(`guest/${id}/Mi-curriculum-final.pdf`);
    expect(applicationCvPath({ userId: "user-1", applicationId: id, fileName: "cv.doc" })).toBe(`users/user-1/${id}/cv.doc`);
    expect(safeApplicationCvName("../../CV.pdf")).toBe("CV.pdf");
  });

  it("formats the selected file size", () => {
    expect(formatApplicationCvSize(2048)).toBe("2 KB");
    expect(formatApplicationCvSize(2 * 1024 * 1024)).toBe("2 MB");
  });
});

describe("guest application receipt", () => {
  it("remembers only submitted offers on this device", () => {
    const storage = memoryStorage();
    expect(hasGuestApplication(12, storage)).toBe(false);
    rememberGuestApplication(12, storage);
    rememberGuestApplication(12, storage);
    rememberGuestApplication(20, storage);
    expect(hasGuestApplication(12, storage)).toBe(true);
    expect(guestApplicationIds(storage)).toEqual([12, 20]);
  });

  it("ignores corrupted local data", () => {
    const storage = memoryStorage();
    storage.setItem("urujobs:guest-applications:v1", "not-json");
    expect(guestApplicationIds(storage)).toEqual([]);
  });
});
