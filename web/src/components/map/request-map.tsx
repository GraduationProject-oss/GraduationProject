"use client";

import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { offerStatus } from "@/components/requests/response-status";
import type { PharmacyResponse } from "@/lib/api/types";
import { formatDistance } from "@/lib/format";
import { createBrandMap, loadMapLibre, patientElement, pinElement, type PinTone } from "./brand-map";

const statusText: Record<PharmacyResponse["status"], string> = {
  ACTIVE: "عرض ساري", SELECTED: "اختارها المريض", EXPIRED: "العرض انتهى", WITHDRAWN: "الصيدلية سحبت العرض",
};
const toneOf: Record<PharmacyResponse["status"], PinTone> = { ACTIVE: "teal", SELECTED: "navy", EXPIRED: "muted", WITHDRAWN: "muted" };

/** The request on the map for the admin (WEB-06): the patient's pin and every pharmacy that responded. */
export function RequestMap({ location, responses }: {
  location: { latitude?: number | null; longitude?: number | null };
  responses: PharmacyResponse[];
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [failed, setFailed] = useState(false);
  const { latitude, longitude } = location;

  useEffect(() => {
    if (!canvas.current || latitude == null || longitude == null) return;
    const element = canvas.current;
    let disposed = false;
    loadMapLibre().then((lib) => {
      if (disposed) return;
      const instance = createBrandMap(lib, element, { at: { latitude, longitude }, zoom: 14 });
      map.current = instance;
      instance.on("error", () => { if (!disposed && !instance.loaded()) setFailed(true); });
      new lib.Marker({ element: patientElement() }).setLngLat([longitude, latitude]).addTo(instance);
      const bounds = new lib.LngLatBounds([longitude, latitude], [longitude, latitude]);
      for (const response of responses) {
        const pharmacy = response.pharmacy;
        if (pharmacy?.latitude == null || pharmacy.longitude == null) continue;
        const status = offerStatus(response);
        const popup = document.createElement("div");
        popup.className = "pf-map-popup";
        popup.append(Object.assign(document.createElement("strong"), { textContent: pharmacy.name }),
          Object.assign(document.createElement("span"), { textContent: `${statusText[status]} · ${formatDistance(pharmacy.distanceMeters)}` }));
        new lib.Marker({ element: pinElement(toneOf[status], pharmacy.name, statusText[status]), anchor: "bottom" })
          .setLngLat([pharmacy.longitude, pharmacy.latitude])
          .setPopup(new lib.Popup({ offset: 42, closeButton: false }).setDOMContent(popup))
          .addTo(instance);
        bounds.extend([pharmacy.longitude, pharmacy.latitude]);
      }
      if (!bounds.isEmpty() && responses.length) instance.fitBounds(bounds, { padding: 70, maxZoom: 16, duration: 0 });
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; map.current?.remove(); map.current = null; };
  }, [latitude, longitude, responses]);

  if (latitude == null || longitude == null) return null;
  return <div className="pf-request-map">
    <div ref={canvas} className="pf-request-map-canvas" aria-label="خريطة الطلب والصيدليات اللي ردت" role="region" />
    {failed && <p className="pf-subtle text-xs">تعذّر تحميل الخريطة.</p>}
    <ul className="pf-map-legend" aria-label="مفتاح الخريطة">
      <li><span className="pf-legend-patient" />موقع المريض</li>
      <li><span style={{ background: "#159A91" }} />عرض ساري</li>
      <li><span style={{ background: "#123B50" }} />اختارها المريض</li>
      <li><span style={{ background: "#93A6AF" }} />انتهى أو اتسحب</li>
    </ul>
  </div>;
}
