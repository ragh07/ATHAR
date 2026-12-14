import { useEffect, useState } from "react";
import {
  Search,
  Loader2,
  MapPin,
  Clock3,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { Link } from "wouter";
import { api } from "@/lib/api";
import { activityLabel, zoneLabel } from "@/lib/labels";
import { useLanguage } from "@/contexts/LanguageContext";
import { PageHeading } from "@/components/SiteLayout";
import type { EnvironmentalReport, Park } from "@shared/athar";
import { categoryAr, categoryEn, severityAr, statusAr } from "@shared/athar";
const enStatus = {
  new: "New",
  review: "Under review",
  accepted: "Accepted",
  processing: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
};
export default function Track() {
  const { t, en } = useLanguage();
  const [reference, setReference] = useState(
    () => new URLSearchParams(location.search).get("ref") || ""
  );
  const [report, setReport] = useState<EnvironmentalReport | null>(null);
  const [parks, setParks] = useState<Park[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function load(ref = reference) {
    if (!ref.trim()) {
      setError(t("أدخل رقم المتابعة أولًا.", "Enter your tracking reference."));
      return;
    }
    setLoading(true);
    setError("");
    setReport(null);
    try {
      const data = await api<EnvironmentalReport>(
        `/track/${encodeURIComponent(ref.trim())}`
      );
      setReport(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    api<Park[]>("/parks")
      .then(setParks)
      .catch(() => {});
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref) load(ref);
  }, []);
  const park = parks.find(p => p.id === report?.parkId);
  return (
    <main className="page-shell">
      <div className="container">
        <div className="track-form">
          <PageHeading
            eyebrow={t(
              "مساهمتك تستحق أن تتابعها",
              "FOLLOW THE DIFFERENCE YOU MAKE"
            )}
            title={t("أين وصل بلاغك؟", "How is your report progressing?")}
            description={t(
              "أدخل رقم المتابعة الذي حصلت عليه عند إرسال البلاغ للاطلاع على الحالة وآخر المستجدات.",
              "Enter the reference you received when submitting your report to view its status and latest updates."
            )}
          />
          <div className="panel">
            <div className="form-step-title">
              <FileSearch size={21} />
              {t("متابعة البلاغ البيئي", "Track an environmental report")}
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                load();
              }}
            >
              <label htmlFor="reference" className="field-label">
                {t("رقم المتابعة", "Tracking reference")}
              </label>
              <div className="track-search">
                <input
                  id="reference"
                  className="field"
                  value={reference}
                  onChange={e => setReference(e.target.value)}
                  placeholder="ATH-…"
                  maxLength={100}
                  autoComplete="off"
                  required
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 size={17} className="loading-spin" />
                  ) : (
                    <Search size={17} />
                  )}{" "}
                  {t("عرض حالة البلاغ", "View report status")}
                </button>
              </div>
            </form>
            <p className="form-hint" style={{ marginTop: 15 }}>
              <ShieldCheck size={13} />
              {t(
                "رقم المتابعة خاص ببلاغك. لا تحتاج إلى تسجيل الدخول.",
                "Your reference is private. No sign-in is required."
              )}
            </p>
            {!reference && localStorage.getItem("athar-last-reference") && (
              <button
                className="text-link"
                style={{ marginTop: 15 }}
                onClick={() => {
                  const r = localStorage.getItem("athar-last-reference")!;
                  setReference(r);
                  load(r);
                }}
              >
                {t(
                  "متابعة آخر بلاغ أرسلته من هذا الجهاز",
                  "Track the latest report from this device"
                )}
              </button>
            )}
            {error && (
              <div className="error-box" role="alert">
                <AlertTriangle size={18} />
                {error}
              </div>
            )}
          </div>
        </div>
        {report && (
          <div
            className="panel track-results fade-in"
            style={{ maxWidth: 900, marginInline: "auto" }}
          >
            <div className="report-overview">
              <div>
                <span className="eyebrow">
                  {t("بلاغك البيئي", "YOUR ENVIRONMENTAL REPORT")}
                </span>
                <h2>
                  {en
                    ? categoryEn[report.category]
                    : categoryAr[report.category]}
                </h2>
                <div className="report-meta">
                  <span>
                    <MapPin size={13} />
                    {park
                      ? en
                        ? park.nameEn
                        : park.nameAr
                      : report.parkId} · {zoneLabel(report.zone, en)}
                  </span>
                  <span>
                    <Clock3 size={13} />
                    {new Date(report.createdAt).toLocaleString(
                      en ? "en-GB" : "ar-SA"
                    )}
                  </span>
                </div>
              </div>
              <span
                className={`badge ${report.status === "resolved" ? "badge-low" : report.status === "rejected" ? "badge-high" : "badge-medium"}`}
              >
                {en ? enStatus[report.status] : statusAr[report.status]}
              </span>
            </div>
            <div className="analysis-labels">
              <span className={`badge badge-${report.severity}`}>
                {t("الخطورة: ", "Severity: ")}
                {en ? report.severity : severityAr[report.severity]}
              </span>
              {report.parentId && (
                <span className="badge">
                  {t(
                    "مرتبط ببلاغ مشابه — تُتابع الحالة ضمن مهمة مشتركة",
                    "Linked to a similar report in a shared task"
                  )}
                </span>
              )}
            </div>
            {(report.imageUrl || report.afterImageUrl) && (
              <div className="tracking-images">
                {report.imageUrl && (
                  <figure>
                    <img
                      src={report.imageUrl}
                      alt={t("الصورة عند الإبلاغ", "Before treatment")}
                    />
                    <figcaption>
                      {t("قبل المعالجة", "Before treatment")}
                    </figcaption>
                  </figure>
                )}
                {report.afterImageUrl && (
                  <figure>
                    <img
                      src={report.afterImageUrl}
                      alt={t("الصورة بعد المعالجة", "After treatment")}
                    />
                    <figcaption>
                      {t("بعد المعالجة", "After treatment")}
                    </figcaption>
                  </figure>
                )}
              </div>
            )}
            <p style={{ fontSize: 13, color: "#7d8b70" }}>
              {report.analysis.description}
            </p>
            {report.note && (
              <div className="notice" style={{ marginTop: 17 }}>
                {report.note}
              </div>
            )}
            <hr className="form-divider" />
            <h3
              style={{
                fontSize: 17,
                display: "flex",
                gap: 8,
                alignItems: "center",
              }}
            >
              <Clock3 size={19} />
              {t("رحلة البلاغ", "Report timeline")}
            </h3>
            <div className="timeline">
              {(report.activities?.length
                ? report.activities
                : [
                    {
                      id: 0,
                      code: "created",
                      action: "created",
                      createdAt: report.createdAt,
                      note: null,
                      actor: "",
                    },
                  ]
              ).map(a => (
                <div className="timeline-item" key={a.id}>
                  <strong>{activityLabel(a.code ?? a.action, en)}</strong>
                  <small>
                    {new Date(a.createdAt).toLocaleString(
                      en ? "en-GB" : "ar-SA"
                    )}
                  </small>
                  {a.note && <p>{a.note}</p>}
                </div>
              ))}
            </div>
            {report.status === "resolved" && (
              <div className="notice">
                <CheckCircle2 size={20} />
                {t(
                  "تمت المعالجة. شكرًا لأنك كنت جزءًا من حماية طبيعتنا.",
                  "The issue has been resolved. Thank you for helping protect our natural environment."
                )}
              </div>
            )}
          </div>
        )}
        {!report && !loading && !error && (
          <div className="empty-state">
            <LeafIcon />
            <p>
              {t(
                "كل بلاغ بداية لمكان أجمل. شكرًا لاهتمامك.",
                "Every report is the beginning of a better place. Thank you for caring."
              )}
            </p>
            <Link
              className="text-link"
              style={{ marginTop: 15 }}
              href="/report"
            >
              {t("تريد تقديم بلاغ جديد؟", "Want to submit a new report?")}
              {en ? <ArrowRight size={15} /> : <ArrowLeft size={15} />}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
function LeafIcon() {
  return <ShieldCheck size={32} strokeWidth={1.4} />;
}
