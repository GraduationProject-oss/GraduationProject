"use client";

import { LocateFixed } from "lucide-react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { createBrandMap, loadMapLibre, pinElement } from "@/components/map/brand-map";
import { MapArt, MapPin } from "./brand";
import { Field } from "./fields";

export type LocationValue = { latitude: string; longitude: string };
export function parsePin(value: LocationValue) {
  return { latitude: value.latitude.trim() ? Number(value.latitude) : null,
    longitude: value.longitude.trim() ? Number(value.longitude) : null };
}
function positionOf(value: LocationValue) {
  const { latitude, longitude } = parsePin(value);
  return latitude != null && longitude != null && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;
}

/** Picks a pharmacy's pin on the Pharma Finder map (WEB-04): click the map or drag the pin. */
export function LocationPicker({ value, onChange, error, label = "الموقع على الخريطة", pinName, compact = false }: {
  value: LocationValue; onChange: (value: LocationValue) => void; error?: string; label?: string; pinName?: string; compact?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [geoError, setGeoError] = useState(false);
  const [locating, setLocating] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const tag = useRef<HTMLElement | null>(null);
  const apply = useRef(onChange);
  const initial = useRef(value);

  useEffect(() => { apply.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!canvas.current) return;
    const mapElement = canvas.current;
    let disposed = false;
    const setPin = (lat: number, lng: number) =>
      apply.current({ latitude: lat.toFixed(7), longitude: lng.toFixed(7) });

    loadMapLibre().then((lib) => {
      if (disposed) return;
      const instance = createBrandMap(lib, mapElement, { at: positionOf(initial.current) });
      const element = pinElement("navy", " ", "دبوس الصيدلية");
      tag.current = element.querySelector("small");
      const pin = new lib.Marker({ element, anchor: "bottom", draggable: true });
      pin.on("dragend", () => { const { lat, lng } = pin.getLngLat(); setPin(lat, lng); });
      instance.on("click", (event) => setPin(event.lngLat.lat, event.lngLat.lng));
      instance.once("load", () => { if (!disposed) setLoaded(true); });
      instance.on("error", () => { if (!disposed && !instance.loaded()) setMapError(true); });
      map.current = instance;
      marker.current = pin;
    }).catch(() => { if (!disposed) setMapError(true); });
    return () => {
      disposed = true;
      marker.current?.remove();
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    const pin = marker.current;
    if (!loaded || !instance || !pin) return;
    const position = positionOf(value);
    if (!position) { pin.remove(); return; }
    pin.setLngLat([position.longitude, position.latitude]).addTo(instance);
    instance.easeTo({ center: [position.longitude, position.latitude], duration: 400 });
  }, [value, loaded]);

  useEffect(() => {
    if (!tag.current) return;
    tag.current.textContent = pinName ?? "";
    tag.current.hidden = !pinName;
  }, [pinName, loaded]);

  function locate() {
    setGeoError(false);
    if (!navigator.geolocation) { setGeoError(true); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      onChange({ latitude: coords.latitude.toFixed(7), longitude: coords.longitude.toFixed(7) });
      setLocating(false);
    }, () => { setLocating(false); setGeoError(true); }, { timeout: 10_000, enableHighAccuracy: true });
  }

  return (
    <fieldset className="pf-location">
      <legend>{label}</legend>
      <div className={"pf-location-map" + (compact ? " pf-location-map-small" : "")}>
        <MapArt />
        {!loaded && positionOf(value) && <span className="pf-location-pin">{pinName && <small>{pinName}</small>}<MapPin navy /></span>}
        <div className="pf-map-canvas" ref={canvas} data-loaded={loaded} />
        <button type="button" className="pf-btn pf-btn-outline pf-my-location" onClick={locate} disabled={locating}>
          <LocateFixed size={14} />{locating ? "جاري تحديد الموقع…" : "موقعي الحالي"}
        </button>
      </div>
      <p className="pf-subtle text-xs">{loaded ? "اضغط على الخريطة أو اسحب الدبوس لمكان الصيدلية بالضبط." :
        mapError ? "تعذّر تحميل الخريطة. استخدم موقعك الحالي أو اكتب الإحداثيات." : "جاري تحميل الخريطة…"}</p>
      {geoError && <p className="pf-field-error" role="alert">تعذّر الوصول لموقعك. اختَر نقطة أو اكتب الإحداثيات.</p>}
      <div className="pf-two-fields">
        <Field label="خط العرض" type="number" dir="ltr" min={-90} max={90} step="any" value={value.latitude}
          onChange={(event) => onChange({ ...value, latitude: event.target.value })} error={error} />
        <Field label="خط الطول" type="number" dir="ltr" min={-180} max={180} step="any" value={value.longitude}
          onChange={(event) => onChange({ ...value, longitude: event.target.value })} />
      </div>
    </fieldset>
  );
}
