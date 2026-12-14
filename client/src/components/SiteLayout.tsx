import { Link, useLocation } from "wouter";
import { useState, useEffect } from "react";
import {
  ArrowUpLeft,
  ArrowUpRight,
  Globe2,
  Menu,
  X,
  MapPin,
  Leaf,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand ${light ? "brand-light" : ""}`}
      aria-label="أثر — الصفحة الرئيسية"
    >
      <span className="brand-symbol">
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M25 42V23M25 32C10 33 7 22 8 11c12-1 22 6 17 21Z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M25 24C23 11 30 5 41 5c2 11-4 20-16 19Z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="m16 20 9 12M25 24 35 13"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="brand-name">
        أثر<span>ATHAR</span>
      </span>
      <span className="brand-divider" />
      <span className="brand-tagline">
        أثر اليوم
        <br />
        استدامة الغد
      </span>
    </Link>
  );
}
export function Header() {
  const { t, en, toggle } = useLanguage();
  const [open, setOpen] = useState(false);
  const [path] = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [path]);
  const links = [
    ["/", "الرئيسية", "Home"],
    ["/#how-it-works", "كيف يعمل أثر؟", "How it works"],
    ["/map", "الخريطة البيئية", "Environmental map"],
    ["/impact", "أثرنا البيئي", "Our impact"],
    ["/guidelines", "الوعي البيئي", "Eco guide"],
  ];
  return (
    <header className="site-header">
      <div className="header-inner">
        <Brand />
        <nav
          className={open ? "nav-links is-open" : "nav-links"}
          aria-label={t("التنقل الرئيسي", "Main navigation")}
        >
          {links.map(([href, ar, english]) =>
            href.includes("#") ? (
              <a key={href} href={href} onClick={() => setOpen(false)}>
                {t(ar, english)}
              </a>
            ) : (
              <Link
                key={href}
                href={href}
                className={path === href ? "nav-active" : ""}
              >
                {t(ar, english)}
              </Link>
            )
          )}
          <Link href="/dashboard" className="mobile-staff">
            {t("دخول الجهات المختصة", "Staff portal")}
          </Link>
        </nav>
        <div className="header-actions">
          <button
            className="language-btn"
            onClick={toggle}
            aria-label={t("التبديل إلى الإنجليزية", "Switch to Arabic")}
          >
            <Globe2 size={16} />
            {en ? "العربية" : "EN"}
          </button>
          <Link className="btn btn-primary header-report" href="/report">
            {t("قدّم بلاغًا", "Report an issue")}
            {en ? <ArrowUpRight size={17} /> : <ArrowUpLeft size={17} />}
          </Link>
          <button
            className="mobile-menu"
            onClick={() => setOpen(!open)}
            aria-label={t("فتح القائمة", "Toggle menu")}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="site-footer">
      <div className="container footer-main">
        <div>
          <Brand light />
          <p>
            {t(
              "معًا نحمي جمال الباحة، ونترك أثرًا يستحق أن يبقى.",
              "Together, we protect Al Baha and leave a lasting, positive impact."
            )}
          </p>
          <span className="footer-location">
            <MapPin size={14} />
            {t(
              "منطقة الباحة، المملكة العربية السعودية",
              "Al Baha, Saudi Arabia"
            )}
          </span>
        </div>
        <div>
          <h4>{t("اكتشف أثر", "Explore ATHAR")}</h4>
          <Link href="/report">{t("تقديم بلاغ بيئي", "Report an issue")}</Link>
          <Link href="/track">{t("متابعة البلاغ", "Track a report")}</Link>
          <Link href="/map">{t("الخريطة البيئية", "Environmental map")}</Link>
        </div>
        <div>
          <h4>{t("بيئة أفضل", "A better environment")}</h4>
          <Link href="/impact">{t("أثرنا البيئي", "Our impact")}</Link>
          <Link href="/guidelines">
            {t("إرشادات الزيارة", "Visitor guidelines")}
          </Link>
          <Link href="/sources">
            {t("مصادر البيانات والصور", "Data & image sources")}
          </Link>
        </div>
        <div className="footer-mission">
          <Leaf size={26} />
          <h4>{t("من أجل غدٍ أكثر اخضرارًا", "For a greener tomorrow")}</h4>
          <p>
            {t(
              "توجه يدعم السياحة المستدامة وحماية الغطاء النباتي. منصة مستقلة دون ادعاء شراكة رسمية.",
              "An independent platform supporting sustainable tourism and vegetation protection. No official affiliation is claimed."
            )}
          </p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()}{" "}
          {t(
            "أثر | الرصد البيئي الذكي",
            "ATHAR | Intelligent environmental monitoring"
          )}
        </span>
        <div>
          <Link href="/privacy">{t("الخصوصية", "Privacy")}</Link>
          <Link href="/dashboard">
            <ShieldCheck size={14} />
            {t("دخول الجهات المختصة", "Staff portal")}
          </Link>
        </div>
      </div>
    </footer>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="page-heading">
      <span className="eyebrow">
        <span />
        {eyebrow}
      </span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}
