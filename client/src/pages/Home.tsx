import { Link } from "wouter";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  MapPin,
  Camera,
  ScanLine,
  ListOrdered,
  Sprout,
  ShieldCheck,
  Clock3,
  CircleCheck,
  FileText,
  Leaf,
  TreePine,
  Flame,
  Trash2,
  Mountain,
  ChevronLeft,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { api } from "@/lib/api";
import type { Stats, Park } from "@shared/athar";
export default function Home() {
  const { t, en } = useLanguage();
  const [stats, setStats] = useState<Stats | null>(null);
  const [parks, setParks] = useState<Park[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api<Stats>("/stats")
      .then(setStats)
      .catch(() => setFailed(true));
    api<Park[]>("/parks")
      .then(setParks)
      .catch(() => {});
  }, []);
  const Arrow = en ? ArrowRight : ArrowLeft;
  const steps = [
    {
      icon: Camera,
      title: t("صوّر وبلّغ", "Capture & report"),
      text: t(
        "التقط صورة للمشكلة وحدد موقعها. بلاغك لا يحتاج إلى حساب.",
        "Take a photo and select a location. No account is needed."
      ),
    },
    {
      icon: ScanLine,
      title: t("تحليل ذكي للصورة", "AI image analysis"),
      text: t(
        "يحلل الذكاء الاصطناعي الصورة ويحدد نوع المشكلة وخطورتها.",
        "AI examines your photo and identifies the issue and its severity."
      ),
    },
    {
      icon: ListOrdered,
      title: t("الأولوية للأهم", "Prioritize what matters"),
      text: t(
        "تُرتّب البلاغات لتصل الحالات الأكثر إلحاحًا إلى الفرق أولًا.",
        "Reports are prioritized so the most urgent issues reach teams first."
      ),
    },
    {
      icon: Sprout,
      title: t("معالجة تصنع الفرق", "Action that makes a difference"),
      text: t(
        "تتابع الفرق المختصة الحالة، ويمكنك متابعة أثر مساهمتك.",
        "Authorized teams handle the issue, and you can track your contribution."
      ),
    },
  ];
  const problems = [
    {
      image: "waste",
      icon: Trash2,
      title: t("تراكم المخلفات", "Waste accumulation"),
      text: t(
        "لأن جمال المكان يبدأ بنظافته.",
        "A beautiful place starts with a clean environment."
      ),
    },
    {
      image: "vegetation",
      icon: TreePine,
      title: t("تلف الغطاء النباتي", "Vegetation damage"),
      text: t(
        "نحمي الأشجار لتبقى الحياة خضراء.",
        "Protecting the green life that protects us."
      ),
    },
    {
      image: "erosion",
      icon: Mountain,
      title: t("تعرية التربة", "Soil erosion"),
      text: t(
        "نرصد التدهور، ونحافظ على المسارات.",
        "Monitoring erosion and protecting our trails."
      ),
    },
    {
      image: "fire",
      icon: Flame,
      title: t("آثار الحريق والشواء", "Fire & BBQ damage"),
      text: t(
        "وعيٌ أكبر، وطبيعة أكثر أمانًا.",
        "Greater awareness for a safer natural environment."
      ),
    },
  ];
  return (
    <main>
      <section className="hero-wrap">
        <div className="hero">
          <img
            className="hero-image"
            src="/images/raghadan-aerial.jpg"
            alt={t(
              "منظر جوي لغابة رغدان الخضراء في منطقة الباحة",
              "Aerial view of Raghadan Forest Park in Al Baha"
            )}
            fetchPriority="high"
          />
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="hero-eyebrow">
              <span className="live-dot" />
              {t(
                "تقنية أذكى.. لطبيعة تستحق",
                "Smarter technology. Nature worth protecting."
              )}
            </span>
            <h1>
              {t("صورة منك،", "One photo from you,")}
              <br />
              <span>
                {t("أثر لمستقبل بيئتنا", "a lasting impact for nature.")}
              </span>
            </h1>
            <p>
              {t(
                "ساهم في حماية متنزهات وغابات الباحة. صورة واحدة منك تساعدنا على رصد المشكلات البيئية، وتسريع معالجتها بالذكاء الاصطناعي.",
                "Help protect Al Baha’s parks and forests. Your photo helps us detect environmental issues and turn insight into action with AI."
              )}
            </p>
            <div className="hero-actions">
              <Link href="/report" className="btn btn-cream">
                <Camera size={19} />
                {t("أبلغ عن مشكلة بيئية", "Report an environmental issue")}
                <Arrow size={18} />
              </Link>
              <Link href="/track" className="btn btn-glass">
                {t("تابع بلاغك", "Track your report")}
                <Arrow size={17} />
              </Link>
            </div>
            <div className="hero-assurances">
              <span>
                <ShieldCheck size={15} />
                {t("لا يتطلب إنشاء حساب", "No account required")}
              </span>
              <span>
                <ScanLine size={15} />
                {t(
                  "تحليل مدعوم بالذكاء الاصطناعي",
                  "AI-powered image analysis"
                )}
              </span>
            </div>
          </div>
          <div className="hero-place">
            <div className="location-pin">
              <MapPin size={20} />
            </div>
            <div>
              <strong>{t("غابة رغدان", "Raghadan Forest")}</strong>
              <span>
                {t("حيث يبدأ الأثر.. الباحة", "Where impact begins · Al Baha")}
              </span>
            </div>
            <Link
              href="/map"
              aria-label={t(
                "اكتشف الخريطة البيئية",
                "Explore environmental map"
              )}
            >
              <ArrowUpLeft size={21} />
            </Link>
          </div>
          <div className="hero-caption">
            {t("جمال يستحق أن نحافظ عليه", "A beauty worth preserving")}
            <span>AL BAHA, SAUDI ARABIA</span>
          </div>
        </div>
      </section>
      <section
        className="stats-section container"
        aria-label={t("مؤشرات المنصة", "Platform statistics")}
      >
        <div className="stats-heading">
          <span className="eyebrow">
            {t("كل مساهمة، تصنع أثرًا", "EVERY CONTRIBUTION COUNTS")}
          </span>
          <strong>{t("أثرنا.. بالأرقام", "Our impact in numbers")}</strong>
          <span className="data-label">
            <span />
            {t("من بيانات البلاغات الفعلية", "From actual report data")}
          </span>
        </div>
        <div className="home-stat">
          <span className="stat-icon">
            <FileText size={21} />
          </span>
          <strong>
            {stats ? stats.total.toLocaleString(en ? "en" : "ar-SA") : "—"}
          </strong>
          <span>{t("بلاغات مجتمعية", "Community reports")}</span>
        </div>
        <div className="home-stat">
          <span className="stat-icon">
            <CircleCheck size={22} />
          </span>
          <strong>
            {stats ? stats.resolved.toLocaleString(en ? "en" : "ar-SA") : "—"}
          </strong>
          <span>{t("مشكلة تمت معالجتها", "Issues resolved")}</span>
        </div>
        <div className="home-stat">
          <span className="stat-icon">
            <TreePine size={23} />
          </span>
          <strong>
            {stats
              ? stats.parksMonitored.toLocaleString(en ? "en" : "ar-SA")
              : "—"}
          </strong>
          <span>
            {t("متنزهات وردت عنها بلاغات", "Parks with submitted reports")}
          </span>
        </div>
        <div className="home-stat">
          <span className="stat-icon">
            <Clock3 size={22} />
          </span>
          <strong>
            {stats?.averageResponseHours != null
              ? `${Math.round(stats.averageResponseHours)} ${t("س", "h")}`
              : "—"}
          </strong>
          <span>{t("متوسط زمن الاستجابة", "Average response time")}</span>
        </div>
      </section>
      {failed && (
        <p className="data-note">
          {t(
            "تعذر تحميل المؤشرات الآن. لن نعرض أرقامًا تقديرية.",
            "Statistics are unavailable. We will not display estimated numbers."
          )}
        </p>
      )}
      <section
        id="how-it-works"
        className="container how-section section-space"
      >
        <div className="section-head">
          <div>
            <span className="eyebrow">
              <span />
              {t("من صورتك.. إلى أثر ملموس", "FROM A PHOTO TO REAL IMPACT")}
            </span>
            <h2>
              {t("خطوات بسيطة، فرق كبير", "Simple steps. Meaningful change.")}
            </h2>
          </div>
          <p>
            {t(
              "تقنية تجمع وعي المجتمع واستجابة الجهات المختصة، لحماية طبيعتنا خطوة بخطوة.",
              "Connecting community awareness with environmental action, one step at a time."
            )}
          </p>
        </div>
        <div className="steps-list">
          {steps.map((s, i) => (
            <div className="step" key={s.title}>
              <div className="step-top">
                <span className="step-icon">
                  <s.icon size={27} strokeWidth={1.5} />
                </span>
                <span className="step-number">0{i + 1}</span>
              </div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              {i < 3 && <Arrow className="step-arrow" size={21} />}
            </div>
          ))}
        </div>
      </section>
      <section className="problems-section">
        <div className="container section-space">
          <div className="section-head">
            <div>
              <span className="eyebrow">
                <span />
                {t("نرصد اليوم، لنحمي الغد", "DETECT TODAY. PROTECT TOMORROW.")}
              </span>
              <h2>
                {t(
                  "تفاصيل صغيرة، تستحق الانتباه",
                  "Small details worth noticing"
                )}
              </h2>
            </div>
            <Link href="/report" className="text-link">
              {t("كن جزءًا من الحل", "Be part of the solution")}
              <Arrow size={19} />
            </Link>
          </div>
          <div className="problem-grid">
            {problems.map(p => (
              <Link href="/report" className="problem-card" key={p.image}>
                <div className="problem-image">
                  <img
                    src={`/images/${p.image}.jpg`}
                    alt={p.title}
                    loading="lazy"
                  />
                  <span>
                    <p.icon size={20} />
                  </span>
                </div>
                <div className="problem-text">
                  <h3>
                    {p.title}
                    <Arrow size={18} />
                  </h3>
                  <p>{p.text}</p>
                </div>
              </Link>
            ))}
          </div>
          <p className="photo-note">
            {t(
              "صور توضيحية للمشكلات البيئية، لا تمثل بلاغات فعلية أو مواقع في الباحة.",
              "Illustrative environmental images, not actual reports or locations in Al Baha."
            )}{" "}
            <Link href="/sources">{t("المصادر", "Sources")}</Link>
          </p>
        </div>
      </section>
      <section className="container nature-section section-space">
        <div className="nature-photo">
          <img
            src="/images/raghadan-trail.jpg"
            alt={t(
              "ممر أخضر بين أشجار غابة رغدان",
              "A green trail through Raghadan Forest"
            )}
            loading="lazy"
          />
          <span className="photo-tag">
            <MapPin size={15} />
            {t("غابة رغدان، الباحة", "Raghadan Forest, Al Baha")}
          </span>
          <div className="nature-photo-label">
            <Leaf size={25} />
            <span>{t("طبيعتنا أمانة", "Our nature, our responsibility")}</span>
          </div>
        </div>
        <div className="nature-copy">
          <span className="eyebrow">
            <span />
            {t("مسؤولية نشاركها جميعًا", "A SHARED RESPONSIBILITY")}
          </span>
          <h2>
            {t("نزورها اليوم،", "We explore today,")}
            <br />
            {t("ونحفظها لمن بعدنا.", "and preserve for tomorrow.")}
          </h2>
          <p>
            {t(
              "بين غابات العرعر وممرات الجبال، تحمل الباحة طبيعة استثنائية. أثر يربط مساهمتك المجتمعية بالتقنية، لتبقى هذه الوجهات جميلة وآمنة للأجيال القادمة.",
              "From juniper forests to mountain trails, Al Baha is home to extraordinary nature. ATHAR connects your contribution with technology to preserve these places for future generations."
            )}
          </p>
          <ul className="nature-points">
            <li>
              <CircleCheck size={18} />
              {t(
                "رصد بيئي يشارك فيه الجميع",
                "Environmental monitoring that includes everyone"
              )}
            </li>
            <li>
              <CircleCheck size={18} />
              {t(
                "قرارات أفضل، تستند إلى بلاغات فعلية",
                "Better decisions based on actual community reports"
              )}
            </li>
            <li>
              <CircleCheck size={18} />
              {t(
                "سياحة مسؤولة تحمي الغطاء النباتي",
                "Responsible tourism that protects vegetation"
              )}
            </li>
          </ul>
          <Link href="/impact" className="btn btn-primary">
            {t("تعرّف على أثرنا البيئي", "Explore our environmental impact")}
            <Arrow size={17} />
          </Link>
        </div>
      </section>
      <section className="parks-strip container">
        <div>
          <span className="eyebrow">
            {t("جمال الباحة.. مسؤوليتنا", "AL BAHA, OUR SHARED RESPONSIBILITY")}
          </span>
          <h3>
            {t(
              "وجهات نعتز بها ونحميها معًا",
              "Places we cherish and protect together"
            )}
          </h3>
        </div>
        <div className="park-chips">
          {parks.map(p => (
            <Link key={p.id} href={`/map?park=${p.id}`}>
              <TreePine size={16} />
              {en ? p.nameEn : p.nameAr}
            </Link>
          ))}
        </div>
        <Link href="/map" className="text-link">
          {t("استكشف الخريطة", "Explore map")}
          <Arrow size={17} />
        </Link>
      </section>
      <section className="container community-cta">
        <div className="cta-leaf">
          <Leaf size={50} strokeWidth={1} />
        </div>
        <div>
          <span className="eyebrow">
            {t("اترك أثرًا أخضر", "LEAVE A GREENER FOOTPRINT")}
          </span>
          <h2>
            {t(
              "أثر اليوم، استدامة الغد.",
              "Today’s impact. Tomorrow’s sustainability."
            )}
          </h2>
          <p>
            {t(
              "المكان الأجمل هو الذي نتركه أفضل مما وجدناه. ابدأ بصورة.",
              "The best places are those we leave better than we found them. Start with a photo."
            )}
          </p>
        </div>
        <Link href="/report" className="btn btn-cream">
          {t("ساهم ببلاغك الآن", "Make your contribution")}
          <Arrow size={18} />
        </Link>
      </section>
    </main>
  );
}
