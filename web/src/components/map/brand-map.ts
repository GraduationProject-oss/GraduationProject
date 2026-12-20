import type { Map as MapLibreMap, MapOptions } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

/**
 * The Pharma Finder map: MapLibre drawing OpenFreeMap tiles with the project style in `public/map/`.
 * The style shows streets and Arabic place names only; pharmacies are markers from our own data.
 * NEXT_PUBLIC_MAP_STYLE_URL can point at another MapLibre style (for example a MapTiler one) without code changes.
 */
export const MAP_STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "/map/pharma-finder-style.json";
export const SOHAG = { latitude: 26.5591, longitude: 31.6957 };
export type LatLng = { latitude: number; longitude: number };
export type MapLibre = typeof import("maplibre-gl");

/**
 * Loads MapLibre in the browser only, so server rendering never touches `window`. Its web worker is served from
 * /map/, where `scripts/copy-map-worker.mjs` copies it before `dev` and `build`; the bundler cannot resolve it.
 */
export async function loadMapLibre(): Promise<MapLibre> {
  const lib = await import("maplibre-gl");
  lib.setWorkerUrl(new URL(`/map/maplibre-gl-worker.mjs?v=${lib.getVersion()}`, window.location.origin).href);
  return lib;
}

export function createBrandMap(lib: MapLibre, container: HTMLElement, options: { at?: LatLng | null; zoom?: number } & Omit<Partial<MapOptions>, "center" | "container"> = {}): MapLibreMap {
  const { at, zoom = 15, ...rest } = options;
  const point = at ?? SOHAG;
  const map = new lib.Map({
    container, style: MAP_STYLE_URL, center: [point.longitude, point.latitude], zoom,
    attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, cooperativeGestures: false, ...rest,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new lib.NavigationControl({ showCompass: false }), "top-left");
  // Dialogs and drawers open with an animation, so the container can start at zero size: follow it.
  const sizer = new ResizeObserver(() => map.resize());
  sizer.observe(container);
  map.once("remove", () => sizer.disconnect());
  return map;
}

export type PinTone = "teal" | "navy" | "muted";
const pinColors: Record<PinTone, string> = { teal: "#159A91", navy: "#123B50", muted: "#93A6AF" };

/** A brand pin element (the same shape as `MapPin`), optionally with a name tag above it. */
export function pinElement(tone: PinTone, label?: string, title?: string) {
  const root = document.createElement("div");
  root.className = "pf-marker" + (tone === "muted" ? " pf-marker-muted" : "");
  if (title) root.title = title;
  if (label) {
    const tag = document.createElement("small");
    tag.textContent = label;
    root.append(tag);
  }
  root.insertAdjacentHTML("beforeend", `<svg aria-hidden="true" width="32" height="40" viewBox="0 0 32 40">
    <path d="M16 1.5C8 1.5 1.5 7.8 1.5 15.6 1.5 26.2 16 38.5 16 38.5s14.5-12.3 14.5-22.9C30.5 7.8 24 1.5 16 1.5z" fill="${pinColors[tone]}" stroke="white" stroke-width="2"/>
    <path d="M16 10v11m-5.5-5.5h11" stroke="white" stroke-width="4" stroke-linecap="round"/></svg>`);
  return root;
}

/** The patient's position: a navy dot with a soft teal ring. */
export function patientElement(title = "موقع المريض") {
  const dot = document.createElement("div");
  dot.className = "pf-marker-patient";
  dot.title = title;
  return dot;
}
