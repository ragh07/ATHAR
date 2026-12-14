const activityLabels: Record<string, [string, string]> = {
  created: ["تم إرسال البلاغ", "Report submitted"],
  merged: ["رُبط البلاغ بمهمة مشابهة", "Linked to a similar task"],
  unmerged: [
    "فُصل البلاغ للمراجعة المستقلة",
    "Separated for independent review",
  ],
  new: ["بلاغ جديد", "New report"],
  review: ["قيد المراجعة", "Under review"],
  accepted: ["تم استلام المهمة", "Task accepted"],
  processing: ["بدأت المعالجة", "Treatment started"],
  resolved: ["اكتملت المعالجة", "Treatment completed"],
  rejected: ["أُغلق البلاغ بعد المراجعة", "Report closed after review"],
  updated: ["حُدث البلاغ", "Report updated"],
};

export function activityLabel(code: string, en: boolean): string {
  const label =
    (Object.hasOwn(activityLabels, code) ? activityLabels[code] : undefined) ??
    Object.values(activityLabels).find(
      ([ar, english]) => ar === code || english === code
    ) ??
    activityLabels.updated;
  return label[en ? 1 : 0];
}

const zoneLabels: Record<string, string> = {
  الجلسات: "Seating areas",
  "ممرات المشاة": "Walking trails",
  الأشجار: "Trees",
  الشواء: "BBQ areas",
  "مواقف السيارات": "Parking",
  "المناطق المفتوحة": "Open spaces",
};

export function zoneLabel(zone: string, en: boolean): string {
  return en && Object.hasOwn(zoneLabels, zone) ? zoneLabels[zone] : zone;
}
