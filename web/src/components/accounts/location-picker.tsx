"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { LocateFixed } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MapArt, MapPin } from "./brand";
import { Field } from "./fields";

const mapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
const sohag = { lat: 26.5591, lng: 31.6957 };
let configured = false;
export type LocationValue = { latitude: string; longitude: string };
export function parsePin(value: LocationValue) {
  return { latitude: value.latitude.trim() ? Number(value.latitude) : null,
    longitude: value.longitude.trim() ? Number(value.longitude) : null };
}
function positionOf(value: LocationValue) {
  const { latitude, longitude } = parsePin(value);
  return latitude != null && longitude != null && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? { lat: latitude, lng: longitude } : null;
}

export function LocationPicker({ value, onChange, error, label = "الموقع على الخريطة", pinName, compact = false }: {
  value: LocationValue; onChange: (value: LocationValue) => void; error?: string; label?: string; pinName?: string; compact?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [geoError, setGeoError] = useState(false);
  const [locating, setLocating] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const marker = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const apply = useRef(onChange);
  const initial = useRef(value);

  useEffect(() => { apply.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!mapsKey || !canvas.current) return;
    const mapElement = canvas.current;
    let disposed = false;
    let mapClick: google.maps.MapsEventListener | undefined;
    let markerDrag: google.maps.MapsEventListener | undefined;
    const setPin = (lat: number, lng: number) =>
      apply.current({ latitude: lat.toFixed(7), longitude: lng.toFixed(7) });

    async function load() {
      if (!configured) {
        setOptions({ key: mapsKey, language: "ar", region: "EG", v: "weekly" });
        configured = true;
      }
      const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([importLibrary("maps"), importLibrary("marker")]);
      if (disposed) return;
      const position = positionOf(initial.current);
      map.current = new Map(mapElement, {
        center: position ?? sohag, zoom: 15, mapId: process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "DEMO_MAP_ID",
        mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
      });
      marker.current = new AdvancedMarkerElement({
        position, map: map.current, gmpDraggable: true, title: "دبوس الصيدلية",
      });
      mapClick = map.current.addListener("click", (event: google.maps.MapMouseEvent) => {
        if (event.latLng) setPin(event.latLng.lat(), event.latLng.lng());
      });
      markerDrag = marker.current.addListener("dragend", (event: google.maps.MapMouseEvent) => {
        if (event.latLng) setPin(event.latLng.lat(), event.latLng.lng());
      });
      setLoaded(true);
    }
    void load().catch(() => { if (!disposed) setMapError(true); });
    return () => {
      disposed = true;
      mapClick?.remove();
      markerDrag?.remove();
      if (marker.current) marker.current.map = null;
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const position = positionOf(value);
    if (marker.current) marker.current.position = position;
    if (position) map.current?.panTo(position);
  }, [value, loaded]);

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
        {positionOf(value) && <span className="pf-location-pin">{pinName && <small>{pinName}</small>}<MapPin navy /></span>}
        {mapsKey && <div className="pf-map-canvas" ref={canvas} data-loaded={loaded} />}
        <button type="button" className="pf-btn pf-btn-outline pf-my-location" onClick={locate} disabled={locating}>
          <LocateFixed size={14} />{locating ? "جاري تحديد الموقع…" : "موقعي الحالي"}
        </button>
      </div>
      <p className="pf-subtle text-xs">{loaded ? "اضغط على الخريطة أو اسحب الدبوس لمكان الصيدلية بالضبط." :
        mapError ? "تعذّر تحميل الخريطة. استخدم موقعك الحالي أو اكتب الإحداثيات." : "استخدم موقعك الحالي أو اكتب إحداثيات الدبوس."}</p>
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
