import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useLocation, useSearch } from "wouter";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartColumn,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  Clock3,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  Flame,
  ImagePlus,
  LayoutDashboard,
  Leaf,
  Loader2,
  LockKeyhole,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sprout,
  Trees,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
} from "recharts";
import { api, readImage } from "@/lib/api";
import { activityLabel, zoneLabel } from "@/lib/labels";
import { startLogin, COOKIE_NAME } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  categoryAr,
  categoryEn,
  severityAr,
  statusAr,
  type Alert,
  type Category,
  type EnvironmentalReport,
  type ParkSummary,
  type ReportStatus,
  type Settings,
  type Severity,
  type StaffSession,
  type Stats,
} from "@shared/athar";
import "@/styles/dashboard.css";

const EnvironmentalMap = lazy(() => import("@/components/EnvironmentalMap"));
type T = (ar: string, en: string) => string;
type TeamMember = {
  id: number;
  name: string;
  email: string | null;
  role: "admin" | "staff" | "user";
};
type Notice = { text: string; error?: boolean };
const activeStatuses: ReportStatus[] = [
  "new",
  "review",
  "accepted",
  "processing",
];
const allowedTransitions: Record<ReportStatus, ReportStatus[]> = {
  new: ["review", "accepted", "rejected"],
  review: ["accepted", "rejected"],
  accepted: ["processing", "review", "rejected"],
  processing: ["resolved", "review", "rejected"],
  resolved: ["review"],
  rejected: ["review"],
};
const statusEn: Record<ReportStatus, string> = {
  new: "New",
  review: "Under review",
  accepted: "Accepted",
  processing: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
};
const severityEn: Record<Severity, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};
const severityOrder: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
const chartColors = ["#254c3b", "#72925b", "#c2a16b", "#b86c52", "#b6c3b1"];
const navItems: {
  id: string;
  ar: string;
  en: string;
  icon: LucideIcon;
  group: number;
}[] = [
  { id: "", ar: "نظرة عامة", en: "Overview", icon: LayoutDashboard, group: 0 },
  { id: "reports", ar: "البلاغات", en: "Reports", icon: FileText, group: 0 },
  {
    id: "tasks",
    ar: "المهام والأولويات",
    en: "Tasks & priorities",
    icon: ClipboardCheck,
    group: 0,
  },
  {
    id: "map",
    ar: "الخريطة البيئية",
    en: "Environmental map",
    icon: MapPin,
    group: 0,
  },
  {
    id: "analytics",
    ar: "التحليلات",
    en: "Analytics",
    icon: ChartColumn,
    group: 1,
  },
  { id: "alerts", ar: "التنبيهات", en: "Notifications", icon: Bell, group: 1 },
  {
    id: "exports",
    ar: "التقارير والتصدير",
    en: "Reports & export",
    icon: ArrowDownToLine,
    group: 1,
  },
  {
    id: "team",
    ar: "إدارة الفريق",
    en: "Team management",
    icon: Users,
    group: 2,
  },
  {
    id: "settings",
    ar: "الإعدادات",
    en: "Settings",
    icon: Settings2,
    group: 2,
  },
];
const dateFormat = (value: string | Date, en: boolean, time = false) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(en ? "en-GB" : "ar-SA-u-ca-gregory", {
        day: "numeric",
        month: "short",
        ...(time
          ? { hour: "2-digit", minute: "2-digit" }
          : { year: "numeric" }),
      }).format(date);
};
const number = (value: number) =>
  new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }).format(value);
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "تعذر إتمام الطلب.";

function useRemote<TData>(path: string, enabled: boolean, version: number) {
  const [data, setData] = useState<TData>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(enabled);
  useEffect(() => {
    let alive = true;
    if (!enabled) {
      setData(undefined);
      setError("");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    api<TData>(path)
      .then(value => {
        if (alive) setData(value);
      })
      .catch(reason => {
        if (alive) setError(errorMessage(reason));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [path, enabled, version]);
  return { data, error, loading };
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`dash-brand ${light ? "dash-brand-light" : ""}`}
      aria-label="أثر — ATHAR"
    >
      <span className="dash-brand-symbol">
        <Leaf size={28} strokeWidth={1.6} />
        <Leaf size={18} strokeWidth={1.6} />
      </span>
      <span className="dash-brand-word">
        أثر<span>ATHAR</span>
      </span>
    </Link>
  );
}
function Empty({
  t,
  title,
  description,
  icon: Icon = FileText,
}: {
  t?: T;
  title?: string;
  description?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="dash-empty">
      <span className="dash-empty-icon">
        <Icon size={27} strokeWidth={1.3} />
      </span>
      <h3>{title || t?.("لا توجد بيانات بعد", "No data yet")}</h3>
      <p>
        {description ||
          t?.(
            "ستظهر البيانات هنا بعد استقبال أول بلاغ فعلي.",
            "Data will appear here after the first real report is received."
          )}
      </p>
    </div>
  );
}
function Loading({ t }: { t: T }) {
  return (
    <div className="dash-loading" role="status">
      <Loader2 className="dash-spin" size={23} />
      <span>{t("جارٍ تحميل البيانات…", "Loading data…")}</span>
    </div>
  );
}
function ErrorBox({
  message,
  retry,
  t,
}: {
  message: string;
  retry: () => void;
  t: T;
}) {
  return (
    <div className="dash-error" role="alert">
      <CircleAlert size={21} />
      <div>
        <strong>{t("تعذر تحميل البيانات", "Unable to load data")}</strong>
        <p>{message}</p>
      </div>
      <button
        className="dash-button dash-button-small dash-button-quiet"
        onClick={retry}
      >
        <RefreshCw size={15} />
        {t("إعادة المحاولة", "Try again")}
      </button>
    </div>
  );
}
function Badge({
  value,
  kind,
  en,
}: {
  value: Severity | ReportStatus;
  kind: "severity" | "status";
  en: boolean;
}) {
  return (
    <span className={`dash-badge dash-${kind}-${value}`}>
      <i />
      {kind === "severity"
        ? en
          ? severityEn[value as Severity]
          : severityAr[value as Severity]
        : en
          ? statusEn[value as ReportStatus]
          : statusAr[value as ReportStatus]}
    </span>
  );
}
function Permission({ t }: { t: T }) {
  return (
    <div className="dash-panel">
      <Empty
        icon={LockKeyhole}
        title={t("هذه المساحة للمسؤول فقط", "Administrator access only")}
        description={t(
          "يمكن للموظفين مراجعة البلاغات وإدارة المهام. إدارة صلاحيات الفريق وإعدادات المنصة متاحة للمسؤول المعتمد فقط.",
          "Staff can review reports and manage tasks. Team permissions and platform settings are restricted to authorized administrators."
        )}
      />
    </div>
  );
}

export default function Dashboard() {
  const [location, navigate] = useLocation();
  const search = useSearch();
  const { en, t, toggle } = useLanguage();
  const tab = location.replace(/^\/dashboard\/?/, "").split("/")[0];
  const currentNav = navItems.find(item => item.id === tab);
  const [session, setSession] = useState<StaffSession | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const readOnly = session?.role === "demo";
  const isAdmin = session?.role === "admin";
  const notify = useCallback(
    (text: string, error = false) => setNotice({ text, error }),
    []
  );
  const reload = useCallback(() => setVersion(value => value + 1), []);
  const loadSession = useCallback(async () => {
    setSessionLoading(true);
    setSessionError("");
    try {
      setSession(await api<StaffSession | null>("/session"));
    } catch (error) {
      setSessionError(errorMessage(error));
    } finally {
      setSessionLoading(false);
    }
  }, []);
  useEffect(() => {
    void loadSession();
  }, [loadSession]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    setSidebarOpen(false);
  }, [location]);
  useEffect(() => {
    const id = new URLSearchParams(search).get("report");
    if (session && id) setSelectedId(id);
  }, [search, session]);
  const stats = useRemote<Stats>("/stats", !!session, version);
  const reports = useRemote<EnvironmentalReport[]>(
    "/reports",
    !!session,
    version
  );
  const alerts = useRemote<Alert[]>("/alerts", !!session, version);
  const parks = useRemote<ParkSummary[]>("/map", !!session, version);
  const team = useRemote<TeamMember[]>(
    "/team",
    !!session && isAdmin && (tab === "team" || !!selectedId),
    version
  );
  const settings = useRemote<Settings>(
    "/settings",
    !!session && isAdmin && tab === "settings",
    version
  );
  const unread = alerts.data?.filter(alert => !alert.read).length ?? 0;
  const parkName = useCallback(
    (id: string) => {
      const park = parks.data?.find(item => item.id === id);
      return park ? (en ? park.nameEn : park.nameAr) : id;
    },
    [parks.data, en]
  );
  async function demo() {
    setAuthBusy(true);
    try {
      setSession(await api<StaffSession>("/session/demo", { method: "POST" }));
      reload();
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setAuthBusy(false);
    }
  }
  async function logout() {
    setAuthBusy(true);
    try {
      await api("/session/logout", { method: "POST" });
      try {
        sessionStorage.removeItem("manus-cookie");
      } catch {
        /* Cookies are cleared server-side. */
      }
      setSession(null);
      setSelectedId(null);
      navigate("/dashboard");
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setAuthBusy(false);
    }
  }
  const signIn = async () => {
    setAuthBusy(true);
    try {
      // The demo cookie takes precedence over Manus authentication; clear it first.
      if (readOnly) await api("/session/logout", { method: "POST" });
      startLogin();
    } catch (error) {
      notify(errorMessage(error), true);
      setAuthBusy(false);
    }
  };
  const toast = notice && (
    <div
      className={`dash-toast ${notice.error ? "dash-toast-error" : ""}`}
      dir={en ? "ltr" : "rtl"}
      role={notice.error ? "alert" : "status"}
    >
      {notice.error ? <CircleAlert size={20} /> : <CheckCheck size={20} />}
      <span>{notice.text}</span>
      <button
        aria-label={t("إغلاق", "Dismiss")}
        onClick={() => setNotice(null)}
      >
        <X size={17} />
      </button>
    </div>
  );

  if (!session)
    return (
      <div className="dash-login" dir={en ? "ltr" : "rtl"}>
        <aside className="dash-login-story">
          <Brand light />
          <div className="dash-login-orbit">
            <span />
            <span />
            <span />
            <Trees size={112} strokeWidth={0.7} />
          </div>
          <div className="dash-login-story-copy">
            <span className="dash-eyebrow">ENVIRONMENTAL INTELLIGENCE</span>
            <h1>
              {t(
                "الطبيعة أمانة.\nوإدارتها مسؤولية.",
                "Nature is a trust.\nStewardship is our responsibility."
              )}
            </h1>
            <p>
              {t(
                "من بلاغ مجتمعي إلى استجابة ميدانية. مساحة واحدة لمتابعة بيئة الباحة، وتوجيه الجهود حيث تصنع الفرق.",
                "From a community report to a field response. One workspace to monitor Al Baha’s environment and direct efforts where they matter."
              )}
            </p>
            <div className="dash-login-features">
              <span>
                <ShieldCheck size={17} />
                {t("وصول آمن", "Secure access")}
              </span>
              <span>
                <Activity size={17} />
                {t("قرارات مبنية على البيانات", "Data-informed decisions")}
              </span>
            </div>
          </div>
          <p className="dash-login-bottom">
            {t("أثر مستدام، يبدأ من هنا.", "Lasting impact starts here.")}
            <Sprout size={18} />
          </p>
        </aside>
        <main className="dash-login-main">
          <Link href="/" className="dash-back-link">
            {en ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}
            {t("العودة إلى المنصة", "Back to the platform")}
          </Link>
          <button
            className="dash-language-button dash-login-language"
            onClick={toggle}
            aria-label={en ? "التبديل إلى العربية" : "Switch to English"}
          >
            {en ? "العربية" : "EN"}
          </button>
          <div className="dash-login-card">
            <span className="dash-login-lock">
              <LockKeyhole size={27} strokeWidth={1.5} />
            </span>
            <span className="dash-eyebrow">ATHAR WORKSPACE</span>
            <h2>
              {t("مرحبًا بك في مساحة الأثر", "Welcome to the ATHAR workspace")}
            </h2>
            <p>
              {t(
                "لوحة التحكم الخاصة بفريق الرصد والمعالجة البيئية.",
                "The workspace for environmental monitoring and field response teams."
              )}
            </p>
            {sessionLoading ? (
              <Loading t={t} />
            ) : (
              <>
                {sessionError && (
                  <ErrorBox message={sessionError} retry={loadSession} t={t} />
                )}
                <button
                  className="dash-button dash-button-primary dash-login-action"
                  onClick={signIn}
                  disabled={authBusy}
                >
                  <LogIn size={19} />
                  {t(
                    "تسجيل الدخول للموظفين المعتمدين",
                    "Sign in as authorized staff"
                  )}
                  {en ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
                </button>
                <p className="dash-login-hint">
                  <ShieldCheck size={15} />
                  {t(
                    "تسجيل دخول آمن عبر Manus. تُحدد صلاحية حسابك من مسؤول المنصة.",
                    "Secure Manus authentication. Your platform administrator assigns account permissions."
                  )}
                </p>
                <Link
                  href="/setup"
                  className="dash-back-link"
                  style={{
                    justifyContent: "center",
                    marginTop: 16,
                    fontSize: 12,
                  }}
                >
                  <ShieldCheck size={14} />
                  {t(
                    "مالك المنصة؟ فعّل حساب المسؤول الأول",
                    "Platform owner? Activate the first administrator"
                  )}
                </Link>
                <div className="dash-login-divider">
                  <span />
                  {t("تعرّف على مساحة العمل", "Explore the workspace")}
                  <span />
                </div>
                <button
                  className="dash-button dash-button-outline dash-login-action"
                  onClick={demo}
                  disabled={authBusy}
                >
                  {authBusy ? (
                    <Loader2 size={18} className="dash-spin" />
                  ) : (
                    <Eye size={19} />
                  )}
                  {t("استعراض اللوحة للقراءة فقط", "Open the read-only demo")}
                </button>
                <div className="dash-login-demo-note">
                  {t(
                    "لا يتيح الاستعراض عرض بلاغات خاصة أو تعديل البيانات، ولا يعرض إحصاءات مصطنعة.",
                    "The demo does not expose private reports, allow changes, or display fabricated statistics."
                  )}
                </div>
              </>
            )}
            <div className="dash-login-privacy">
              <LockKeyhole size={13} />
              {t(
                "بيانات البلاغات وصورها متاحة للموظفين المخولين فقط.",
                "Report data and images are accessible only to authorized staff."
              )}
            </div>
          </div>
          <footer>
            ATHAR <span>·</span>{" "}
            {t("نرصد اليوم، لنحمي الغد", "Monitor today. Protect tomorrow.")}
          </footer>
        </main>
        {toast}
      </div>
    );

  const sortedReports = [...(reports.data || [])].sort(
    (a, b) =>
      severityOrder[a.severity] - severityOrder[b.severity] ||
      b.priority - a.priority ||
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  const title = currentNav
    ? t(currentNav.ar, currentNav.en)
    : t("صفحة غير موجودة", "Page not found");
  const subtitles: Record<string, [string, string]> = {
    "": [
      "صورة أوضح لبيئتنا، وقرارات تصنع أثرًا.",
      "A clearer picture of our environment. Decisions that make a difference.",
    ],
    reports: [
      "كل بلاغ خطوة نحو بيئة أفضل. راجع، صنّف، وتابع الاستجابة.",
      "Every report is a step toward a better environment. Review, classify, and follow through.",
    ],
    tasks: [
      "الأعلى خطورة أولًا، ثم درجة الأولوية. من الرصد إلى المعالجة.",
      "Highest severity first, then priority score. From observation to resolution.",
    ],
    map: [
      "توزيع البلاغات على المتنزهات ذات المواقع الموثقة.",
      "Reports across parks with verified geographical coordinates.",
    ],
    analytics: [
      "مؤشرات فعلية من البلاغات المستلمة، دون تقديرات مصطنعة.",
      "Real indicators from received reports, without fabricated estimates.",
    ],
    alerts: [
      "تابع المستجدات التي تحتاج إلى انتباه فريقك.",
      "Keep track of updates that need your team’s attention.",
    ],
    exports: [
      "حوّل بيانات الرصد إلى تقارير قابلة للمشاركة والتحليل.",
      "Turn monitoring data into reports for sharing and analysis.",
    ],
    team: [
      "أشخاص يعملون معًا لحماية طبيعة الباحة.",
      "People working together to protect Al Baha’s natural environment.",
    ],
    settings: [
      "إعدادات واضحة لأولوية الاستجابة والمؤشرات البيئية.",
      "Transparent settings for response priority and environmental indicators.",
    ],
  };
  return (
    <div className="dash-root" dir={en ? "ltr" : "rtl"}>
      {sidebarOpen && (
        <button
          className="dash-sidebar-backdrop"
          aria-label={t("إغلاق القائمة", "Close navigation")}
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside
        className={`dash-sidebar ${sidebarOpen ? "dash-sidebar-open" : ""}`}
      >
        <div className="dash-sidebar-brand">
          <Brand light />
          <button
            className="dash-icon-button dash-mobile-close"
            aria-label={t("إغلاق القائمة", "Close navigation")}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="dash-workspace-label">
          <i />
          {t("مساحة العمل البيئية", "ENVIRONMENTAL WORKSPACE")}
        </div>
        <nav aria-label={t("التنقل في لوحة التحكم", "Dashboard navigation")}>
          {[0, 1, 2].map(group => (
            <div className="dash-nav-group" key={group}>
              <span className="dash-nav-label">
                {group === 0
                  ? t("إدارة الرصد", "MONITORING")
                  : group === 1
                    ? t("البيانات والمتابعة", "INSIGHTS & FOLLOW-UP")
                    : t("إدارة المنصة", "WORKSPACE")}
              </span>
              {navItems
                .filter(item => item.group === group)
                .map(item => (
                  <Link
                    key={item.id}
                    href={`/dashboard${item.id ? `/${item.id}` : ""}`}
                    className={`dash-nav-item ${tab === item.id ? "dash-nav-active" : ""}`}
                    aria-current={tab === item.id ? "page" : undefined}
                  >
                    <item.icon size={19} strokeWidth={1.7} />
                    <span>{t(item.ar, item.en)}</span>
                    {item.id === "alerts" && unread > 0 ? (
                      <b className="dash-nav-count">{unread}</b>
                    ) : item.id === tab ? (
                      <i className="dash-nav-active-dot" />
                    ) : null}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
        <div className="dash-sidebar-bottom">
          <div className="dash-sidebar-message">
            <Sprout size={24} strokeWidth={1.3} />
            <strong>
              {t(
                "كل بلاغ، فرصة للحماية.",
                "Every report. A chance to protect."
              )}
            </strong>
            <p>
              {t(
                "معًا نترك أثرًا أخضر.",
                "Together, we leave a greener legacy."
              )}
            </p>
          </div>
          <Link href="/" className="dash-public-link">
            {t("زيارة المنصة العامة", "Visit public platform")}
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </aside>
      <div className="dash-workspace">
        <header className="dash-topbar">
          <div className="dash-breadcrumb">
            <button
              className="dash-icon-button dash-menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t("فتح القائمة", "Open navigation")}
            >
              <Menu size={21} />
            </button>
            <span>{t("لوحة التحكم", "Workspace")}</span>
            {en ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            <strong>{title}</strong>
          </div>
          <div className="dash-topbar-actions">
            <button
              className="dash-language-button"
              onClick={toggle}
              aria-label={en ? "التبديل إلى العربية" : "Switch to English"}
            >
              {en ? "العربية" : "EN"}
            </button>
            <span className="dash-topbar-date">
              <CalendarDays size={15} />
              {dateFormat(new Date(), en)}
            </span>
            <Link
              href="/dashboard/alerts"
              className="dash-notification"
              aria-label={t(
                `التنبيهات، ${unread} غير مقروءة`,
                `Notifications, ${unread} unread`
              )}
            >
              <Bell size={20} />
              {unread > 0 && <i />}
            </Link>
            <div className="dash-topbar-user">
              <span className="dash-avatar">
                {session.name?.charAt(0) || "A"}
              </span>
              <span>
                <strong>{session.name}</strong>
                <small>
                  {readOnly
                    ? t("استعراض", "Read-only demo")
                    : isAdmin
                      ? t("مسؤول المنصة", "Administrator")
                      : t("فريق الرصد", "Monitoring staff")}
                </small>
              </span>
            </div>
            <button
              className="dash-icon-button dash-logout"
              onClick={logout}
              disabled={authBusy}
              title={t("تسجيل الخروج", "Sign out")}
              aria-label={t("تسجيل الخروج", "Sign out")}
            >
              {authBusy ? (
                <Loader2 size={18} className="dash-spin" />
              ) : (
                <LogOut size={18} />
              )}
            </button>
          </div>
        </header>
        <main className="dash-main">
          {readOnly && (
            <div className="dash-demo-banner">
              <Eye size={19} />
              <div>
                <strong>
                  {t("وضع الاستعراض — للقراءة فقط", "Demo mode — read only")}
                </strong>
                <span>
                  {t(
                    "لا توجد بلاغات خاصة أو بيانات مصطنعة. جميع إجراءات التعديل معطلة.",
                    "No private reports or fabricated data. All editing actions are disabled."
                  )}
                </span>
              </div>
              <button
                className="dash-button dash-button-small dash-button-outline"
                onClick={signIn}
              >
                {t("دخول الموظفين", "Staff sign in")}
                <LogIn size={15} />
              </button>
            </div>
          )}
          <section className="dash-page-heading">
            <div>
              <span className="dash-eyebrow">
                {tab
                  ? "ATHAR / " + tab.toUpperCase()
                  : "YOUR ENVIRONMENT, AT A GLANCE"}
              </span>
              <h1>
                {title}
                <span className="dash-heading-dot">.</span>
              </h1>
              <p>{subtitles[tab] && t(...subtitles[tab])}</p>
            </div>
            <button
              className="dash-button dash-button-outline"
              onClick={reload}
              disabled={stats.loading || reports.loading}
            >
              <RefreshCw
                size={16}
                className={stats.loading || reports.loading ? "dash-spin" : ""}
              />
              {t("تحديث البيانات", "Refresh data")}
            </button>
          </section>
          {tab === "" && (
            <>
              {stats.error ? (
                <ErrorBox message={stats.error} retry={reload} t={t} />
              ) : stats.loading && !stats.data ? (
                <Loading t={t} />
              ) : (
                stats.data && (
                  <>
                    <Kpis stats={stats.data} t={t} />
                    <div className="dash-chart-grid">
                      <CategoryChart stats={stats.data} t={t} en={en} />
                      <DailyChart stats={stats.data} t={t} en={en} />
                    </div>
                  </>
                )
              )}
              <section className="dash-panel dash-recent-panel">
                <div className="dash-panel-heading">
                  <div>
                    <h2>{t("أحدث البلاغات", "Recent reports")}</h2>
                    <p>
                      {t(
                        "آخر ما رصده المجتمع، بترتيب وقت الاستلام.",
                        "The latest community observations, ordered by date received."
                      )}
                    </p>
                  </div>
                  <Link className="dash-text-link" href="/dashboard/reports">
                    {t("عرض جميع البلاغات", "View all reports")}
                    {en ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
                  </Link>
                </div>
                {reports.error ? (
                  <ErrorBox message={reports.error} retry={reload} t={t} />
                ) : reports.loading && !reports.data ? (
                  <Loading t={t} />
                ) : (
                  <ReportsTable
                    reports={[...(reports.data || [])]
                      .sort(
                        (a, b) =>
                          new Date(b.createdAt).getTime() -
                          new Date(a.createdAt).getTime()
                      )
                      .slice(0, 5)}
                    en={en}
                    t={t}
                    parkName={parkName}
                    onOpen={setSelectedId}
                  />
                )}
              </section>
              <div className="dash-footnote">
                <ShieldCheck size={15} />
                {t(
                  "تُحتسب المؤشرات من البلاغات الفعلية فقط. غياب البلاغات لا يعني خلو الموقع من المشكلات.",
                  "Indicators are calculated only from real reports. No reports does not mean a site is free of issues."
                )}
              </div>
            </>
          )}
          {(tab === "reports" || tab === "tasks") &&
            (reports.error ? (
              <ErrorBox message={reports.error} retry={reload} t={t} />
            ) : reports.loading && !reports.data ? (
              <Loading t={t} />
            ) : (
              <ReportList
                key={tab}
                reports={
                  tab === "tasks"
                    ? sortedReports.filter(
                        report =>
                          !report.parentId &&
                          activeStatuses.includes(report.status)
                      )
                    : sortedReports
                }
                parks={parks.data || []}
                en={en}
                t={t}
                parkName={parkName}
                onOpen={setSelectedId}
                tasks={tab === "tasks"}
              />
            ))}
          {tab === "map" && (
            <>
              <div className="dash-panel dash-map-panel">
                <div className="dash-panel-heading">
                  <div>
                    <h2>
                      {t("المتنزهات تحت الرصد", "Parks under observation")}
                    </h2>
                    <p>
                      {t(
                        "المواقع الموثقة فقط · البيانات إجمالية ولا تتضمن صور البلاغات",
                        "Verified locations only · Aggregated data, no report images"
                      )}
                    </p>
                  </div>
                  <span className="dash-subtle-pill">
                    <MapPin size={14} />
                    OpenStreetMap
                  </span>
                </div>
                {parks.error ? (
                  <ErrorBox message={parks.error} retry={reload} t={t} />
                ) : parks.loading && !parks.data ? (
                  <Loading t={t} />
                ) : (
                  <Suspense fallback={<Loading t={t} />}>
                    <EnvironmentalMap parks={parks.data} height="480px" />
                  </Suspense>
                )}
              </div>
              <div className="dash-footnote">
                <CircleAlert size={15} />
                {t(
                  "المواقع غير الموثقة لا تُعرض كنقاط على الخريطة. مؤشر التدهور إرشادي وليس تقييمًا علميًا لصحة الموقع.",
                  "Unverified locations are not plotted. The degradation indicator is guidance, not a scientific assessment of a site’s health."
                )}
              </div>
              {parks.data && (
                <div className="dash-park-grid">
                  {parks.data.map(park => (
                    <div className="dash-panel dash-park-card" key={park.id}>
                      <span className="dash-park-icon">
                        <Trees size={21} />
                      </span>
                      <h3>{en ? park.nameEn : park.nameAr}</h3>
                      <div>
                        <span>
                          {t("البلاغات", "Reports")}
                          <b>{number(park.reports)}</b>
                        </span>
                        <span>
                          {t("نشطة", "Active")}
                          <b>{number(park.active)}</b>
                        </span>
                        <span>
                          {t("عالية الخطورة", "High severity")}
                          <b>{number(park.high)}</b>
                        </span>
                      </div>
                      {park.lat == null || park.lng == null ? (
                        <small>
                          {t(
                            "الموقع الجغرافي غير موثق",
                            "Coordinates not verified"
                          )}
                        </small>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {tab === "analytics" &&
            (stats.error ? (
              <ErrorBox message={stats.error} retry={reload} t={t} />
            ) : stats.loading && !stats.data ? (
              <Loading t={t} />
            ) : (
              stats.data && (
                <>
                  <Kpis stats={stats.data} t={t} />
                  <div className="dash-chart-grid">
                    <CategoryChart stats={stats.data} t={t} en={en} />
                    <DailyChart stats={stats.data} t={t} en={en} />
                  </div>
                  <SeverityChart stats={stats.data} t={t} en={en} />
                  <div className="dash-footnote">
                    <CircleAlert size={15} />
                    {t(
                      "زمن الاستجابة ومعدل الإنجاز مبنيان على سجلات المنصة، وليسا تقييمًا شاملًا لجودة البيئة.",
                      "Response time and completion rate are based on platform records, not a comprehensive assessment of environmental quality."
                    )}
                  </div>
                </>
              )
            ))}
          {tab === "alerts" && (
            <AlertsPanel
              data={alerts.data}
              loading={alerts.loading}
              error={alerts.error}
              t={t}
              en={en}
              readOnly={readOnly}
              reload={reload}
              notify={notify}
              onOpen={setSelectedId}
              parkName={parkName}
            />
          )}
          {tab === "exports" && (
            <ExportsPanel
              reports={reports.data}
              error={reports.error}
              loading={reports.loading}
              parks={parks.data || []}
              parkName={parkName}
              t={t}
              en={en}
              notify={notify}
              reload={reload}
            />
          )}
          {tab === "team" &&
            (isAdmin ? (
              <TeamPanel
                data={team.data}
                loading={team.loading}
                error={team.error}
                session={session}
                t={t}
                notify={notify}
                reload={reload}
              />
            ) : (
              <Permission t={t} />
            ))}
          {tab === "settings" &&
            (isAdmin ? (
              settings.error ? (
                <ErrorBox message={settings.error} retry={reload} t={t} />
              ) : settings.loading && !settings.data ? (
                <Loading t={t} />
              ) : (
                settings.data && (
                  <SettingsPanel
                    data={settings.data}
                    t={t}
                    notify={notify}
                    reload={reload}
                  />
                )
              )
            ) : (
              <Permission t={t} />
            ))}
          {!currentNav && (
            <div className="dash-panel">
              <Empty
                icon={Search}
                title={t("لم نجد هذه الصفحة", "We could not find this page")}
                description={t(
                  "اختر قسمًا من القائمة الجانبية للمتابعة.",
                  "Choose a section from the sidebar to continue."
                )}
              />
              <Link
                className="dash-button dash-button-primary dash-center-button"
                href="/dashboard"
              >
                {t("العودة إلى النظرة العامة", "Back to overview")}
              </Link>
            </div>
          )}
          <footer className="dash-footer">
            <span>
              ATHAR <i>/</i>{" "}
              {t("نرصد اليوم، لنحمي الغد", "Monitor today. Protect tomorrow.")}
            </span>
            <span>
              <span className="dash-status-dot" />
              {t(
                "منصة الرصد البيئي · الباحة",
                "Environmental monitoring · Al Baha"
              )}
            </span>
          </footer>
        </main>
      </div>
      <ReportDialog
        id={selectedId}
        onClose={() => {
          setSelectedId(null);
          if (new URLSearchParams(search).has("report"))
            navigate("/dashboard/reports", { replace: true });
        }}
        en={en}
        t={t}
        readOnly={readOnly}
        team={team.data || []}
        parkName={parkName}
        notify={notify}
        reload={reload}
      />
      {toast}
    </div>
  );
}

function Kpis({ stats, t }: { stats: Stats; t: T }) {
  const cards: {
    label: string;
    value: string;
    icon: LucideIcon;
    hint: string;
    tone?: string;
  }[] = [
    {
      label: t("إجمالي البلاغات", "Total reports"),
      value: number(stats.total),
      icon: FileText,
      hint: t("جميع البلاغات المستلمة", "All received reports"),
    },
    {
      label: t("بلاغات نشطة", "Active reports"),
      value: number(stats.open),
      icon: ClipboardCheck,
      hint: t("تنتظر استكمال الاستجابة", "Awaiting completion"),
    },
    {
      label: t("عالية الخطورة", "High severity"),
      value: number(stats.high),
      icon: Flame,
      hint: t("تحتاج إلى اهتمام مبكر", "Require early attention"),
      tone: "danger",
    },
    {
      label: t("قيد المعالجة", "In progress"),
      value: number(stats.processing),
      icon: Activity,
      hint: t("بدأ العمل على معالجتها", "Response has started"),
      tone: "amber",
    },
    {
      label: t("تمت المعالجة", "Resolved reports"),
      value: number(stats.resolved),
      icon: FileCheck2,
      hint: t("أُغلقت بعد المعالجة", "Closed after resolution"),
      tone: "green",
    },
    {
      label: t("معدل الإنجاز", "Completion rate"),
      value: `${number(stats.completionRate)}%`,
      icon: ChartColumn,
      hint: t(
        "من البلاغات المستقلة غير المرفوضة",
        "Of eligible independent reports"
      ),
      tone: "green",
    },
    {
      label: t("متوسط الاستجابة", "Average response"),
      value:
        stats.averageResponseHours == null
          ? "—"
          : `${number(stats.averageResponseHours)}`,
      icon: Clock3,
      hint:
        stats.averageResponseHours == null
          ? t("لا توجد استجابة مسجلة بعد", "No recorded response yet")
          : t("ساعة، حسب سجلات الاستجابة", "Hours, based on response records"),
    },
    {
      label: t("متنزهات مرصودة", "Monitored parks"),
      value: number(stats.parksMonitored),
      icon: Trees,
      hint: t("متنزهات لها بلاغات مستلمة", "Parks with received reports"),
    },
  ];
  return (
    <section
      className="dash-kpi-grid"
      aria-label={t("مؤشرات الرصد", "Monitoring indicators")}
    >
      {cards.map(card => (
        <article
          className={`dash-kpi ${card.tone ? `dash-kpi-${card.tone}` : ""}`}
          key={card.label}
        >
          <div className="dash-kpi-top">
            <span>{card.label}</span>
            <span className="dash-kpi-icon">
              <card.icon size={19} strokeWidth={1.7} />
            </span>
          </div>
          <strong className="dash-kpi-value" dir="ltr">
            {card.value}
          </strong>
          <p>{card.hint}</p>
        </article>
      ))}
    </section>
  );
}
function CategoryChart({ stats, t, en }: { stats: Stats; t: T; en: boolean }) {
  const data = stats.byCategory
    .filter(item => item.value > 0)
    .map(item => ({
      ...item,
      name: (en ? categoryEn : categoryAr)[item.name as Category] || item.name,
    }));
  return (
    <section className="dash-panel dash-category-chart">
      <div className="dash-panel-heading">
        <div>
          <h2>{t("البلاغات حسب النوع", "Reports by category")}</h2>
          <p>
            {t(
              "توزيع المشكلات البيئية المرصودة",
              "Distribution of observed environmental issues"
            )}
          </p>
        </div>
        <span className="dash-chart-symbol">
          <ChartColumn size={19} />
        </span>
      </div>
      {data.length ? (
        <>
          <div
            className="dash-donut"
            role="img"
            aria-label={t(
              "التوزيع الفعلي لفئات البلاغات",
              "Actual distribution of report categories"
            )}
          >
            <ResponsiveContainer width="100%" height={214}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={65}
                  outerRadius={88}
                  paddingAngle={3}
                  stroke="none"
                >
                  {data.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={chartColors[index % chartColors.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #e5e9e1",
                    fontFamily: "inherit",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="dash-donut-label">
              <b>{number(data.reduce((sum, item) => sum + item.value, 0))}</b>
              <span>{t("بلاغ", "reports")}</span>
            </div>
          </div>
          <div className="dash-chart-legend">
            {data.map((item, index) => (
              <div key={item.name}>
                <i
                  style={{
                    background: chartColors[index % chartColors.length],
                  }}
                />
                <span>{item.name}</span>
                <b>{number(item.value)}</b>
              </div>
            ))}
          </div>
        </>
      ) : (
        <Empty
          icon={ChartColumn}
          title={t("لم تُرصد فئات بعد", "No categories recorded yet")}
          description={t(
            "سيظهر التوزيع مع استقبال البلاغات وتحليلها.",
            "The distribution will appear as reports are received and analyzed."
          )}
        />
      )}
    </section>
  );
}
function DailyChart({ stats, t, en }: { stats: Stats; t: T; en: boolean }) {
  const hasData = stats.daily.some(item => item.count > 0 || item.resolved > 0);
  return (
    <section className="dash-panel dash-daily-chart">
      <div className="dash-panel-heading">
        <div>
          <h2>{t("حركة البلاغات", "Report activity")}</h2>
          <p>
            {t(
              "البلاغات المستلمة والمعالجة يوميًا",
              "Reports received and resolved each day"
            )}
          </p>
        </div>
        <span className="dash-subtle-pill">
          <CalendarDays size={13} />
          {t("حسب السجل اليومي", "Daily records")}
        </span>
      </div>
      {hasData ? (
        <>
          <div className="dash-inline-legend">
            <span>
              <i style={{ background: "#315b42" }} />
              {t("المستلمة", "Received")}
            </span>
            <span>
              <i style={{ background: "#bba471" }} />
              {t("المعالجة", "Resolved")}
            </span>
          </div>
          <div
            className="dash-chart-area"
            dir="ltr"
            role="img"
            aria-label={t(
              "البلاغات المستلمة والمعالجة حسب اليوم",
              "Received and resolved reports by day"
            )}
          >
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart
                data={stats.daily}
                margin={{ top: 12, right: 14, left: -24, bottom: 6 }}
              >
                <defs>
                  <linearGradient id="dashGreen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5a805c" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#5a805c" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 5"
                  vertical={false}
                  stroke="#e9ece6"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={value => {
                    const d = new Date(value);
                    return Number.isNaN(d.getTime())
                      ? value
                      : `${d.getDate()}/${d.getMonth() + 1}`;
                  }}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#8a9289" }}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#8a9289" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #e5e9e1",
                    fontFamily: "inherit",
                    fontSize: 12,
                  }}
                  labelFormatter={value => dateFormat(String(value), en)}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  name={t("المستلمة", "Received")}
                  stroke="#315b42"
                  strokeWidth={2.5}
                  fill="url(#dashGreen)"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name={t("المعالجة", "Resolved")}
                  stroke="#bba471"
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <Empty
          icon={Activity}
          title={t("المشهد لم يبدأ بعد", "The story is yet to begin")}
          description={t(
            "بمجرد وصول أول بلاغ، يظهر هنا سجل الرصد والمعالجة اليومي.",
            "Once the first report arrives, daily monitoring and response activity will appear here."
          )}
        />
      )}
    </section>
  );
}
function SeverityChart({ stats, t, en }: { stats: Stats; t: T; en: boolean }) {
  const data = stats.bySeverity
    .filter(item => item.value > 0)
    .map(item => ({
      ...item,
      name: (en ? severityEn : severityAr)[item.name as Severity] || item.name,
    }));
  return (
    <section className="dash-panel dash-severity-chart">
      <div className="dash-panel-heading">
        <div>
          <h2>{t("مستويات الخطورة", "Severity levels")}</h2>
          <p>
            {t(
              "توزيع البلاغات حسب التصنيف الحالي",
              "Reports by their current severity classification"
            )}
          </p>
        </div>
      </div>
      {data.length ? (
        <div
          dir="ltr"
          role="img"
          aria-label={t(
            "عدد البلاغات حسب الخطورة",
            "Report counts by severity"
          )}
        >
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={data}
              barSize={40}
              margin={{ left: -20, right: 20 }}
            >
              <CartesianGrid
                strokeDasharray="3 5"
                vertical={false}
                stroke="#e9ece6"
              />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12 }}
              />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ fontFamily: "inherit", borderRadius: 10 }}
              />
              <Bar
                dataKey="value"
                name={t("البلاغات", "Reports")}
                fill="#4f7942"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Empty icon={ChartColumn} t={t} />
      )}
    </section>
  );
}

function ReportsTable({
  reports,
  en,
  t,
  parkName,
  onOpen,
  tasks = false,
}: {
  reports: EnvironmentalReport[];
  en: boolean;
  t: T;
  parkName: (id: string) => string;
  onOpen: (id: string) => void;
  tasks?: boolean;
}) {
  if (!reports.length)
    return (
      <Empty
        icon={tasks ? ClipboardCheck : FileText}
        title={
          tasks
            ? t("لا توجد مهام نشطة", "No active tasks")
            : t("لا توجد بلاغات لعرضها", "No reports to display")
        }
        description={
          tasks
            ? t(
                "ستُرتّب البلاغات التي تحتاج إلى استجابة هنا حسب الخطورة والأولوية.",
                "Reports needing a response will be ordered here by severity and priority."
              )
            : t(
                "ستظهر البلاغات الفعلية هنا عند وصولها. يمكنك أيضًا تعديل خيارات التصفية.",
                "Real reports will appear here when received. You can also adjust your filters."
              )
        }
      />
    );
  return (
    <div className="dash-table-wrap">
      <table className="dash-table">
        <thead>
          <tr>
            <th>{t("رقم البلاغ", "Reference")}</th>
            <th>{t("الموقع", "Location")}</th>
            <th>{t("نوع المشكلة", "Issue category")}</th>
            <th>{t("الخطورة", "Severity")}</th>
            <th>{t("الأولوية", "Priority")}</th>
            <th>{t("الحالة", "Status")}</th>
            <th>{t("التاريخ", "Date")}</th>
            <th>
              <span className="dash-sr-only">{t("التفاصيل", "Details")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {reports.map(report => (
            <tr key={report.id}>
              <td>
                <button
                  className="dash-report-reference"
                  onClick={() => onOpen(report.id)}
                  dir="ltr"
                >
                  {report.reference}
                </button>
                {report.parentId && (
                  <small className="dash-merged-label">
                    {t("بلاغ مدمج", "Merged report")}
                  </small>
                )}
              </td>
              <td>
                <strong className="dash-table-place">
                  {parkName(report.parkId)}
                </strong>
                <small>{zoneLabel(report.zone, en)}</small>
              </td>
              <td>{(en ? categoryEn : categoryAr)[report.category]}</td>
              <td>
                <Badge value={report.severity} kind="severity" en={en} />
              </td>
              <td>
                <span className="dash-priority" dir="ltr">
                  {number(report.priority)}
                  <small>/100</small>
                </span>
              </td>
              <td>
                <Badge value={report.status} kind="status" en={en} />
              </td>
              <td className="dash-date-cell">
                {dateFormat(report.createdAt, en)}
              </td>
              <td>
                <button
                  className="dash-row-action"
                  onClick={() => onOpen(report.id)}
                  title={t("مراجعة البلاغ", "Review report")}
                  aria-label={t(
                    `مراجعة البلاغ ${report.reference}`,
                    `Review report ${report.reference}`
                  )}
                >
                  {en ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function ReportList({
  reports,
  parks,
  en,
  t,
  parkName,
  onOpen,
  tasks,
}: {
  reports: EnvironmentalReport[];
  parks: ParkSummary[];
  en: boolean;
  t: T;
  parkName: (id: string) => string;
  onOpen: (id: string) => void;
  tasks: boolean;
}) {
  const [query, setQuery] = useState("");
  const [park, setPark] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const filtered = useMemo(
    () =>
      reports.filter(
        report =>
          (!park || report.parkId === park) &&
          (!category || report.category === category) &&
          (!severity || report.severity === severity) &&
          (!status || report.status === status) &&
          (!query ||
            `${report.reference} ${report.zone} ${parkName(report.parkId)} ${(en ? categoryEn : categoryAr)[report.category]}`
              .toLowerCase()
              .includes(query.trim().toLowerCase()))
      ),
    [reports, park, category, severity, status, query, parkName, en]
  );
  useEffect(() => {
    setPage(1);
  }, [park, category, severity, status, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 12));
  const currentPage = Math.min(page, pageCount);
  const hasFilters = !!(query || park || category || severity || status);
  return (
    <section className="dash-panel">
      <div className="dash-panel-heading">
        <div>
          <h2>
            {tasks
              ? t("قائمة الاستجابة", "Response queue")
              : t("سجل البلاغات", "Report register")}
            <span className="dash-heading-count">{filtered.length}</span>
          </h2>
          <p>
            {t(
              "الترتيب: الخطورة أولًا، ثم درجة الأولوية من الأعلى إلى الأقل.",
              "Order: severity first, then priority score from highest to lowest."
            )}
          </p>
        </div>
        <span className="dash-sort-note">
          <Filter size={14} />
          {t("ترتيب حسب الأولوية", "Priority order")}
        </span>
      </div>
      <div className="dash-filters">
        <label className="dash-search">
          <Search size={17} />
          <input
            aria-label={t("البحث في البلاغات", "Search reports")}
            placeholder={t(
              "ابحث برقم البلاغ أو الموقع…",
              "Search reference or location…"
            )}
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </label>
        <select
          aria-label={t("تصفية حسب المتنزه", "Filter by park")}
          value={park}
          onChange={event => setPark(event.target.value)}
        >
          <option value="">{t("جميع المتنزهات", "All parks")}</option>
          {parks.map(item => (
            <option key={item.id} value={item.id}>
              {en ? item.nameEn : item.nameAr}
            </option>
          ))}
        </select>
        <select
          aria-label={t("تصفية حسب نوع المشكلة", "Filter by category")}
          value={category}
          onChange={event => setCategory(event.target.value)}
        >
          <option value="">{t("جميع الأنواع", "All categories")}</option>
          {Object.entries(en ? categoryEn : categoryAr).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label={t("تصفية حسب الخطورة", "Filter by severity")}
          value={severity}
          onChange={event => setSeverity(event.target.value)}
        >
          <option value="">{t("جميع درجات الخطورة", "All severities")}</option>
          {Object.entries(en ? severityEn : severityAr).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label={t("تصفية حسب الحالة", "Filter by status")}
          value={status}
          onChange={event => setStatus(event.target.value)}
        >
          <option value="">{t("جميع الحالات", "All statuses")}</option>
          {Object.entries(en ? statusEn : statusAr)
            .filter(
              ([key]) => !tasks || activeStatuses.includes(key as ReportStatus)
            )
            .map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
        </select>
        {hasFilters && (
          <button
            className="dash-icon-button"
            title={t("مسح التصفية", "Clear filters")}
            aria-label={t("مسح التصفية", "Clear filters")}
            onClick={() => {
              setQuery("");
              setPark("");
              setCategory("");
              setSeverity("");
              setStatus("");
            }}
          >
            <X size={17} />
          </button>
        )}
      </div>
      <ReportsTable
        reports={filtered.slice((currentPage - 1) * 12, currentPage * 12)}
        en={en}
        t={t}
        parkName={parkName}
        onOpen={onOpen}
        tasks={tasks}
      />
      {filtered.length > 0 && (
        <div className="dash-pagination">
          <span>
            {t(
              `عرض ${(currentPage - 1) * 12 + 1}–${Math.min(currentPage * 12, filtered.length)} من ${filtered.length} بلاغ`,
              `Showing ${(currentPage - 1) * 12 + 1}–${Math.min(currentPage * 12, filtered.length)} of ${filtered.length} reports`
            )}
          </span>
          <div>
            <button
              className="dash-icon-button"
              disabled={currentPage <= 1}
              aria-label={t("الصفحة السابقة", "Previous page")}
              onClick={() => setPage(currentPage - 1)}
            >
              {en ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}
            </button>
            <span>
              {currentPage} / {pageCount}
            </span>
            <button
              className="dash-icon-button"
              disabled={currentPage >= pageCount}
              aria-label={t("الصفحة التالية", "Next page")}
              onClick={() => setPage(currentPage + 1)}
            >
              {en ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function ReportDialog({
  id,
  onClose,
  en,
  t,
  readOnly,
  team,
  parkName,
  notify,
  reload,
}: {
  id: string | null;
  onClose: () => void;
  en: boolean;
  t: T;
  readOnly: boolean;
  team: TeamMember[];
  parkName: (id: string) => string;
  notify: (text: string, error?: boolean) => void;
  reload: () => void;
}) {
  const [version, setVersion] = useState(0);
  const detail = useRemote<EnvironmentalReport>(
    `/reports/${encodeURIComponent(id || "")}`,
    !!id,
    version
  );
  const [severity, setSeverity] = useState<Severity>("low");
  const [category, setCategory] = useState<Category>("waste");
  const [status, setStatus] = useState<ReportStatus>("new");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [afterImage, setAfterImage] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageView, setImageView] = useState<"before" | "after">("before");
  useEffect(() => {
    if (!detail.data || detail.data.id !== id) return;
    setSeverity(detail.data.severity);
    setCategory(detail.data.category);
    setStatus(detail.data.status);
    setAssignedTo(detail.data.assignedTo || "");
    setReason("");
    setNote("");
    setAfterImage("");
    setImageView("before");
  }, [detail.data, id]);
  const report = detail.data?.id === id ? detail.data : undefined;
  const dirty =
    report &&
    (severity !== report.severity ||
      category !== report.category ||
      status !== report.status ||
      assignedTo !== (report.assignedTo || "") ||
      !!note.trim() ||
      !!afterImage);
  const needsReason =
    !!report &&
    (severity !== report.severity ||
      category !== report.category ||
      (status === "rejected" && status !== report.status));
  const valid =
    !!report &&
    (!needsReason || reason.trim().length > 0) &&
    (status !== "resolved" || !!afterImage || !!report.afterImageUrl);
  async function save() {
    if (!report || report.parentId || readOnly || !dirty || !valid) return;
    setSaving(true);
    const patch: Record<string, unknown> = {};
    if (severity !== report.severity) {
      patch.severity = severity;
    }
    if (needsReason) patch.reason = reason.trim();
    if (category !== report.category) patch.category = category;
    if (status !== report.status) patch.status = status;
    if (note.trim()) patch.note = note.trim();
    if (afterImage) patch.afterImage = afterImage;
    if (assignedTo !== (report.assignedTo || ""))
      patch.assignedTo = assignedTo || null;
    try {
      await api(`/reports/${encodeURIComponent(report.id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      notify(
        t(
          "تم حفظ التحديث وتسجيله في سجل البلاغ.",
          "Update saved and added to the report activity log."
        )
      );
      reload();
      setVersion(value => value + 1);
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setSaving(false);
    }
  }
  async function unmerge() {
    if (
      !report ||
      readOnly ||
      !window.confirm(
        t(
          "هل تريد فصل هذا البلاغ عن البلاغ الرئيسي؟ سيُسجل الإجراء.",
          "Unmerge this report from the parent report? The action will be logged."
        )
      )
    )
      return;
    setSaving(true);
    try {
      await api(`/reports/${encodeURIComponent(report.id)}/unmerge`, {
        method: "POST",
      });
      notify(t("تم فك دمج البلاغ.", "Report unmerged."));
      reload();
      setVersion(value => value + 1);
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog.Root
      open={!!id}
      onOpenChange={open => {
        if (!open && !saving) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dash-dialog-overlay" />
        <Dialog.Content
          className="dash-dialog"
          dir={en ? "ltr" : "rtl"}
          onEscapeKeyDown={event => {
            if (saving) event.preventDefault();
          }}
          onPointerDownOutside={event => {
            if (saving) event.preventDefault();
          }}
        >
          <header className="dash-dialog-header">
            <div>
              <span className="dash-eyebrow">REPORT DETAILS</span>
              <Dialog.Title>
                {t("مراجعة البلاغ", "Review report")}{" "}
                {report && <span dir="ltr">{report.reference}</span>}
              </Dialog.Title>
              <Dialog.Description>
                {t(
                  "راجع الدليل البصري وتابع إجراءات الاستجابة.",
                  "Review visual evidence and follow up on response actions."
                )}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                className="dash-icon-button"
                disabled={saving}
                aria-label={t("إغلاق", "Close")}
              >
                <X size={21} />
              </button>
            </Dialog.Close>
          </header>
          <div className="dash-dialog-body">
            {detail.loading ? (
              <Loading t={t} />
            ) : detail.error ? (
              <ErrorBox
                message={detail.error}
                retry={() => setVersion(value => value + 1)}
                t={t}
              />
            ) : (
              report && (
                <>
                  {readOnly && (
                    <div className="dash-inline-warning">
                      <Eye size={17} />
                      {t(
                        "وضع الاستعراض — للقراءة فقط",
                        "Demo mode — read only"
                      )}
                    </div>
                  )}
                  <div className="dash-report-meta">
                    <span>
                      <MapPin size={15} />
                      {parkName(report.parkId)} · {zoneLabel(report.zone, en)}
                    </span>
                    <span>
                      <CalendarDays size={15} />
                      {dateFormat(report.createdAt, en, true)}
                    </span>
                    <Badge value={report.severity} kind="severity" en={en} />
                    <Badge value={report.status} kind="status" en={en} />
                  </div>
                  {report.parentId && (
                    <div className="dash-inline-warning">
                      <FileText size={17} />
                      <div>
                        {t(
                          "هذا البلاغ مرتبط بمهمة أصلية. عدّل المهمة الأصلية أو فك الدمج أولًا.",
                          "This report is linked to a parent task. Update the parent task or unmerge it first."
                        )}{" "}
                        <Link
                          className="dash-text-link"
                          href={`/dashboard/reports?report=${encodeURIComponent(report.parentId)}`}
                        >
                          {t("فتح المهمة الأصلية", "Open parent task")}
                        </Link>
                      </div>
                    </div>
                  )}
                  <div className="dash-detail-grid">
                    <section>
                      <div className="dash-image-tabs">
                        <button
                          className={
                            imageView === "before"
                              ? "dash-image-tab-active"
                              : ""
                          }
                          onClick={() => setImageView("before")}
                        >
                          {t("قبل المعالجة", "Before response")}
                        </button>
                        <button
                          className={
                            imageView === "after" ? "dash-image-tab-active" : ""
                          }
                          onClick={() => setImageView("after")}
                        >
                          {t("بعد المعالجة", "After response")}
                          {(afterImage || report.afterImageUrl) && (
                            <Check size={13} />
                          )}
                        </button>
                      </div>
                      <div className="dash-report-image">
                        {(
                          imageView === "before"
                            ? report.imageUrl
                            : afterImage || report.afterImageUrl
                        ) ? (
                          <img
                            src={
                              imageView === "before"
                                ? report.imageUrl
                                : afterImage || report.afterImageUrl
                            }
                            alt={
                              imageView === "before"
                                ? t(
                                    "صورة البلاغ الأصلية",
                                    "Original report image"
                                  )
                                : t(
                                    "صورة الموقع بعد المعالجة",
                                    "Site after response"
                                  )
                            }
                          />
                        ) : (
                          <Empty
                            icon={ImagePlus}
                            title={t(
                              "لا توجد صورة متاحة",
                              "No image available"
                            )}
                            description={
                              imageView === "after"
                                ? t(
                                    "أرفق صورة بعد المعالجة قبل إغلاق البلاغ.",
                                    "Attach an after-response image before closing this report."
                                  )
                                : t(
                                    "تعذر عرض الصورة. قد تحتاج إلى تحديث رابطها.",
                                    "The image could not be displayed. Its private link may need refreshing."
                                  )
                            }
                          />
                        )}
                      </div>
                      {report.note && (
                        <div className="dash-detail-note">
                          <MessageSquareText size={16} />
                          <div>
                            <strong>
                              {t("ملاحظة مُرسل البلاغ", "Reporter’s note")}
                            </strong>
                            <p>{report.note}</p>
                          </div>
                        </div>
                      )}
                      <section className="dash-analysis">
                        <h3>
                          <Sprout size={17} />
                          {t(
                            "قراءة الصورة بالذكاء الاصطناعي",
                            "AI image assessment"
                          )}
                        </h3>
                        <p>{report.analysis.description}</p>
                        <dl>
                          <dt>{t("الدليل البصري", "Visual evidence")}</dt>
                          <dd>{report.analysis.visualReasons}</dd>
                          <dt>{t("الإجراء المقترح", "Suggested action")}</dt>
                          <dd>{report.analysis.suggestedAction}</dd>
                          <dt>
                            {t("الثقة الوصفية", "Qualitative confidence")}
                          </dt>
                          <dd>{report.analysis.confidence}</dd>
                        </dl>
                        <p className="dash-analysis-disclaimer">
                          {t(
                            "تحليل مساعد غير معاير علميًا، ولا يغني عن التحقق البشري.",
                            "An uncalibrated assistive assessment, not a replacement for human verification."
                          )}
                        </p>
                        {report.analysis.needsHumanReview && (
                          <div className="dash-inline-warning">
                            <Eye size={15} />
                            {t(
                              "تحتاج النتيجة إلى مراجعة بشرية",
                              "Human review required"
                            )}
                          </div>
                        )}
                        {report.analysis.activeFire && (
                          <div className="dash-inline-warning dash-inline-danger">
                            <Flame size={16} />
                            {t(
                              "اشتباه حريق نشط. يُرجى اتباع إجراءات الطوارئ المعتمدة، وعدم الاعتماد على المنصة للطوارئ.",
                              "Possible active fire. Follow established emergency procedures; do not rely on this platform for emergencies."
                            )}
                          </div>
                        )}
                      </section>
                    </section>
                    <section className="dash-review-form">
                      <h3>{t("إجراءات المتابعة", "Response actions")}</h3>
                      <div className="dash-priority-detail">
                        <span>{t("درجة الأولوية", "Priority score")}</span>
                        <b dir="ltr">
                          {number(report.priority)}
                          <small> / 100</small>
                        </b>
                        <small>
                          {t(
                            `${report.duplicateCount} بلاغات مرتبطة بالتكرار`,
                            `${report.duplicateCount} repeat reports`
                          )}
                        </small>
                      </div>
                      <fieldset
                        disabled={readOnly || saving || !!report.parentId}
                      >
                        <label className="dash-field">
                          <span>{t("نوع المشكلة", "Issue category")}</span>
                          <select
                            value={category}
                            onChange={event =>
                              setCategory(event.target.value as Category)
                            }
                          >
                            {Object.entries(en ? categoryEn : categoryAr).map(
                              ([value, label]) => (
                                <option value={value} key={value}>
                                  {label}
                                </option>
                              )
                            )}
                          </select>
                        </label>
                        <label className="dash-field">
                          <span>{t("درجة الخطورة", "Severity")}</span>
                          <select
                            value={severity}
                            onChange={event =>
                              setSeverity(event.target.value as Severity)
                            }
                          >
                            {Object.entries(en ? severityEn : severityAr).map(
                              ([value, label]) => (
                                <option value={value} key={value}>
                                  {label}
                                </option>
                              )
                            )}
                          </select>
                        </label>
                        {needsReason && (
                          <label className="dash-field">
                            <span>
                              {t(
                                status === "rejected"
                                  ? "سبب الرفض / تعديل التصنيف أو الخطورة *"
                                  : "سبب تعديل التصنيف أو الخطورة *",
                                status === "rejected"
                                  ? "Reason for rejection / category or severity change *"
                                  : "Reason for category or severity change *"
                              )}
                            </span>
                            <textarea
                              value={reason}
                              onChange={event => setReason(event.target.value)}
                              placeholder={t(
                                "وضّح ما استندت إليه في التعديل…",
                                "Explain the evidence supporting this change…"
                              )}
                              rows={2}
                              maxLength={1000}
                              required
                            />
                          </label>
                        )}
                        <label className="dash-field">
                          <span>{t("حالة البلاغ", "Report status")}</span>
                          <select
                            value={status}
                            onChange={event =>
                              setStatus(event.target.value as ReportStatus)
                            }
                          >
                            {Object.entries(en ? statusEn : statusAr)
                              .filter(
                                ([value]) =>
                                  value === report.status ||
                                  allowedTransitions[report.status].includes(
                                    value as ReportStatus
                                  )
                              )
                              .map(([value, label]) => (
                                <option value={value} key={value}>
                                  {label}
                                </option>
                              ))}
                          </select>
                        </label>
                        {activeStatuses.includes(report.status) &&
                          report.status !== "processing" && (
                            <button
                              className="dash-button dash-button-outline dash-full-width"
                              type="button"
                              onClick={() =>
                                setStatus(
                                  report.status === "accepted"
                                    ? "processing"
                                    : "accepted"
                                )
                              }
                            >
                              <ClipboardCheck size={16} />
                              {report.status === "accepted"
                                ? t(
                                    "تحديد الحالة: قيد المعالجة",
                                    "Set status: in progress"
                                  )
                                : t(
                                    "تحديد الحالة: استلام المهمة",
                                    "Set status: accepted"
                                  )}
                            </button>
                          )}
                        {team.length > 0 && (
                          <label className="dash-field">
                            <span>{t("إسناد المهمة", "Assign to")}</span>
                            <select
                              value={assignedTo}
                              onChange={event =>
                                setAssignedTo(event.target.value)
                              }
                            >
                              <option value="">
                                {t("غير مسندة", "Unassigned")}
                              </option>
                              {team
                                .filter(member => member.role !== "user")
                                .map(member => (
                                  <option
                                    key={member.id}
                                    value={String(member.id)}
                                  >
                                    {member.name}
                                  </option>
                                ))}
                            </select>
                          </label>
                        )}
                        <label className="dash-field">
                          <span>
                            {t(
                              "ملاحظة متابعة داخلية",
                              "Internal follow-up note"
                            )}
                          </span>
                          <textarea
                            value={note}
                            onChange={event => setNote(event.target.value)}
                            rows={3}
                            maxLength={2000}
                            placeholder={t(
                              "أضف ما تم اتخاذه من إجراءات…",
                              "Record the actions taken…"
                            )}
                          />
                        </label>
                        <label className="dash-upload-after">
                          <ImagePlus size={22} />
                          <strong>
                            {uploading
                              ? t("جارٍ تجهيز الصورة…", "Preparing image…")
                              : afterImage
                                ? t(
                                    "تم تجهيز صورة بعد المعالجة",
                                    "After-response image ready"
                                  )
                                : t(
                                    "إرفاق صورة بعد المعالجة",
                                    "Attach after-response image"
                                  )}
                          </strong>
                          <span>
                            JPG / PNG · {t("حتى 8 ميغابايت", "Up to 8 MB")}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png"
                            disabled={readOnly || uploading || saving}
                            aria-label={t(
                              "صورة بعد المعالجة",
                              "After-response image"
                            )}
                            onChange={async event => {
                              const file = event.target.files?.[0];
                              event.target.value = "";
                              if (!file) return;
                              setUploading(true);
                              try {
                                setAfterImage(await readImage(file));
                                setImageView("after");
                              } catch (error) {
                                notify(errorMessage(error), true);
                              } finally {
                                setUploading(false);
                              }
                            }}
                          />
                        </label>
                        {afterImage && (
                          <button
                            type="button"
                            className="dash-text-link"
                            onClick={() => setAfterImage("")}
                          >
                            {t("إزالة الصورة الجديدة", "Remove new image")}
                          </button>
                        )}
                        {status === "resolved" &&
                          !afterImage &&
                          !report.afterImageUrl && (
                            <div className="dash-inline-warning">
                              <CircleAlert size={16} />
                              {t(
                                "إغلاق البلاغ يتطلب صورة بعد المعالجة.",
                                "An after-response image is required to close this report."
                              )}
                            </div>
                          )}
                        <button
                          className="dash-button dash-button-primary dash-full-width"
                          disabled={
                            readOnly || saving || uploading || !dirty || !valid
                          }
                          onClick={save}
                        >
                          {saving ? (
                            <Loader2 className="dash-spin" size={17} />
                          ) : (
                            <CheckCheck size={17} />
                          )}
                          {t("حفظ تحديث البلاغ", "Save report update")}
                        </button>
                      </fieldset>
                      {report.parentId && (
                        <button
                          className="dash-button dash-button-outline dash-full-width"
                          onClick={unmerge}
                          disabled={saving || readOnly}
                        >
                          <FileText size={16} />
                          {t("فك دمج هذا البلاغ", "Unmerge this report")}
                        </button>
                      )}
                      <p className="dash-form-footnote">
                        <ShieldCheck size={13} />
                        {t(
                          "تُسجل جميع التعديلات باسم الموظف ووقتها.",
                          "All changes are logged with staff identity and time."
                        )}
                      </p>
                    </section>
                  </div>
                  <section className="dash-activity-log">
                    <h3>
                      <Clock3 size={17} />
                      {t("سجل الإجراءات", "Activity log")}
                    </h3>
                    {report.activities?.length ? (
                      <ol>
                        {report.activities.map(item => (
                          <li key={item.id}>
                            <i />
                            <div>
                              <strong>
                                {activityLabel(item.code ?? item.action, en)}
                              </strong>
                              {item.note && <p>{item.note}</p>}
                              <small>
                                {item.actor} ·{" "}
                                {dateFormat(item.createdAt, en, true)}
                              </small>
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="dash-muted">
                        {t(
                          "لا توجد إجراءات إضافية مسجلة.",
                          "No additional actions recorded."
                        )}
                      </p>
                    )}
                  </section>
                </>
              )
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function AlertsPanel({
  data,
  loading,
  error,
  t,
  en,
  readOnly,
  reload,
  notify,
  onOpen,
  parkName,
}: {
  data?: Alert[];
  loading: boolean;
  error: string;
  t: T;
  en: boolean;
  readOnly: boolean;
  reload: () => void;
  notify: (text: string, error?: boolean) => void;
  onOpen: (id: string) => void;
  parkName: (id: string) => string;
}) {
  const [busy, setBusy] = useState<number | null>(null);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const filtered = data?.filter(alert => !onlyUnread || !alert.read) || [];
  const markRead = async (id: number) => {
    if (readOnly) return;
    setBusy(id);
    try {
      await api(`/alerts/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ read: true }),
      });
      reload();
      notify(t("تم تحديد التنبيه كمقروء.", "Notification marked as read."));
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="dash-panel">
      <div className="dash-panel-heading">
        <div>
          <h2>
            {t("صندوق التنبيهات", "Notification inbox")}
            <span className="dash-heading-count">
              {data?.filter(alert => !alert.read).length ?? 0}
            </span>
          </h2>
          <p>
            {t(
              "المستجدات المرتبطة بالبلاغات وأولويات الاستجابة",
              "Updates related to reports and response priorities"
            )}
          </p>
        </div>
        <label className="dash-checkbox">
          <input
            type="checkbox"
            checked={onlyUnread}
            onChange={event => setOnlyUnread(event.target.checked)}
          />
          {t("غير المقروءة فقط", "Unread only")}
        </label>
      </div>
      {error ? (
        <ErrorBox message={error} retry={reload} t={t} />
      ) : loading && !data ? (
        <Loading t={t} />
      ) : !filtered.length ? (
        <Empty
          icon={Bell}
          title={t("كل شيء هادئ هنا", "All quiet here")}
          description={t(
            "لا توجد تنبيهات لعرضها الآن. ستظهر المستجدات الفعلية في هذه المساحة.",
            "No notifications to display right now. Real updates will appear in this space."
          )}
        />
      ) : (
        <div className="dash-alert-list">
          {[...filtered]
            .sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            )
            .map(alert => (
              <article
                className={`dash-alert-item ${!alert.read ? "dash-alert-unread" : ""}`}
                key={alert.id}
              >
                <span className="dash-alert-icon">
                  <Bell size={20} />
                </span>
                <div>
                  <h3>
                    {alert.title}
                    {!alert.read && <i />}
                  </h3>
                  <p>
                    {alert.parkId && `${parkName(alert.parkId)} · `}
                    {dateFormat(alert.createdAt, en, true)}
                  </p>
                  {alert.reportId && (
                    <Link
                      href={`/dashboard/reports?report=${encodeURIComponent(alert.reportId)}`}
                      onClick={() => onOpen(alert.reportId!)}
                      className="dash-text-link"
                    >
                      {t("فتح البلاغ المرتبط", "Open related report")}
                      {en ? <ArrowRight size={14} /> : <ArrowLeft size={14} />}
                    </Link>
                  )}
                </div>
                {!alert.read && (
                  <button
                    className="dash-button dash-button-small dash-button-outline"
                    disabled={readOnly || busy !== null}
                    onClick={() => markRead(alert.id)}
                  >
                    {busy === alert.id ? (
                      <Loader2 size={15} className="dash-spin" />
                    ) : (
                      <Check size={15} />
                    )}
                    {t("تحديد كمقروء", "Mark as read")}
                  </button>
                )}
              </article>
            ))}
        </div>
      )}
    </section>
  );
}

function csvCell(value: unknown) {
  let string = String(value ?? "").replace(
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,
    ""
  );
  if (/^[\s]*[=+@-]/.test(string) || /^[\t\r\n]/.test(string))
    string = "'" + string;
  return `"${string.replace(/"/g, '""')}"`;
}
function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function ExportsPanel({
  reports,
  error,
  loading,
  parks,
  parkName,
  t,
  en,
  notify,
  reload,
}: {
  reports?: EnvironmentalReport[];
  error: string;
  loading: boolean;
  parks: ParkSummary[];
  parkName: (id: string) => string;
  t: T;
  en: boolean;
  notify: (text: string, error?: boolean) => void;
  reload: () => void;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [park, setPark] = useState("");
  const [busy, setBusy] = useState(false);
  const invalid = !!(from && to && from > to);
  const filtered = (reports || []).filter(report => {
    const date = new Date(report.createdAt);
    const first = from ? new Date(`${from}T00:00:00`) : null;
    const last = to ? new Date(`${to}T23:59:59.999`) : null;
    return (
      (!park || report.parkId === park) &&
      (!first || date >= first) &&
      (!last || date <= last)
    );
  });
  async function download() {
    if (!filtered.length || invalid) return;
    setBusy(true);
    try {
      let blob: Blob;
      if (!from && !to && !park) {
        let token: string | null = null;
        try {
          const raw = sessionStorage.getItem("manus-cookie");
          const pair = raw
            ?.split(";")
            .find(part => part.trim().startsWith(`${COOKIE_NAME}=`));
          token = pair?.trim().slice(COOKIE_NAME.length + 1) || null;
        } catch {
          /* Cookie authentication remains available. */
        }
        const response = await fetch("/api/athar/export", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(
            body.error || t("تعذر تصدير البيانات.", "Unable to export data.")
          );
        }
        const csv = await response.text();
        blob = new Blob([csv.startsWith("\uFEFF") ? csv : "\uFEFF" + csv], {
          type: "text/csv;charset=utf-8;",
        });
      } else {
        const header = [
          t("رقم البلاغ", "Reference"),
          t("المتنزه", "Park"),
          t("المنطقة", "Zone"),
          t("النوع", "Category"),
          t("الخطورة", "Severity"),
          t("الحالة", "Status"),
          t("الأولوية", "Priority"),
          t("التكرار", "Repeat reports"),
          t("وقت الإنشاء", "Created at"),
          t("وقت المعالجة", "Resolved at"),
        ];
        const rows = filtered.map(report => [
          report.reference,
          parkName(report.parkId),
          report.zone,
          (en ? categoryEn : categoryAr)[report.category],
          (en ? severityEn : severityAr)[report.severity],
          (en ? statusEn : statusAr)[report.status],
          report.priority,
          report.duplicateCount,
          report.createdAt,
          report.resolvedAt,
        ]);
        blob = new Blob(
          [
            "\uFEFF" +
              [header, ...rows]
                .map(row => row.map(csvCell).join(","))
                .join("\r\n"),
          ],
          { type: "text/csv;charset=utf-8;" }
        );
      }
      saveBlob(
        blob,
        `ATHAR-reports-${new Date().toISOString().slice(0, 10)}.csv`
      );
      notify(t("تم تنزيل ملف البلاغات.", "Report file downloaded."));
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="dash-panel dash-export-panel">
        <div className="dash-export-intro">
          <span className="dash-export-icon">
            <Download size={30} strokeWidth={1.4} />
          </span>
          <div>
            <h2>
              {t(
                "بيانات واضحة. أثر قابل للقياس.",
                "Clear data. Measurable impact."
              )}
            </h2>
            <p>
              {t(
                "نزّل سجل البلاغات الفعلي بصيغة CSV المتوافقة مع Excel، أو حدد نطاقًا للتصدير.",
                "Download actual report records as an Excel-compatible CSV, or choose a filtered scope."
              )}
            </p>
          </div>
          <span className="dash-file-tag">CSV</span>
        </div>
        <div className="dash-export-filters">
          <label className="dash-field">
            <span>{t("من تاريخ", "From date")}</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={event => setFrom(event.target.value)}
            />
          </label>
          <label className="dash-field">
            <span>{t("إلى تاريخ", "To date")}</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={event => setTo(event.target.value)}
            />
          </label>
          <label className="dash-field">
            <span>{t("المتنزه", "Park")}</span>
            <select
              value={park}
              onChange={event => setPark(event.target.value)}
            >
              <option value="">{t("جميع المتنزهات", "All parks")}</option>
              {parks.map(item => (
                <option value={item.id} key={item.id}>
                  {en ? item.nameEn : item.nameAr}
                </option>
              ))}
            </select>
          </label>
          <button
            className="dash-button dash-button-primary"
            onClick={download}
            disabled={busy || loading || !!error || invalid || !filtered.length}
          >
            {busy ? (
              <Loader2 size={17} className="dash-spin" />
            ) : (
              <ArrowDownToLine size={17} />
            )}
            {t("تنزيل ملف CSV", "Download CSV")}
          </button>
        </div>
        {invalid && (
          <div className="dash-inline-warning">
            {t(
              "يجب أن يكون تاريخ البداية قبل تاريخ النهاية.",
              "The start date must not be after the end date."
            )}
          </div>
        )}
        <div className="dash-export-summary">
          <span>
            <FileText size={16} />
            {t(
              `${filtered.length} بلاغ ضمن النطاق المحدد`,
              `${filtered.length} reports in the selected scope`
            )}
          </span>
          <span>
            {t(
              "لا يشمل صور البلاغات أو بيانات حسابات الفريق",
              "Export excludes report images and team account details"
            )}
          </span>
        </div>
      </section>
      <section className="dash-panel">
        <div className="dash-panel-heading">
          <div>
            <h2>{t("معاينة نطاق التصدير", "Export scope preview")}</h2>
            <p>
              {t(
                "أول 10 سجلات من البيانات الفعلية المطابقة للتصفية.",
                "The first 10 real records matching your filters."
              )}
            </p>
          </div>
        </div>
        {error ? (
          <ErrorBox message={error} retry={reload} t={t} />
        ) : loading && !reports ? (
          <Loading t={t} />
        ) : filtered.length ? (
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>{t("رقم البلاغ", "Reference")}</th>
                  <th>{t("المتنزه", "Park")}</th>
                  <th>{t("نوع المشكلة", "Issue category")}</th>
                  <th>{t("الحالة", "Status")}</th>
                  <th>{t("التاريخ", "Date")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 10).map(report => (
                  <tr key={report.id}>
                    <td dir="ltr">{report.reference}</td>
                    <td>{parkName(report.parkId)}</td>
                    <td>{(en ? categoryEn : categoryAr)[report.category]}</td>
                    <td>
                      <Badge value={report.status} kind="status" en={en} />
                    </td>
                    <td>{dateFormat(report.createdAt, en)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            icon={Download}
            title={t("لا توجد بيانات للتصدير", "No data to export")}
            description={t(
              "عندما تصل بلاغات فعلية، ستتمكن من تنزيل سجلها من هنا. جرّب أيضًا توسيع نطاق التصفية.",
              "Once real reports arrive, their records can be downloaded here. You can also broaden the filter scope."
            )}
          />
        )}
      </section>
    </>
  );
}
function TeamPanel({
  data,
  loading,
  error,
  session,
  t,
  notify,
  reload,
}: {
  data?: TeamMember[];
  loading: boolean;
  error: string;
  session: StaffSession;
  t: T;
  notify: (text: string, error?: boolean) => void;
  reload: () => void;
}) {
  const [changes, setChanges] = useState<Record<number, TeamMember["role"]>>(
    {}
  );
  const [busy, setBusy] = useState<number | null>(null);
  async function save(member: TeamMember) {
    const role = changes[member.id];
    if (!role || role === member.role) return;
    if (
      !window.confirm(
        t(
          `تغيير صلاحية ${member.name}؟ سيؤثر ذلك على وصوله إلى بيانات المنصة.`,
          `Change permissions for ${member.name}? This affects their access to platform data.`
        )
      )
    )
      return;
    setBusy(member.id);
    try {
      await api(`/team/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      notify(
        t("تم تحديث صلاحية عضو الفريق.", "Team member permissions updated.")
      );
      setChanges(current => {
        const next = { ...current };
        delete next[member.id];
        return next;
      });
      reload();
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <div className="dash-access-notice">
        <ShieldCheck size={21} />
        <div>
          <strong>
            {t("وصول مسؤول ومحدد", "Purposeful, controlled access")}
          </strong>
          <p>
            {t(
              "المسؤول يدير الفريق والإعدادات. الموظف يراجع البلاغات ويعالجها. المستخدم لا يملك وصولًا إلى لوحة الموظفين.",
              "Administrators manage the team and settings. Staff review and process reports. Users have no staff dashboard access."
            )}
          </p>
        </div>
      </div>
      <section className="dash-panel">
        <div className="dash-panel-heading">
          <div>
            <h2>
              {t("أعضاء الفريق", "Team members")}
              <span className="dash-heading-count">{data?.length ?? 0}</span>
            </h2>
            <p>
              {t(
                "الحسابات الفعلية المسجلة عبر المصادقة المعتمدة.",
                "Real accounts registered through the authorized authentication flow."
              )}
            </p>
          </div>
        </div>
        {error ? (
          <ErrorBox message={error} retry={reload} t={t} />
        ) : loading && !data ? (
          <Loading t={t} />
        ) : !data?.length ? (
          <Empty
            icon={Users}
            title={t("لا توجد حسابات متاحة", "No accounts available")}
            description={t(
              "تظهر الحسابات هنا بعد تسجيل الدخول الفعلي.",
              "Accounts appear here after real sign-in."
            )}
          />
        ) : (
          <div className="dash-table-wrap">
            <table className="dash-table dash-team-table">
              <thead>
                <tr>
                  <th>{t("عضو الفريق", "Team member")}</th>
                  <th>{t("البريد الإلكتروني", "Email")}</th>
                  <th>{t("الصلاحية", "Role")}</th>
                  <th>{t("الإجراء", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map(member => (
                  <tr key={member.id}>
                    <td>
                      <div className="dash-team-person">
                        <span className="dash-avatar">
                          {member.name?.charAt(0) || "A"}
                        </span>
                        <strong>
                          {member.name}
                          {member.id === session.id && (
                            <small>{t("أنت", "You")}</small>
                          )}
                        </strong>
                      </div>
                    </td>
                    <td dir="ltr">{member.email || "—"}</td>
                    <td>
                      <select
                        aria-label={t(
                          `صلاحية ${member.name}`,
                          `Role for ${member.name}`
                        )}
                        value={changes[member.id] || member.role}
                        disabled={busy !== null || member.id === session.id}
                        onChange={event =>
                          setChanges({
                            ...changes,
                            [member.id]: event.target
                              .value as TeamMember["role"],
                          })
                        }
                      >
                        <option value="admin">
                          {t("مسؤول", "Administrator")}
                        </option>
                        <option value="staff">{t("موظف", "Staff")}</option>
                        <option value="user">{t("مستخدم", "User")}</option>
                      </select>
                    </td>
                    <td>
                      <button
                        className="dash-button dash-button-small dash-button-outline"
                        disabled={
                          busy !== null ||
                          !changes[member.id] ||
                          changes[member.id] === member.role ||
                          member.id === session.id
                        }
                        onClick={() => save(member)}
                      >
                        {busy === member.id ? (
                          <Loader2 size={14} className="dash-spin" />
                        ) : (
                          <Check size={14} />
                        )}
                        {t("حفظ الصلاحية", "Save role")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="dash-panel-bottom-note">
          <LockKeyhole size={14} />
          {t(
            "لا يمكنك تعديل صلاحيتك من هذه الشاشة، حمايةً لوصول المسؤول.",
            "You cannot change your own role here, to protect administrator access."
          )}
        </div>
      </section>
    </>
  );
}
function SettingsPanel({
  data,
  t,
  notify,
  reload,
}: {
  data: Settings;
  t: T;
  notify: (text: string, error?: boolean) => void;
  reload: () => void;
}) {
  // The API stores normalized weights (0–1); staff edit understandable percentages.
  // Accept percentage-shaped responses too, so the UI follows the shared contract safely.
  const normalized =
    Object.values(data.weights).reduce((sum, value) => sum + value, 0) <=
    1.000001;
  const initial = useMemo<Settings>(
    () => ({
      ...data,
      weights: {
        severity: data.weights.severity * (normalized ? 100 : 1),
        duplicate: data.weights.duplicate * (normalized ? 100 : 1),
        waiting: data.weights.waiting * (normalized ? 100 : 1),
      },
    }),
    [data, normalized]
  );
  const [form, setForm] = useState<Settings>(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setForm(initial);
  }, [initial]);
  const total =
    form.weights.severity + form.weights.duplicate + form.weights.waiting;
  const validWeights = Object.values(form.weights).every(
    value =>
      Number.isFinite(value) &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 100
  );
  const valid =
    validWeights &&
    total === 100 &&
    Number.isFinite(form.degradationThreshold) &&
    form.degradationThreshold >= 0 &&
    form.degradationThreshold <= 100;
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      const payload: Settings = {
        ...form,
        weights: {
          severity: form.weights.severity / (normalized ? 100 : 1),
          duplicate: form.weights.duplicate / (normalized ? 100 : 1),
          waiting: form.weights.waiting / (normalized ? 100 : 1),
        },
      };
      await api("/settings", { method: "PUT", body: JSON.stringify(payload) });
      notify(
        t(
          "تم حفظ إعدادات الأولوية والمؤشر.",
          "Priority and indicator settings saved."
        )
      );
      reload();
    } catch (error) {
      notify(errorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }
  const weights: {
    key: keyof Settings["weights"];
    ar: string;
    en: string;
    icon: LucideIcon;
    detailAr: string;
    detailEn: string;
  }[] = [
    {
      key: "severity",
      ar: "درجة الخطورة",
      en: "Severity",
      icon: Flame,
      detailAr: "شدة المشكلة البيئية المرصودة",
      detailEn: "Severity of the observed environmental issue",
    },
    {
      key: "duplicate",
      ar: "تكرار البلاغات",
      en: "Repeat reports",
      icon: FileText,
      detailAr: "تكرار الرصد للمشكلة المرتبطة",
      detailEn: "Repeated observations of the linked issue",
    },
    {
      key: "waiting",
      ar: "مدة الانتظار",
      en: "Waiting time",
      icon: Clock3,
      detailAr: "المدة منذ استقبال البلاغ",
      detailEn: "Elapsed time since the report was received",
    },
  ];
  return (
    <form onSubmit={save}>
      <section className="dash-panel dash-settings-panel">
        <div className="dash-panel-heading">
          <div>
            <h2>{t("أوزان احتساب الأولوية", "Priority score weights")}</h2>
            <p>
              {t(
                "قيم من 0 إلى 100. يجب أن يكون مجموع الأوزان 100%.",
                "Values from 0 to 100. Weights must add up to 100%."
              )}
            </p>
          </div>
          <Settings2 size={21} />
        </div>
        <div className="dash-weight-fields">
          {weights.map(item => (
            <label className="dash-weight-field" key={item.key}>
              <span className="dash-weight-icon">
                <item.icon size={21} />
              </span>
              <span>
                <strong>{t(item.ar, item.en)}</strong>
                <small>{t(item.detailAr, item.detailEn)}</small>
              </span>
              <div>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  required
                  value={
                    Number.isNaN(form.weights[item.key])
                      ? ""
                      : form.weights[item.key]
                  }
                  onChange={event =>
                    setForm({
                      ...form,
                      weights: {
                        ...form.weights,
                        [item.key]:
                          event.target.value === ""
                            ? NaN
                            : Number(event.target.value),
                      },
                    })
                  }
                  disabled={busy}
                />
                <span>%</span>
              </div>
            </label>
          ))}
        </div>
        <div
          className={`dash-weight-total ${total !== 100 ? "dash-weight-invalid" : ""}`}
        >
          <span>{t("مجموع الأوزان", "Total weight")}</span>
          <strong dir="ltr">
            {Number.isNaN(total) ? "—" : total}%{" "}
            {total === 100 && <Check size={17} />}
          </strong>
        </div>
        {total !== 100 && (
          <p className="dash-validation" role="alert">
            {t(
              "عدّل الأوزان ليصبح المجموع 100% قبل الحفظ.",
              "Adjust weights to total 100% before saving."
            )}
          </p>
        )}
        <div className="dash-settings-rule">
          <ShieldCheck size={20} />
          <p>
            {t(
              "قاعدة ثابتة: تُفرز البلاغات حسب الخطورة أولًا، ثم الأولوية. لا تسمح زيادة وزن الانتظار بتجاوز بلاغ أعلى خطورة.",
              "Fixed rule: reports are sorted by severity first, then priority. Increasing waiting-time weight does not override a higher-severity report."
            )}
          </p>
        </div>
      </section>
      <section className="dash-panel dash-settings-panel">
        <div className="dash-panel-heading">
          <div>
            <h2>
              {t(
                "عتبة مؤشر التدهور الإرشادي",
                "Indicative degradation threshold"
              )}
            </h2>
            <p>
              {t(
                "عتبة إدارية من 0 إلى 100، وليست معيارًا علميًا لصحة البيئة.",
                "An administrative threshold from 0 to 100, not a scientific environmental health standard."
              )}
            </p>
          </div>
          <Trees size={21} />
        </div>
        <label className="dash-threshold-field">
          <span>{t("قيمة العتبة", "Threshold value")}</span>
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            required
            value={
              Number.isNaN(form.degradationThreshold)
                ? ""
                : form.degradationThreshold
            }
            onChange={event =>
              setForm({
                ...form,
                degradationThreshold:
                  event.target.value === "" ? NaN : Number(event.target.value),
              })
            }
            disabled={busy}
          />
          <span>/ 100</span>
        </label>
      </section>
      <div className="dash-settings-actions">
        <p>
          <LockKeyhole size={15} />
          {t(
            "تغييرات الإعدادات متاحة للمسؤول فقط وتُحفظ على الخادم.",
            "Settings changes are administrator-only and saved on the server."
          )}
        </p>
        <button
          type="button"
          className="dash-button dash-button-outline"
          disabled={busy || !dirty}
          onClick={() => setForm(initial)}
        >
          {t("إلغاء التغييرات", "Discard changes")}
        </button>
        <button
          type="submit"
          className="dash-button dash-button-primary"
          disabled={busy || !valid || !dirty}
        >
          {busy ? (
            <Loader2 className="dash-spin" size={17} />
          ) : (
            <CheckCheck size={17} />
          )}
          {t("حفظ الإعدادات", "Save settings")}
        </button>
      </div>
    </form>
  );
}
