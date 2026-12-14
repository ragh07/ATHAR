import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "@/lib/api";
import type { ParkSummary } from "@shared/athar";
import { categoryAr } from "@shared/athar";
import { useLanguage } from "@/contexts/LanguageContext";
const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!
  );
export function degradationColor(score: number | null) {
  return score === null
    ? "#8b9683"
    : score > 80
      ? "#b94339"
      : score > 60
        ? "#d37738"
        : score > 30
          ? "#d2af48"
          : "#6f9552";
}
export default function EnvironmentalMap({
  parks: provided,
  height = "470px",
  selectedPark,
  onSelect,
}: {
  parks?: ParkSummary[];
  height?: string;
  selectedPark?: string;
  onSelect?: (id: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const [data, setData] = useState<ParkSummary[]>(provided || []);
  const [error, setError] = useState("");
  const { en, t } = useLanguage();
  useEffect(() => {
    if (provided) {
      setData(provided);
      return;
    }
    api<ParkSummary[]>("/map")
      .then(setData)
      .catch(e => setError(e.message));
  }, [provided]);
  useEffect(() => {
    if (!root.current || map.current) return;
    const instance = L.map(root.current, {
      scrollWheelZoom: false,
      zoomControl: true,
    }).setView([19.99, 41.49], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(instance);
    map.current = instance;
    markers.current = L.layerGroup().addTo(instance);
    const timer = setTimeout(() => instance.invalidateSize(), 250);
    return () => {
      clearTimeout(timer);
      instance.remove();
      map.current = null;
      markers.current = null;
    };
  }, []);
  useEffect(() => {
    if (!markers.current || !map.current) return;
    markers.current.clearLayers();
    for (const p of data) {
      if (p.lat === null || p.lng === null) continue;
      const color = degradationColor(p.degradation);
      const marker = L.circleMarker([p.lat, p.lng], {
        radius: selectedPark === p.id ? 14 : 10,
        color: "white",
        weight: 3,
        fillColor: color,
        fillOpacity: 0.95,
      }).addTo(markers.current);
      const name = en ? p.nameEn : p.nameAr;
      const recommendation =
        p.degradation === null
          ? t("لا توجد بيانات كافية للتقييم.", "Insufficient data to assess.")
          : p.degradation > 60
            ? t(
                "يوصى بمراجعة ميدانية وزيادة فرق المعالجة. القرار بشري.",
                "Field review and extra response teams recommended. Human decision required."
              )
            : t(
                "استمرار الرصد ومراجعة البلاغات النشطة.",
                "Continue monitoring and reviewing active reports."
              );
      marker.bindPopup(
        `<h3>${escape(name)}</h3><p>${t("البلاغات", "Reports")}: ${p.reports}</p><p>${t("الحالات النشطة", "Active")}: ${p.active} · ${t("عالية الخطورة", "High severity")}: ${p.high}</p><p>${t("تمت معالجتها", "Resolved")}: ${p.resolved}</p><p>${t("مؤشر التدهور التجريبي", "Experimental degradation index")}: ${p.degradation === null ? "—" : `${p.degradation}/100`}</p>${p.topCategory ? `<p>${t("الأكثر رصدًا", "Most reported")}: ${escape(categoryAr[p.topCategory as keyof typeof categoryAr] || p.topCategory)}</p>` : ""}<p class="popup-notice">${escape(recommendation)}</p><p class="popup-notice">${t("الموقع على مستوى المتنزه، وليس إحداثيات البلاغ.", "Park-level location, not exact report coordinates.")}</p>`
      );
      marker.on("click", () => onSelect?.(p.id));
      if (p.id === selectedPark) {
        map.current.setView([p.lat, p.lng], 13, { animate: true });
        marker.openPopup();
      }
    }
  }, [data, selectedPark, en, onSelect]);
  return (
    <div>
      <div
        className="environmental-map"
        ref={root}
        style={{ height }}
        aria-label={t(
          "خريطة المتنزهات البيئية في الباحة",
          "Environmental map of Al Baha parks"
        )}
      />
      {error && <p className="error-box">{error}</p>}
    </div>
  );
}
