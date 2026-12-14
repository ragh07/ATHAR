import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Info, MapPin, TreePine } from "lucide-react";
import EnvironmentalMap, {
  degradationColor,
} from "@/components/EnvironmentalMap";
import { PageHeading } from "@/components/SiteLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { api } from "@/lib/api";
import type { ParkSummary } from "@shared/athar";
export default function MapPage() {
  const { t, en } = useLanguage();
  const [parks, setParks] = useState<ParkSummary[]>([]);
  const [selected, setSelected] = useState(
    () => new URLSearchParams(location.search).get("park") || ""
  );
  const [error, setError] = useState("");
  useEffect(() => {
    api<ParkSummary[]>("/map")
      .then(setParks)
      .catch(e => setError(e.message));
  }, []);
  const select = useCallback((id: string) => setSelected(id), []);
  return (
    <main className="page-shell">
      <div className="container">
        <PageHeading
          eyebrow={t(
            "نظرة أوسع، قرار أفضل",
            "A WIDER VIEW. A BETTER DECISION."
          )}
          title={t("الخريطة البيئية", "The environmental map")}
          description={t(
            "تابع البلاغات ومؤشر التدهور التجريبي في متنزهات الباحة. تُحدَّث المؤشرات من البلاغات المحفوظة، ولا تمثل قياسات بيئية شاملة.",
            "Explore reported issues and the experimental degradation index across Al Baha parks. These indicators use actual reports, not comprehensive environmental measurements."
          )}
        />
        <div className="map-layout">
          <div>
            <EnvironmentalMap
              parks={parks}
              selectedPark={selected}
              onSelect={select}
              height="510px"
            />
            <div className="map-legends">
              {[
                [null, t("لا بيانات", "No data")],
                [15, t("منخفض", "Low")],
                [45, t("متوسط", "Moderate")],
                [70, t("مرتفع", "High")],
                [90, t("حرج", "Critical")],
              ].map(([n, l]) => (
                <span key={l as string}>
                  <i
                    style={{ background: degradationColor(n as number | null) }}
                  />
                  {l}
                </span>
              ))}
            </div>
            <div className="notice" style={{ marginTop: 20 }}>
              <Info size={18} />
              {t(
                "عدم وجود بلاغات لا يعني سلامة الموقع. نقاط الخريطة تمثل المتنزهات ذات الإحداثيات الموثقة، وليست مواقع دقيقة للمشكلات.",
                "No reports does not mean a site is safe. Markers show verified park locations, not exact issue coordinates."
              )}
            </div>
          </div>
          <aside>
            <h2
              style={{
                fontSize: 18,
                marginBottom: 17,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <TreePine size={20} />
              {t("متنزهات الباحة", "Al Baha parks")}
            </h2>
            <div className="map-park-list">
              {parks.map(p => (
                <button
                  key={p.id}
                  className={`map-park-btn ${p.id === selected ? "selected" : ""}`}
                  onClick={() => setSelected(p.id)}
                >
                  <strong>
                    {en ? p.nameEn : p.nameAr}
                    <span
                      className="badge"
                      style={{
                        background: degradationColor(p.degradation) + "16",
                        color: degradationColor(p.degradation),
                      }}
                    >
                      {p.degradation === null
                        ? t("لا بيانات", "No data")
                        : `${p.degradation}/100`}
                    </span>
                  </strong>
                  <span>
                    {p.reports} {t("بلاغ", "reports")} · {p.active}{" "}
                    {t("حالة نشطة", "active")}
                  </span>
                  {p.lat === null && (
                    <span>
                      <MapPin size={10} style={{ display: "inline" }} />{" "}
                      {t(
                        "الإحداثيات غير موثقة — لا تُعرض نقطة تقديرية",
                        "No verified coordinates — no estimated marker"
                      )}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <p className="map-description">
              {t(
                "الحدود التجريبية: 0–30 منخفض، 31–60 متوسط، 61–80 مرتفع، 81–100 حرج. التوصيات تحتاج إلى تقييم مختص ولا تنفّذ إغلاقًا تلقائيًا.",
                "Experimental thresholds: 0–30 low, 31–60 moderate, 61–80 high, 81–100 critical. Recommendations require specialist review; no park is closed automatically."
              )}
            </p>
            {error && (
              <div className="error-box">
                <AlertTriangle size={18} />
                {error}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
