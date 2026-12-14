import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  ShieldCheck,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogIn,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { api } from "@/lib/api";
import { PageHeading } from "@/components/SiteLayout";
export default function Setup() {
  const { t, en } = useLanguage();
  const { user, loading, refresh } = useAuth();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    api<{ available: boolean }>("/setup/status")
      .then(s => setAvailable(s.available))
      .catch(e => setError(e.message));
  }, []);
  async function activate() {
    setBusy(true);
    setError("");
    try {
      await api("/setup", {
        method: "POST",
        body: JSON.stringify({ code: code.trim() }),
      });
      setCode("");
      setDone(true);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page-shell">
      <div className="container">
        <div style={{ maxWidth: 670, marginInline: "auto" }}>
          <PageHeading
            eyebrow={t("تفعيل آمن، لمرة واحدة", "SECURE, ONE-TIME ACTIVATION")}
            title={t(
              "تفعيل حساب المسؤول الأول",
              "Activate the first administrator"
            )}
            description={t(
              "هذه الصفحة مخصصة لمالك المنصة. تحتاج إلى تسجيل دخول حقيقي ورمز التهيئة الخاص الذي سُلّم لك، ولا تمنح الصلاحيات لأول زائر.",
              "This page is for the platform owner. A real sign-in and the privately supplied setup code are required. The first visitor is never automatically granted admin rights."
            )}
          />
          <div className="panel">
            <span className="side-icon">
              <ShieldCheck size={26} />
            </span>
            {done ? (
              <>
                <h2>
                  {t(
                    "تم تفعيل صلاحية المسؤول",
                    "Administrator access activated"
                  )}
                </h2>
                <div className="notice" style={{ marginTop: 20 }}>
                  <CheckCircle2 size={20} />
                  {t(
                    "أصبح حسابك مسؤولًا عن المنصة، وانتهت صلاحية رمز التهيئة. يمكنك الآن إدارة البلاغات ومنح الموظفين الصلاحيات المناسبة.",
                    "Your account is now an administrator, and the setup code has been consumed. You can manage reports and assign appropriate staff roles."
                  )}
                </div>
                <Link
                  href="/dashboard"
                  className="btn btn-primary"
                  style={{ marginTop: 25 }}
                >
                  {t("انتقل إلى لوحة التحكم", "Open dashboard")}
                  {en ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
                </Link>
              </>
            ) : user?.role === "admin" ? (
              <>
                <h2>
                  {t(
                    "حسابك يحمل صلاحية المسؤول بالفعل",
                    "You already have administrator access"
                  )}
                </h2>
                <Link
                  href="/dashboard"
                  className="btn btn-primary"
                  style={{ marginTop: 23 }}
                >
                  {t("فتح لوحة التحكم", "Open dashboard")}
                </Link>
              </>
            ) : available === false ? (
              <>
                <h2>{t("التهيئة غير متاحة", "Setup is unavailable")}</h2>
                <p className="panel-subtitle">
                  {t(
                    "ربما اكتمل التفعيل بالفعل أو انتهت مهلة الرمز. لا يمكن إنشاء مسؤول جديد من هذه الصفحة بعد تفعيل المسؤول الأول.",
                    "Setup may already be complete or the code may have expired. This page cannot create another administrator after the first activation."
                  )}
                </p>
                <Link
                  href="/dashboard"
                  className="btn btn-outline"
                  style={{ marginTop: 20 }}
                >
                  {t("دخول الجهات المختصة", "Staff portal")}
                </Link>
              </>
            ) : loading || (available === null && !error) ? (
              <div className="empty-state">
                <Loader2 size={24} className="loading-spin" />
                <p>
                  {t("جارٍ التحقق من حالة التهيئة…", "Checking setup status…")}
                </p>
              </div>
            ) : !user ? (
              <>
                <h2>{t("ابدأ بتسجيل الدخول", "Start by signing in")}</h2>
                <p className="panel-subtitle">
                  {t(
                    "استخدم حسابك الذي ترغب في تخصيصه لإدارة أثر. ستحتاج إلى رمز التهيئة بعد تسجيل الدخول.",
                    "Use the account you wish to manage ATHAR with. You will need the setup code after signing in."
                  )}
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => startLogin()}
                  style={{ marginTop: 22 }}
                >
                  <LogIn size={17} />
                  {t("تسجيل الدخول بحساب Manus", "Sign in with Manus")}
                </button>
                <div className="notice" style={{ marginTop: 21 }}>
                  <KeyRound size={17} />
                  {t(
                    "بعد تسجيل الدخول، عد إلى صفحة /setup لإكمال التفعيل.",
                    "After signing in, return to /setup to finish activation."
                  )}
                </div>
              </>
            ) : (
              <>
                <h2>
                  {t("اربط الصلاحية بحسابك", "Grant access to your account")}
                </h2>
                <p className="panel-subtitle">
                  {t("الحساب المسجل: ", "Signed-in account: ")}
                  {user.name ||
                    user.email ||
                    t("حسابك الحالي", "Your current account")}
                </p>
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    activate();
                  }}
                  style={{ marginTop: 25 }}
                >
                  <label htmlFor="setup-code" className="field-label">
                    {t("رمز التهيئة السري", "Private setup code")}
                  </label>
                  <input
                    type="password"
                    className="field"
                    id="setup-code"
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder={t(
                      "أدخل الرمز المسلّم لك بشكل خاص",
                      "Enter the code delivered privately"
                    )}
                    autoComplete="off"
                    required
                    maxLength={150}
                    dir="ltr"
                  />
                  <div
                    className="notice notice-warning"
                    style={{ marginTop: 17 }}
                  >
                    <AlertTriangle size={18} />
                    {t(
                      "يعمل الرمز مرة واحدة ويربط صلاحية المسؤول بهذا الحساب. تحقق من صحة الحساب قبل المتابعة.",
                      "This code works once and assigns administrator access to this account. Verify the account before continuing."
                    )}
                  </div>
                  <button
                    className="btn btn-primary"
                    type="submit"
                    disabled={busy || !code.trim()}
                    style={{ marginTop: 22 }}
                  >
                    {busy ? (
                      <Loader2 size={17} className="loading-spin" />
                    ) : (
                      <ShieldCheck size={17} />
                    )}{" "}
                    {t("تفعيل صلاحية المسؤول", "Activate administrator access")}
                  </button>
                </form>
              </>
            )}
            {error && (
              <div className="error-box" role="alert">
                <AlertTriangle size={18} />
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
