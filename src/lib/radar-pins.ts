import { DEFAULT_EMPLOYER_LOGO } from "@/lib/job-branding";

/** The pictures a Radar pin can show, in the order the home card uses them. */
export type RadarPinSource = {
  fotoEmpresa: string | null;
  image: string | null;
  poster: string | null;
};

/**
 * Company photo first, then the offer poster, then the shared placeholder.
 * Empty values are dropped so a pin never asks the map for a blank picture.
 */
export function radarPinSources(job: RadarPinSource): string[] {
  const photo = job.fotoEmpresa?.trim() || job.image?.trim() || "";
  const poster = job.poster?.trim() || "";
  return [photo, poster, DEFAULT_EMPLOYER_LOGO].filter((src) => src.length > 0);
}

/**
 * Builds the pin shown on the map: a round picture with a small tail pointing at
 * the offer. It swaps to the next picture every time the current one fails to
 * load, and marks itself empty when none of them works.
 */
export function createRadarPinElement(
  job: RadarPinSource & { titulo: string | null },
  onClick: () => void,
): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "radar-pin";
  const label = job.titulo?.trim() || "Oferta laboral";
  element.title = label;
  element.setAttribute("aria-label", label);

  const image = document.createElement("img");
  image.alt = "";
  image.className = "radar-pin-photo";
  const sources = radarPinSources(job);
  let index = 0;
  const first = sources[0];
  if (first) image.src = first;
  image.addEventListener("error", () => {
    index += 1;
    const next = sources[index];
    if (next) { image.src = next; return; }
    element.classList.add("radar-pin-empty");
  });

  element.appendChild(image);
  element.addEventListener("click", onClick);
  return element;
}
