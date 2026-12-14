export type Severity = "high" | "medium" | "low";
export type Category = "waste" | "vegetation" | "erosion" | "fire" | "none";
export type ReportStatus =
  | "new"
  | "review"
  | "accepted"
  | "processing"
  | "resolved"
  | "rejected";
export interface Park {
  id: string;
  nameAr: string;
  nameEn: string;
  lat: number | null;
  lng: number | null;
  source: string;
  image?: string;
}
export interface Analysis {
  category: Category;
  severity: Severity;
  confidence: string;
  description: string;
  visualReasons: string;
  suggestedAction: string;
  needsHumanReview: boolean;
  activeFire: boolean;
  imageClear: boolean;
}
export interface Activity {
  id: number;
  action: string;
  code?: string;
  note: string | null;
  createdAt: string;
  actor: string;
}
export interface EnvironmentalReport {
  id: string;
  reference: string;
  parkId: string;
  zone: string;
  note: string;
  category: Category;
  severity: Severity;
  status: ReportStatus;
  analysis: Analysis;
  priority: number;
  duplicateCount: number;
  parentId: string | null;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  imageUrl?: string;
  afterImageUrl?: string;
  activities?: Activity[];
}
export interface ParkSummary extends Park {
  reports: number;
  active: number;
  high: number;
  resolved: number;
  degradation: number | null;
  topCategory: string | null;
}
export interface Stats {
  total: number;
  open: number;
  high: number;
  merged: number;
  processing: number;
  resolved: number;
  completionRate: number;
  averageResponseHours: number | null;
  parksMonitored: number;
  byCategory: { name: string; value: number }[];
  bySeverity: { name: string; value: number }[];
  daily: { date: string; count: number; resolved: number }[];
  parks: ParkSummary[];
}
export interface StaffSession {
  id: number;
  name: string;
  role: "admin" | "staff" | "demo";
  email?: string;
}
export interface Alert {
  id: number;
  type: string;
  title: string;
  parkId: string | null;
  reportId: string | null;
  createdAt: string;
  read: boolean;
}
export interface Settings {
  weights: { severity: number; duplicate: number; waiting: number };
  degradationThreshold: number;
}
export const categoryAr: Record<Category, string> = {
  waste: "تراكم المخلفات",
  vegetation: "تلف الغطاء النباتي",
  erosion: "تعرية التربة",
  fire: "آثار الحريق والشواء",
  none: "لا توجد مشكلة بيئية",
};
export const categoryEn: Record<Category, string> = {
  waste: "Waste accumulation",
  vegetation: "Vegetation damage",
  erosion: "Soil erosion",
  fire: "Fire & BBQ damage",
  none: "No environmental issue",
};
export const severityAr: Record<Severity, string> = {
  high: "عالية",
  medium: "متوسطة",
  low: "منخفضة",
};
export const statusAr: Record<ReportStatus, string> = {
  new: "جديد",
  review: "قيد المراجعة",
  accepted: "تم استلام المهمة",
  processing: "قيد المعالجة",
  resolved: "تمت المعالجة",
  rejected: "مرفوض",
};
export const zones = [
  "الجلسات",
  "ممرات المشاة",
  "الأشجار",
  "الشواء",
  "مواقف السيارات",
  "المناطق المفتوحة",
];
