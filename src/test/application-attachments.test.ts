import { describe, expect, it } from "vitest";
import {
  applicationCvMime,
  applicationCvPath,
  formatApplicationCvSize,
  resolveReusableApplicationCv,
  reusableApplicationCv,
  safeApplicationCvName,
  validateApplicationCv,
} from "@/lib/application-attachments";

function file(name: string, size = 1024, type = "") {
  return { name, size, type };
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

  it("creates safe private paths for accounts", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(applicationCvPath({ userId: "user-1", applicationId: id, fileName: "Mi currículum final.pdf" })).toBe(`users/user-1/${id}/Mi-curriculum-final.pdf`);
    expect(safeApplicationCvName("../../CV.pdf")).toBe("CV.pdf");
  });

  it("formats the selected file size", () => {
    expect(formatApplicationCvSize(2048)).toBe("2 KB");
    expect(formatApplicationCvSize(2 * 1024 * 1024)).toBe("2 MB");
  });
});

describe("previous application CV", () => {
  const previous = { path: "users/user-1/application-1/cv.pdf", name: "cv.pdf" };
  it("offers the latest attached file by its original name", () => {
    expect(reusableApplicationCv({ cv_file_path: previous.path, cv_file_name: previous.name })).toEqual(previous);
    expect(reusableApplicationCv({ cv_file_path: null, cv_file_name: null })).toBeNull();
  });
  it("reuses the previous file when no replacement was chosen", () => {
    expect(resolveReusableApplicationCv(previous, null, true)).toEqual(previous);
  });
  it("lets the applicant omit or replace the previous file", () => {
    const replacement = file("nuevo.pdf") as unknown as File;
    expect(resolveReusableApplicationCv(previous, null, false)).toBeNull();
    expect(resolveReusableApplicationCv(previous, replacement, true)).toBeNull();
  });
});
