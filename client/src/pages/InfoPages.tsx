import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  TreePine,
  CheckCircle2,
  FileText,
  Clock3,
  Trash2,
  Flame,
  Footprints,
  Droplets,
  Camera,
  ShieldCheck,
  Leaf,
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  Info,
  AlertTriangle,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { PageHeading } from "@/components/SiteLayout";
import { api } from "@/lib/api";
import type { Stats } from "@shared/athar";
export function Impact() {
  const { t, en } = useLanguage();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Stats>("/stats")
      .then(setStats)
      .catch(e => setError(e.message));
  }, []);
  const metrics = [
    {
      icon: CheckCircle2,
      value: stats?.resolved,
      label: t("مشكلة تمت معالجتها", "Issues resolved"),
    },
    {
      icon: TreePine,
      value: stats?.parksMonitored,
      label: t("متنزهات وردت عنها بلاغات", "Parks with reports"),
    },
    {
      icon: FileText,
      value: stats?.total,
      label: t("بلاغات من المجتمع", "Community reports"),
    },
    {
      icon: Clock3,
      value:
        stats?.averageResponseHours == null
          ? "—"
          : `${Math.round(stats.averageResponseHours)} ${t("ساعة", "hours")}`,
      label: t("متوسط زمن الاستجابة", "Average response time"),
    },
  ];
  return (
    <main className="page-shell">
      <div className="container">
        <PageHeading
          eyebrow={t(
            "ما نفعله اليوم، يبقى للغد",
            "WHAT WE DO TODAY LASTS FOR TOMORROW"
          )}
          title={t("أثر يمكننا أن نراه", "An impact we can see")}
          description={t(
            "كل صورة وملاحظة تساهم في فهم التحديات البيئية. هنا نعرض ما تحقق من البلاغات الفعلية، بشفافية ودون أرقام تقديرية.",
            "Every photo and observation helps us understand environmental challenges. Here we share actual report outcomes, transparently and without invented statistics."
          )}
        />
        <div className="impact-stats">
          {metrics.map(m => (
            <div className="impact-stat" key={m.label}>
              <m.icon size={25} strokeWidth={1.4} />
              <strong>{m.value ?? "—"}</strong>
              <p>{m.label}</p>
            </div>
          ))}
        </div>
        {error && (
          <div className="error-box">
            <AlertTriangle size={17} />
            {error}
          </div>
        )}
        {stats?.total === 0 && (
          <div className="notice" style={{ marginBottom: 28 }}>
            <Info size={18} />
            {t(
              "لم تُسجل بلاغات بعد. تبدأ المؤشرات من الصفر وتتحدث مع كل مساهمة فعلية. لا تعني هذه القيم عدم وجود مشكلات في المتنزهات.",
              "No reports have been submitted yet. Indicators start at zero and update with real contributions. This does not mean parks have no environmental issues."
            )}
          </div>
        )}
        <div className="impact-panel">
          <img
            src="/images/raghadan-trail.jpg"
            alt={t("غابة رغدان في الباحة", "Raghadan Forest in Al Baha")}
            loading="lazy"
          />
          <div>
            <span className="eyebrow">
              {t("لأن الطبيعة تستحق", "BECAUSE NATURE MATTERS")}
            </span>
            <h2>
              {t(
                "سياحة مستدامة، وطبيعة أكثر حياة",
                "Sustainable tourism. Thriving nature."
              )}
            </h2>
            <p>
              {t(
                "يساهم الرصد المجتمعي في حماية الغطاء النباتي وتحسين تجربة الزوار. يتقاطع هذا التوجه مع طموحات رؤية السعودية 2030 ومبادرة السعودية الخضراء، دون أن تدّعي منصة أثر أي اعتماد أو شراكة رسمية.",
                "Community monitoring supports vegetation protection and a better visitor experience. This direction aligns with the ambitions of Saudi Vision 2030 and the Saudi Green Initiative. ATHAR does not claim official endorsement or partnership."
              )}
            </p>
            <Link
              href="/report"
              className="btn btn-primary btn-sm"
              style={{ marginTop: 23 }}
            >
              {t("ساهم في هذا الأثر", "Contribute to this impact")}
              {en ? <ArrowRight size={15} /> : <ArrowLeft size={15} />}
            </Link>
          </div>
        </div>
        <div className="panel" style={{ marginTop: 28 }}>
          <h2>{t("ما الذي تقيسه المنصة؟", "What does ATHAR measure?")}</h2>
          <div className="info-grid" style={{ marginTop: 22 }}>
            <div>
              <h3 style={{ fontSize: 15 }}>
                {t("نسبة الإنجاز", "Completion rate")}
              </h3>
              <strong style={{ fontSize: 30 }}>
                {stats ? `${stats.completionRate}%` : "—"}
              </strong>
              <p className="panel-subtitle">
                {t(
                  "المهام المستقلة المنجزة مقارنة بجميع المهام غير المرفوضة، دون احتساب البلاغات المدمجة مرتين.",
                  "Resolved root tasks as a share of non-rejected root tasks, without double-counting merged reports."
                )}
              </p>
            </div>
            <div>
              <h3 style={{ fontSize: 15 }}>
                {t("المتابعة والاستجابة", "Monitoring & response")}
              </h3>
              <p className="panel-subtitle">
                {t(
                  "يُقاس متوسط زمن الاستجابة من وقت البلاغ إلى أول إجراء موثق، وليس إلى وقت الإغلاق.",
                  "Response time is measured from submission to the first documented action, not closure."
                )}
              </p>
            </div>
            <div>
              <h3 style={{ fontSize: 15 }}>
                {t("التحسن البيئي", "Environmental improvement")}
              </h3>
              <p className="panel-subtitle">
                {t(
                  "لا نعلن انخفاض التدهور أو التكرار قبل توفر بيانات كافية للمقارنة بين فترات متكافئة.",
                  "We do not claim reduced degradation or recurrence without sufficient data across comparable periods."
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
export function Guidelines() {
  const { t, en } = useLanguage();
  const cards = [
    {
      icon: Trash2,
      title: t("اترك المكان أنظف", "Leave it cleaner"),
      text: t(
        "اجمع مخلفاتك وضعها في الحاويات المخصصة. لا تترك البلاستيك أو بقايا الطعام بين الأشجار.",
        "Collect your litter and use designated bins. Keep plastic and leftover food away from trees."
      ),
    },
    {
      icon: Flame,
      title: t("لا تشعل النار قرب الأشجار", "Keep fire away from trees"),
      text: t(
        "التزم بالمواقع والتعليمات المخصصة للشواء. تأكد من إطفاء الجمر كليًا، ولا تترك النار دون مراقبة.",
        "Follow local BBQ rules and use designated areas. Fully extinguish embers and never leave fire unattended."
      ),
    },
    {
      icon: TreePine,
      title: t("احمِ الغطاء النباتي", "Protect vegetation"),
      text: t(
        "لا تقطع الأغصان أو تجمع الحطب أو تكتب على الأشجار. ازدهار الطبيعة يحتاج إلى وقت، وحمايتها تبدأ منك.",
        "Do not cut branches, collect firewood, or mark trees. Nature takes time to grow; its protection starts with you."
      ),
    },
    {
      icon: Footprints,
      title: t("سر على المسار", "Stay on the trail"),
      text: t(
        "استخدم ممرات المشاة ولا تقد مركبتك فوق المسطحات النباتية. التزم بالحواجز بعيدًا عن الحواف والمنحدرات.",
        "Use designated trails and keep vehicles off vegetation. Respect barriers around cliffs and steep slopes."
      ),
    },
    {
      icon: Droplets,
      title: t("حافظ على الموارد", "Conserve resources"),
      text: t(
        "استخدم الماء باعتدال، ولا تلوث مجاري المياه أو الينابيع. حافظ على هدوء المكان وحياة الكائنات فيه.",
        "Use water responsibly and do not pollute streams or springs. Respect the quiet and the wildlife around you."
      ),
    },
    {
      icon: Camera,
      title: t("لاحظ، صوّر، وساهم", "Notice, photograph, contribute"),
      text: t(
        "إذا لاحظت مشكلة بيئية، صوّرها من مكان آمن وقدّم بلاغًا. لا تقترب من المخلفات الخطرة أو الحريق.",
        "Photograph environmental issues from a safe distance and submit a report. Never approach hazardous waste or fire."
      ),
    },
  ];
  return (
    <main className="page-shell">
      <div className="container">
        <PageHeading
          eyebrow={t(
            "زائر واعٍ، أثر أجمل",
            "A MINDFUL VISITOR. A BETTER IMPACT."
          )}
          title={t(
            "استمتع بالطبيعة، واترك أثرًا طيبًا",
            "Enjoy nature. Leave a positive trace."
          )}
          description={t(
            "ممارسات بسيطة تجعل زيارتك لمتنزهات الباحة تجربة أجمل لك ولمن يأتي بعدك.",
            "Small, thoughtful actions make your visit to Al Baha better for you and for everyone who follows."
          )}
        />
        <div className="info-grid">
          {cards.map(c => (
            <article className="guide-card" key={c.title}>
              <span className="side-icon">
                <c.icon size={25} strokeWidth={1.5} />
              </span>
              <h2>{c.title}</h2>
              <p>{c.text}</p>
            </article>
          ))}
        </div>
        <div className="notice notice-warning" style={{ marginTop: 27 }}>
          <AlertTriangle size={21} />
          {t(
            "عند مشاهدة حريق نشط أو خطر مباشر، ابتعد وتواصل مع الجهات المختصة بالطوارئ فورًا. إرسال بلاغ عبر المنصة ليس بديلًا عن طلب النجدة.",
            "For an active fire or immediate danger, move to safety and contact emergency services immediately. This platform is not an emergency service."
          )}
        </div>
        <div
          className="community-cta"
          style={{ width: "100%", marginBottom: 0 }}
        >
          <Leaf className="cta-leaf" size={35} />
          <div>
            <h2>
              {t("الطبيعة لا تطلب الكثير.", "Nature asks for so little.")}
            </h2>
            <p>
              {t(
                "وعي منك، وبلاغ عند الحاجة، ومكان أجمل للجميع.",
                "A little awareness, a report when needed, and a better place for everyone."
              )}
            </p>
          </div>
          <Link className="btn btn-cream" href="/report">
            {t("قدّم بلاغًا بيئيًا", "Report an issue")}
            {en ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
          </Link>
        </div>
      </div>
    </main>
  );
}
export function Sources() {
  const { t } = useLanguage();
  const sources = [
    {
      name: t(
        "أمانة منطقة الباحة — غابة رغدان",
        "Al Baha Municipality — Raghadan"
      ),
      url: "https://baha.gov.sa/en/Albums/ImageDetails/raghadan-forest-park",
      type: t(
        "اسم المتنزه، صور رغدان، رابط إحداثيات رسمي",
        "Park name, Raghadan photographs, official map link"
      ),
      rights: t(
        "صور منشورة من الأمانة؛ الحقوق للمصدر. لا ندعي رخصة مفتوحة أو شراكة. يلزم التحقق من إذن إعادة النشر قبل الإطلاق العام.",
        "Municipality photographs; rights belong to the source. No open license or partnership is claimed. Confirm reuse permission before public launch."
      ),
    },
    {
      name: t(
        "أمانة منطقة الباحة — دليل المتنزهات",
        "Al Baha Municipality — Park directory"
      ),
      url: "https://baha.gov.sa/en/Albums/Sites?type=6&category=Entertainment",
      type: t(
        "الأمير حسام والسكران: أسماء وروابط مواقع رسمية",
        "Hussam and Al Sakran names and official location links"
      ),
      rights: t(
        "إحداثيات مركز المتنزه من رابط خرائط الأمانة، وليست مواقع بلاغات.",
        "Park-center coordinates from municipal map links, not report locations."
      ),
    },
    {
      name: t(
        "وكالة الأنباء السعودية — غابة خيرة",
        "Saudi Press Agency — Khairah Forest"
      ),
      url: "https://www.spa.gov.sa/N2080956",
      type: t(
        "توثيق غابة خيرة ومتنزه الأمير مشاري",
        "Verification of Khairah Forest and Prince Mishari Park"
      ),
      rights: t(
        "معلومات تعريفية فقط، دون استخدام صور الوكالة. لم نعتمد إحداثيات غير موثقة.",
        "Reference information only; no SPA photographs used. Unverified coordinates are not displayed."
      ),
    },
    {
      name: "OpenStreetMap",
      url: "https://www.openstreetmap.org/copyright",
      type: t(
        "خريطة الباحة وطبقة الشوارع والتضاريس",
        "Al Baha base map and roads"
      ),
      rights:
        "© OpenStreetMap contributors · ODbL. " +
        t(
          "بيانات مجتمعية؛ دقة المواقع تخضع للمراجعة.",
          "Community map data; locations remain subject to review."
        ),
    },
    {
      name: "Pexels — Marco",
      url: "https://www.pexels.com/photo/garbage-in-the-forest-13145927/",
      type: t(
        "صورة توضيحية لتراكم المخلفات",
        "Illustrative waste accumulation photograph"
      ),
      rights: t(
        "رخصة Pexels. ليست صورة من الباحة، ولا تمثل بلاغًا.",
        "Pexels license. Not an Al Baha photograph or actual report."
      ),
    },
    {
      name: "Pexels — K / Kelly",
      url: "https://www.pexels.com/photo/flaming-campfire-on-ground-in-woods-5523753/",
      type: t(
        "صورة توضيحية للنار في الغابة",
        "Illustrative campfire photograph"
      ),
      rights: t(
        "رخصة Pexels. صورة توعوية، ليست حريقًا مرصودًا في الباحة.",
        "Pexels license. Educational imagery, not a detected Al Baha fire."
      ),
    },
    {
      name: "Pexels — Serhii Barkanov",
      url: "https://www.pexels.com/photo/dramatic-forest-erosion-with-exposed-tree-roots-39432299/",
      type: t(
        "صورة توضيحية لتعرية التربة وانكشاف الجذور",
        "Illustrative soil erosion and exposed-root photograph"
      ),
      rights: t(
        "رخصة Pexels؛ لا تنسب للباحة. تُستخدم للتوعية لا لقياس تدهور محلي.",
        "Pexels license. Not attributed to Al Baha; used for awareness, not local measurement."
      ),
    },
    {
      name: "Pexels — TIORHISTA R",
      url: "https://www.pexels.com/photo/barren-landscape-with-dead-trees-and-hills-28871402/",
      type: t(
        "صورة توضيحية للأشجار المتضررة",
        "Illustrative damaged-tree photograph"
      ),
      rights: t(
        "رخصة Pexels. ليست من الباحة ولا تمثل بلاغًا فعليًا.",
        "Pexels license. Not an Al Baha location or actual report."
      ),
    },
    {
      name: t("بلاغات مجتمع أثر", "ATHAR community reports"),
      url: "/report",
      type: t(
        "الصور والتصنيفات والحالات والسجل الزمني والمؤشرات",
        "Submitted images, classifications, status, timeline, statistics"
      ),
      rights: t(
        "بيانات تُنشأ عند إرسال البلاغات الفعلية. الصور خاصة، والمؤشرات العامة مجمعة دون هوية المبلّغ.",
        "Created only from actual submissions. Images are private; public indicators are aggregated without reporter identity."
      ),
    },
  ];
  return (
    <main className="page-shell">
      <div className="container">
        <PageHeading
          eyebrow={t(
            "الشفافية جزء من الأثر",
            "TRANSPARENCY IS PART OF OUR IMPACT"
          )}
          title={t("مصادر البيانات والصور", "Data & image sources")}
          description={t(
            "نعرض ما نعرفه، ونوضح ما لا تتوفر عنه بيانات. هنا مصادر الأسماء والمواقع والصور المستخدمة في المنصة.",
            "We share what we know and explain where data is missing. These are the sources behind our place names, map locations, and photographs."
          )}
        />
        <div className="source-table-wrap">
          <table className="source-table">
            <thead>
              <tr>
                <th>{t("المصدر والرابط", "Source & link")}</th>
                <th>{t("نوع البيانات", "Data type")}</th>
                <th>{t("الحقوق وحدود الاستخدام", "Rights & limitations")}</th>
                <th>{t("تاريخ التحقق", "Verified")}</th>
              </tr>
            </thead>
            <tbody>
              {sources.map(s => (
                <tr key={s.name}>
                  <td>
                    <a
                      href={s.url}
                      target={s.url.startsWith("http") ? "_blank" : undefined}
                      rel="noopener noreferrer"
                    >
                      <strong>{s.name}</strong>
                      <ExternalLink size={12} />
                    </a>
                  </td>
                  <td>{s.type}</td>
                  <td>{s.rights}</td>
                  <td style={{ whiteSpace: "nowrap", direction: "ltr" }}>
                    14 Dec 2026
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="notice" style={{ marginTop: 25 }}>
          <ShieldCheck size={19} />
          <div>
            <strong>
              {t("التزامنا بنزاهة البيانات", "Our data integrity commitment")}
            </strong>
            <p>
              {t(
                "لا توجد إحصاءات زوار مختلقة، أو نسب تدهور معروضة كقياسات علمية. مؤشر التدهور تجريبي، ونتائج الذكاء الاصطناعي قابلة للخطأ وتتطلب مراجعة بشرية. لا نستخدم صورًا مولدة في عرض طبيعة الباحة.",
                "We do not invent visitor statistics or present degradation scores as scientific measurements. The degradation index is experimental, and AI results can be wrong and require human review. Our Al Baha nature photographs are not AI-generated."
              )}
            </p>
          </div>
        </div>
        <p className="photo-note" style={{ marginTop: 20 }}>
          <a
            href="https://www.pexels.com/license/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Pexels License
          </a>{" "}
          · <Link href="/privacy">{t("سياسة الخصوصية", "Privacy policy")}</Link>
        </p>
      </div>
    </main>
  );
}
export function Privacy() {
  const { t } = useLanguage();
  return (
    <main className="page-shell">
      <div className="container">
        <PageHeading
          eyebrow={t("ثقتك مسؤوليتنا", "YOUR TRUST IS OUR RESPONSIBILITY")}
          title={t("الخصوصية وحماية البيانات", "Privacy & data protection")}
          description={t(
            "شرح مبسط لما تحفظه المنصة وكيف تستخدم صور البلاغات. آخر تحديث: 14 ديسمبر 2026.",
            "A clear explanation of the data we store and how report images are used. Updated 14 December 2026."
          )}
        />
        <article className="info-content">
          <h2>{t("ما البيانات التي نجمعها؟", "What do we collect?")}</h2>
          <p>
            {t(
              "عند تقديم بلاغ، نحفظ الصورة، واسم المتنزه والمنطقة المختارة، والملاحظة الاختيارية، ووقت الإرسال، ونتيجة التحليل، وسجل معالجة البلاغ. لا يُشترط اسم أو رقم هاتف أو حساب للزائر.",
              "A report stores the photo, selected park and area, optional note, submission time, analysis result, and treatment history. Visitors are not required to provide a name, phone number, or account."
            )}
          </p>
          <h2>{t("كيف تستخدم الصور؟", "How are photos used?")}</h2>
          <p>
            {t(
              "لا يبدأ التحليل إلا بعد موافقتك. تُحفظ الصورة في تخزين خاص وتُرسل إلى خدمة ذكاء اصطناعي لتحليل المؤشرات البيئية الظاهرة. تُحفظ مسودة التحليل حتى إن لم تكمل إرسال البلاغ؛ انتهاء صلاحية المسودة لا يحذف ملف الصورة تلقائيًا. لا تُنشر صور البلاغات في الصفحات العامة. يُسمح للفريق المصرح له وحامل رقم المتابعة بالاطلاع عليها عبر رابط قصير الصلاحية.",
              "Analysis starts only after your consent. Your photo is saved in private storage and sent to an AI service to assess visible environmental indicators. An analysis draft is retained even if you do not submit the report; draft expiry does not automatically delete the image file. Report photos are not published on public pages. Authorized staff and holders of a tracking reference can access them through short-lived links."
            )}
          </p>
          <h2>{t("البيانات الوصفية والموقع", "Metadata & location")}</h2>
          <p>
            {t(
              "تعيد المنصة تجهيز الصورة لإزالة بياناتها الوصفية الحساسة، ويتحقق الخادم من نوعها وحجمها. لا نطلب إذن GPS، ولا نستخرج الموقع الجغرافي من الصورة. الموقع المعروض هو المتنزه الذي تختاره. تجنب تصوير الوجوه واللوحات أو رفع مستندات شخصية.",
              "Images are reprocessed to remove sensitive metadata, and the server validates type and size. We do not request GPS access or extract geolocation from your image. The selected park is the reported location. Avoid identifiable faces, license plates, and personal documents."
            )}
          </p>
          <h2>{t("رقم المتابعة", "Tracking reference")}</h2>
          <p>
            {t(
              "رقم المتابعة مفتاح للوصول إلى بلاغك، وليس رقمًا عامًا للنشر. احتفظ به بأمان. قد يحفظ المتصفح آخر رقم متابعة على جهازك لتسهيل الرجوع إليه.",
              "Your tracking reference grants access to the report. It is not intended for public sharing. Keep it safe. Your browser may store your latest reference on this device for convenience."
            )}
          </p>
          <h2>{t("الصلاحيات والحماية", "Access & security")}</h2>
          <p>
            {t(
              "تقتصر إدارة الحالات والصور والفريق على أصحاب الصلاحيات. تُحفظ مفاتيح الخدمات في الخادم ولا تظهر للزوار. تُقيّد طلبات التحليل والإرسال للحد من إساءة الاستخدام. لا يكشف العرض العام بيانات أصحاب البلاغات.",
              "Case, image, and team management is restricted to authorized users. Service credentials remain on the server. Analysis and submission requests are rate-limited to reduce abuse. Public views do not expose reporter details."
            )}
          </p>
          <h2>{t("الاحتفاظ والمسؤولية", "Retention & responsibility")}</h2>
          <p>
            {t(
              "تُحفظ البلاغات لأغراض الرصد والمتابعة. لا تعرض هذه النسخة وعدًا بحذف آلي أو مدة احتفاظ قانونية معتمدة؛ يجب أن تعتمد الجهة المشغلة سياسة احتفاظ وقناة لطلبات أصحاب البيانات قبل التشغيل المؤسسي. لا ترفع معلومات لا ترغب في مشاركتها مع الفريق المسؤول وخدمة التحليل.",
              "Reports are retained for monitoring and follow-up. This version does not claim an approved legal retention period or automatic deletion. The operator must establish a retention policy and a data-request channel before institutional deployment. Do not upload information you do not want shared with authorized staff and the analysis service."
            )}
          </p>
          <div className="notice notice-warning" style={{ marginTop: 25 }}>
            <AlertTriangle size={20} />
            {t(
              "أثر منصة رصد وليست خدمة طوارئ، وقراراتها الآلية تقديرية وليست بديلًا عن التقييم الميداني المختص.",
              "ATHAR is a monitoring platform, not an emergency service. Automated estimates do not replace qualified field assessment."
            )}
          </div>
        </article>
      </div>
    </main>
  );
}
