import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Info,
  Leaf,
  Loader2,
  MapPin,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api, readImage } from "@/lib/api";
import { useLanguage } from "@/contexts/LanguageContext";
import { PageHeading } from "@/components/SiteLayout";
import type { Analysis, Park } from "@shared/athar";
import { categoryAr, categoryEn, severityAr, zones } from "@shared/athar";
export default function Report() {
  const { t, en } = useLanguage();
  const Arrow = en ? ArrowRight : ArrowLeft;
  const [parks, setParks] = useState<Park[]>([]);
  const [park, setPark] = useState("");
  const [zone, setZone] = useState("");
  const [note, setNote] = useState("");
  const [image, setImage] = useState("");
  const [filename, setFilename] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<"image" | "analysis" | "submit" | null>(
    null
  );
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    analysisId: string;
    analysis: Analysis;
  } | null>(null);
  const [humanReview, setHumanReview] = useState(false);
  const [consent, setConsent] = useState(false);
  const [success, setSuccess] = useState<{
    reference: string;
    id: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    api<Park[]>("/parks")
      .then(setParks)
      .catch(e => setError(e.message));
  }, []);
  async function choose(file?: File) {
    if (!file) return;
    setError("");
    setBusy("image");
    setResult(null);
    setConsent(false);
    try {
      setImage(await readImage(file));
      setFilename(file.name);
      setHumanReview(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  function clear() {
    setImage("");
    setFilename("");
    setResult(null);
    setConsent(false);
    if (fileRef.current) fileRef.current.value = "";
    if (cameraRef.current) cameraRef.current.value = "";
  }
  async function analyze() {
    setError("");
    if (!image || !park || !zone) {
      setError(
        t(
          "أضف صورة وحدد المتنزه والمنطقة أولًا.",
          "Add a photo, park, and area first."
        )
      );
      return;
    }
    if (!consent) {
      setError(
        t(
          "وافق على معالجة الصورة وحفظها قبل بدء التحليل.",
          "Agree to image processing and storage before starting analysis."
        )
      );
      return;
    }
    setBusy("analysis");
    try {
      const data = await api<{ analysisId: string; analysis: Analysis }>(
        "/analyze",
        {
          method: "POST",
          body: JSON.stringify({
            image,
            consent: true,
            locale: en ? "en" : "ar",
          }),
        }
      );
      setResult(data);
      setTimeout(
        () =>
          resultRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          }),
        100
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function submit() {
    if (!result) return;
    if (!consent) {
      setError(
        t(
          "يرجى الموافقة على معالجة الصورة لأغراض الرصد البيئي.",
          "Please agree to environmental image processing."
        )
      );
      return;
    }
    setError("");
    setBusy("submit");
    try {
      const created = await api<{ reference: string; id: string }>("/reports", {
        method: "POST",
        body: JSON.stringify({
          analysisId: result.analysisId,
          parkId: park,
          zone,
          note,
          humanReview,
        }),
      });
      setSuccess(created);
      localStorage.setItem("athar-last-reference", created.reference);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  const noIssue = result?.analysis.category === "none";
  const unclear = result && !result.analysis.imageClear;
  if (success)
    return (
      <main className="page-shell">
        <div className="container">
          <div className="panel success-panel fade-in">
            <span className="success-icon">
              <CheckCircle2 size={35} strokeWidth={1.6} />
            </span>
            <span className="eyebrow" style={{ justifyContent: "center" }}>
              {t("مساهمتك وصلت", "YOUR CONTRIBUTION HAS ARRIVED")}
            </span>
            <h1>
              {t(
                "شكرًا، تركت أثرًا طيبًا.",
                "Thank you for making a difference."
              )}
            </h1>
            <p>
              {t(
                "تم حفظ بلاغك بنجاح. احتفظ برقم المتابعة لتطّلع على مستجدات المعالجة دون الحاجة إلى حساب.",
                "Your report has been saved. Keep your reference to track progress without an account."
              )}
            </p>
            <div className="reference-box">
              <span>
                {t("رقم المتابعة الخاص بك", "Your private tracking reference")}
              </span>
              <div className="reference-code">
                {success.reference}
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(success.reference);
                      setCopied(true);
                      toast.success(
                        t("تم نسخ رقم المتابعة", "Reference copied")
                      );
                    } catch {
                      toast.error(
                        t(
                          "تعذر النسخ؛ حدد الرقم وانسخه يدويًا.",
                          "Please select and copy the reference manually."
                        )
                      );
                    }
                  }}
                  aria-label={t("نسخ رقم المتابعة", "Copy reference")}
                >
                  {copied ? <Check size={18} /> : <Copy size={18} />}
                </button>
              </div>
            </div>
            <div className="notice">
              <ShieldCheck size={17} />
              {t(
                "هذا الرقم يتيح الاطلاع على تفاصيل بلاغك. لا تشاركه إلا مع من تثق بهم.",
                "This reference grants access to your report details. Only share it with people you trust."
              )}
            </div>
            <div className="success-actions">
              <Link
                className="btn btn-primary"
                href={`/track?ref=${encodeURIComponent(success.reference)}`}
              >
                {t("متابعة البلاغ", "Track report")}
                <Arrow size={16} />
              </Link>
              <Link href="/" className="btn btn-outline">
                {t("العودة للرئيسية", "Back to home")}
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  return (
    <main className="page-shell">
      <div className="container">
        <PageHeading
          eyebrow={t(
            "مساهمة بسيطة، أثر يستمر",
            "A SMALL CONTRIBUTION. A LASTING IMPACT."
          )}
          title={t("أبلغ عن مشكلة بيئية", "Report an environmental issue")}
          description={t(
            "ساعدنا على حماية طبيعة الباحة. أضف صورة واضحة للمشكلة وحدد موقعها، وسيتولى أثر تحليلها قبل إرسال بلاغك.",
            "Help protect Al Baha. Add a clear photo and its location, and ATHAR will analyze the issue before you submit."
          )}
        />
        <div className="form-layout">
          <div className="panel">
            <div className="form-step-title">
              <span>1</span>
              {t("صورة تحكي الحالة", "A photo of the issue")}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png"
              hidden
              onChange={e => choose(e.target.files?.[0])}
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={e => choose(e.target.files?.[0])}
            />
            {image ? (
              <div className="upload-preview">
                <img
                  src={image}
                  alt={t(
                    "معاينة الصورة المختارة للبلاغ",
                    "Preview of your environmental report photo"
                  )}
                />
                <div className="preview-toolbar">
                  <span>
                    <CheckCircle2 size={15} color="#6b8c4d" />
                    {filename}
                  </span>
                  <span>
                    <button
                      disabled={!!busy}
                      onClick={() => fileRef.current?.click()}
                    >
                      <RefreshCw size={13} />
                      {t("استبدال", "Replace")}
                    </button>
                    <button
                      disabled={!!busy}
                      className="remove-image"
                      onClick={clear}
                    >
                      <Trash2 size={13} />
                      {t("حذف", "Remove")}
                    </button>
                  </span>
                </div>
              </div>
            ) : (
              <div
                className={`upload-area ${dragging ? "dragging" : ""}`}
                onDragOver={e => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => {
                  e.preventDefault();
                  setDragging(false);
                  choose(e.dataTransfer.files[0]);
                }}
              >
                <ImagePlus size={35} strokeWidth={1.3} />
                <h3>{t("اسحب صورتك إلى هنا", "Drag your photo here")}</h3>
                <p>
                  {t(
                    "صورة واضحة تساعدنا على فهم المشكلة بشكل أفضل.",
                    "A clear image helps us understand the issue better."
                  )}
                </p>
                <div className="upload-buttons">
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={!!busy}
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={15} />
                    {t("اختر صورة", "Choose a photo")}
                  </button>
                  <button
                    className="btn btn-outline btn-sm"
                    disabled={!!busy}
                    onClick={() => cameraRef.current?.click()}
                  >
                    <Camera size={15} />
                    {t("التقاط بالكاميرا", "Use camera")}
                  </button>
                </div>
                <p style={{ marginTop: 14, direction: "ltr" }}>
                  JPG, PNG · {t("حتى 8 ميغابايت", "Up to 8 MB")} · 200 × 200+
                </p>
              </div>
            )}
            {busy === "image" && (
              <div className="form-hint">
                <Loader2 size={13} className="loading-spin" />
                {t(
                  "جارٍ تجهيز الصورة وإزالة بياناتها الوصفية",
                  "Preparing image and removing metadata"
                )}
              </div>
            )}
            <hr className="form-divider" />
            <div className="form-step-title">
              <span>2</span>
              {t("أين لاحظت المشكلة؟", "Where did you notice it?")}
            </div>
            <div className="field-row">
              <div className="form-group">
                <label htmlFor="park">
                  {t("المتنزه أو الغابة", "Park or forest")} *
                </label>
                <select
                  id="park"
                  className="field"
                  value={park}
                  disabled={!!busy}
                  onChange={e => setPark(e.target.value)}
                >
                  <option value="">{t("اختر المتنزه", "Select a park")}</option>
                  {parks.map(p => (
                    <option key={p.id} value={p.id}>
                      {en ? p.nameEn : p.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="zone">
                  {t("المنطقة داخل المتنزه", "Area within the park")} *
                </label>
                <select
                  id="zone"
                  className="field"
                  value={zone}
                  disabled={!!busy}
                  onChange={e => setZone(e.target.value)}
                >
                  <option value="">
                    {t("اختر المنطقة", "Select an area")}
                  </option>
                  {zones.map((z, i) => (
                    <option key={z} value={z}>
                      {en
                        ? [
                            "Seating areas",
                            "Walking trails",
                            "Trees",
                            "BBQ areas",
                            "Parking",
                            "Open spaces",
                          ][i]
                        : z}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="report-note">
                {t("هل هناك ما تود إضافته؟", "Anything else to add?")}{" "}
                <small>({t("اختياري", "Optional")})</small>
              </label>
              <textarea
                id="report-note"
                className="field"
                placeholder={t(
                  "صف ما لاحظته أو أضف علامة تساعد الفريق في الوصول للموقع…",
                  "Describe what you noticed or a landmark to help the team find it…"
                )}
                value={note}
                onChange={e => setNote(e.target.value)}
                maxLength={1500}
                disabled={!!busy}
              />
              <span className="form-hint">
                <Info size={12} />
                {t(
                  "لا تضف معلومات شخصية أو صور وجوه واضحة. يُحفظ وقت البلاغ تلقائيًا.",
                  "Do not add personal details or identifiable faces. The report time is saved automatically."
                )}
              </span>
            </div>
            {!result && (
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={!!busy}
                  onChange={e => setConsent(e.target.checked)}
                />
                <span>
                  {t(
                    "أوافق على إرسال الصورة إلى خدمة ذكاء اصطناعي لتحليلها وحفظها بشكل خاص لأغراض الرصد البيئي، حتى إن لم أرسل البلاغ لاحقًا.",
                    "I agree to send this photo to an AI service for analysis and private storage for environmental monitoring, even if I do not submit the report."
                  )}{" "}
                  <Link href="/privacy" style={{ textDecoration: "underline" }}>
                    {t("سياسة الخصوصية", "Privacy policy")}
                  </Link>
                </span>
              </label>
            )}
            {!result && busy !== "analysis" && (
              <div className="submit-row">
                <p>
                  {t(
                    "ستراجع نتيجة التحليل قبل إرسال بلاغك.",
                    "You can review the AI analysis before submitting your report."
                  )}
                </p>
                <button
                  className="btn btn-primary"
                  onClick={analyze}
                  disabled={!!busy || !image || !park || !zone || !consent}
                >
                  <ScanLine size={18} />
                  {t("تحليل الصورة بالذكاء الاصطناعي", "Analyze image with AI")}
                  <Arrow size={16} />
                </button>
              </div>
            )}
            {busy === "analysis" && (
              <div className="analyzing" role="status">
                <ScanLine size={34} className="loading-spin" strokeWidth={1} />
                <h3>
                  {t(
                    "يقوم أثر بتحليل الصورة وتقييم الحالة البيئية",
                    "ATHAR is analyzing your image and assessing the environment"
                  )}
                </h3>
                <p>
                  {t(
                    "قد يستغرق التحليل قليلًا. يرجى إبقاء الصفحة مفتوحة.",
                    "This may take a moment. Please keep this page open."
                  )}
                </p>
              </div>
            )}
            {result && (
              <div ref={resultRef} className="analysis-result fade-in">
                <div className="analysis-header">
                  <ScanLine size={20} />
                  {t("نتيجة تحليل أثر", "ATHAR analysis result")}
                </div>
                <div className="analysis-body">
                  <div className="analysis-labels">
                    <span className="badge">
                      {en
                        ? categoryEn[result.analysis.category]
                        : categoryAr[result.analysis.category]}
                    </span>
                    <span className={`badge badge-${result.analysis.severity}`}>
                      {t("الخطورة: ", "Severity: ")}
                      {en
                        ? result.analysis.severity
                        : severityAr[result.analysis.severity]}
                    </span>
                    {result.analysis.needsHumanReview && (
                      <span className="badge badge-medium">
                        {t("تحتاج مراجعة بشرية", "Human review required")}
                      </span>
                    )}
                  </div>
                  {result.analysis.activeFire && (
                    <div
                      className="notice notice-error"
                      role="alert"
                      style={{ marginBottom: 17 }}
                    >
                      <AlertTriangle size={22} />
                      <div>
                        <strong>
                          {t(
                            "مؤشرات حريق نشط — سلامتك أولًا",
                            "Possible active fire — safety first"
                          )}
                        </strong>
                        <p>
                          {t(
                            "ابتعد عن الخطر واتصل فورًا بالجهات المختصة بالطوارئ. لا تنتظر معالجة بلاغ المنصة، ولا تحاول إطفاء حريق يهدد سلامتك.",
                            "Move away from danger and contact emergency services immediately. Do not wait for this report or attempt to fight a dangerous fire."
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                  <p>{result.analysis.description}</p>
                  <dl className="analysis-detail">
                    <div>
                      <dt>{t("ما الذي ظهر في الصورة؟", "Visual evidence")}</dt>
                      <dd>{result.analysis.visualReasons}</dd>
                    </div>
                    <div>
                      <dt>{t("الإجراء المقترح", "Suggested action")}</dt>
                      <dd>{result.analysis.suggestedAction}</dd>
                    </div>
                  </dl>
                  {unclear ? (
                    <div
                      className="notice notice-warning"
                      style={{ marginTop: 20 }}
                    >
                      <Info size={18} />
                      {t(
                        "الصورة غير واضحة بما يكفي. استبدلها بصورة أقرب وأكثر وضوحًا ثم أعد التحليل.",
                        "The photo is not clear enough. Replace it with a sharper, closer photo and analyze again."
                      )}
                    </div>
                  ) : noIssue ? (
                    <>
                      <div className="notice" style={{ marginTop: 20 }}>
                        <Leaf size={18} />
                        {t(
                          "لم تُرصد مشكلة بيئية في الصورة. لن تُنشأ مهمة تلقائيًا.",
                          "No environmental issue was detected. A task will not be created automatically."
                        )}
                      </div>
                      <label className="check-label">
                        <input
                          type="checkbox"
                          checked={humanReview}
                          onChange={e => setHumanReview(e.target.checked)}
                        />
                        {t(
                          "أعتقد أن هناك مشكلة وأرغب في طلب مراجعة بشرية.",
                          "I believe there is an issue and would like a human review."
                        )}
                      </label>
                    </>
                  ) : null}
                </div>
                <div className="analysis-confidence">
                  {t("الثقة الوصفية: ", "Confidence: ")}
                  {result.analysis.confidence} ·{" "}
                  {t(
                    "تقدير النموذج غير معاير، والقرار النهائي للمختص.",
                    "The model estimate is uncalibrated. Final decisions require human judgment."
                  )}
                </div>
              </div>
            )}
            {result && !unclear && (!noIssue || humanReview) && (
              <>
                <div className="submit-row">
                  <button
                    className="text-link"
                    disabled={!!busy}
                    onClick={() => {
                      setResult(null);
                      setConsent(false);
                    }}
                  >
                    <RefreshCw size={14} />
                    {t("إعادة التحليل", "Analyze again")}
                  </button>
                  <button
                    className="btn btn-primary"
                    disabled={!!busy || !consent}
                    onClick={submit}
                  >
                    {busy === "submit" ? (
                      <Loader2 size={17} className="loading-spin" />
                    ) : (
                      <CheckCircle2 size={17} />
                    )}{" "}
                    {t("تأكيد وإرسال البلاغ", "Confirm & submit report")}
                    <Arrow size={16} />
                  </button>
                </div>
              </>
            )}
            {error && (
              <div className="error-box" role="alert">
                <AlertTriangle size={18} />
                <span>{error}</span>
                <button
                  onClick={() => setError("")}
                  aria-label={t("إغلاق رسالة الخطأ", "Dismiss error")}
                  style={{ marginInlineStart: "auto" }}
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>
          <aside className="form-sidebar">
            <div className="panel">
              <span className="side-icon">
                <Camera size={23} strokeWidth={1.5} />
              </span>
              <h3>
                {t("صورة أفضل، استجابة أدق", "Better photos. Better response.")}
              </h3>
              <ul>
                <li>
                  {t(
                    "التقط الصورة في إضاءة جيدة.",
                    "Use good, natural lighting."
                  )}
                </li>
                <li>
                  {t(
                    "أظهر المشكلة والسياق المحيط بها.",
                    "Show both the issue and its surroundings."
                  )}
                </li>
                <li>
                  {t(
                    "تجنّب الصور الضبابية أو المعدلة.",
                    "Avoid blurry or edited photos."
                  )}
                </li>
                <li>
                  {t(
                    "حافظ على سلامتك أثناء التصوير.",
                    "Keep yourself safe while photographing."
                  )}
                </li>
              </ul>
            </div>
            <div className="panel">
              <span className="side-icon">
                <ShieldCheck size={23} strokeWidth={1.5} />
              </span>
              <h3>{t("خصوصيتك أولًا", "Your privacy comes first")}</h3>
              <p>
                {t(
                  "لا نطلب اسمك أو رقم هاتفك. تُحفظ الصور بشكل خاص، ويطّلع عليها الفريق المصرح له ومن يحمل رقم المتابعة.",
                  "No name or phone number is required. Images are private and accessible to authorized staff and holders of the tracking reference."
                )}
              </p>
            </div>
            <div className="notice notice-warning">
              <AlertTriangle size={18} />
              <p>
                {t(
                  "في حال وجود خطر مباشر أو حريق نشط، ابتعد عن الموقع وتواصل مع الطوارئ فورًا. البلاغ لا يغني عن اتصال الطوارئ.",
                  "For immediate danger or active fire, move to safety and contact emergency services. A report does not replace an emergency call."
                )}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
