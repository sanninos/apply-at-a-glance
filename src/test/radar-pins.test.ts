import { describe, expect, it, vi } from "vitest";
import { createRadarPinElement, radarPinSources } from "@/lib/radar-pins";
import { DEFAULT_EMPLOYER_LOGO } from "@/lib/job-branding";

const job = {
  titulo: "Chofer de reparto",
  fotoEmpresa: "https://cdn.example/logo.png",
  image: null,
  poster: "https://cdn.example/poster.jpg",
};

describe("radarPinSources", () => {
  it("prefers the company photo, then the poster, then the placeholder", () => {
    expect(radarPinSources(job)).toEqual([
      "https://cdn.example/logo.png",
      "https://cdn.example/poster.jpg",
      DEFAULT_EMPLOYER_LOGO,
    ]);
  });

  it("uses the poster when the company photo is missing", () => {
    expect(radarPinSources({ ...job, fotoEmpresa: null })).toEqual([
      "https://cdn.example/poster.jpg",
      DEFAULT_EMPLOYER_LOGO,
    ]);
  });

  it("falls back to the placeholder when there is no photo and no poster", () => {
    expect(radarPinSources({ ...job, fotoEmpresa: null, poster: null })).toEqual([DEFAULT_EMPLOYER_LOGO]);
  });
});

describe("createRadarPinElement", () => {
  it("shows the company photo and names the pin after the offer", () => {
    const element = createRadarPinElement(job, vi.fn());
    expect(element.querySelector("img")?.getAttribute("src")).toBe("https://cdn.example/logo.png");
    expect(element.getAttribute("aria-label")).toBe("Chofer de reparto");
  });

  it("swaps to the poster when the photo fails, then to the placeholder", () => {
    const element = createRadarPinElement(job, vi.fn());
    const image = element.querySelector("img");
    if (!image) throw new Error("the pin has no picture");
    image.dispatchEvent(new Event("error"));
    expect(image.getAttribute("src")).toBe("https://cdn.example/poster.jpg");
    image.dispatchEvent(new Event("error"));
    expect(image.getAttribute("src")).toBe(DEFAULT_EMPLOYER_LOGO);
  });

  it("marks itself empty when even the placeholder cannot load", () => {
    const element = createRadarPinElement({ ...job, fotoEmpresa: null, poster: null }, vi.fn());
    const image = element.querySelector("img");
    if (!image) throw new Error("the pin has no picture");
    image.dispatchEvent(new Event("error"));
    expect(element.classList.contains("radar-pin-empty")).toBe(true);
  });

  it("opens the offer when the pin is tapped", () => {
    const onClick = vi.fn();
    createRadarPinElement(job, onClick).dispatchEvent(new Event("click"));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
