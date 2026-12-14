import { z } from "zod";
import type { Analysis, ReportStatus, Settings, Severity, StaffSession } from "../../shared/athar";
import { zones } from "../../shared/athar";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const defaultSettings: Settings = { weights: { severity: .6, duplicate: .25, waiting: .15 }, degradationThreshold: 65 };
export const severityScore: Record<Severity, number> = { high: 100, medium: 60, low: 25 };
export const categorySchema = z.enum(["waste", "vegetation", "erosion", "fire", "none"]);
export const severitySchema = z.enum(["high", "medium", "low"]);
export const statusSchema = z.enum(["new", "review", "accepted", "processing", "resolved", "rejected"]);
export const analysisSchema = z.object({
  category: categorySchema, severity: severitySchema,
  confidence: z.string().min(1).max(200), description: z.string().min(1).max(1800),
  visualReasons: z.string().min(1).max(1800), suggestedAction: z.string().min(1).max(1800),
  needsHumanReview: z.boolean(), activeFire: z.boolean(), imageClear: z.boolean(),
}).strict();
export const createReportSchema = z.object({
  analysisId: z.string().regex(/^[a-f0-9]{48}$/), parkId: z.string().min(1).max(32),
  zone: z.string().refine(v => zones.includes(v), "المنطقة غير صالحة"),
  note: z.string().max(2000).default(""), humanReview: z.boolean().optional(),
}).strict();
export const patchReportSchema = z.object({
  status: statusSchema.optional(), severity: severitySchema.optional(), category: categorySchema.optional(),
  reason: z.string().trim().max(1000).optional(), note: z.string().trim().max(2000).optional(),
  afterImage: z.string().max(11_200_000).optional(), assignedTo: z.string().regex(/^\d+$/).nullable().optional(),
}).strict().refine(v => Object.keys(v).length > 0);
export const settingsSchema = z.object({
  weights: z.object({ severity: z.number().min(0).max(1), duplicate: z.number().min(0).max(1), waiting: z.number().min(0).max(1) }).strict(),
  degradationThreshold: z.number().min(0).max(100),
}).strict().refine(v => Math.abs(v.weights.severity + v.weights.duplicate + v.weights.waiting - 1) < 0.000001, "مجموع الأوزان يجب أن يساوي 1");

export function canWrite(session: StaffSession | null): boolean { return session?.role === "admin" || session?.role === "staff"; }
export function requireRole(session: StaffSession | null, admin = false): asserts session is StaffSession {
  if (!session) throw new ApiError(401, "يرجى تسجيل الدخول بحساب موظف معتمد");
  if (admin ? session.role !== "admin" : !canWrite(session)) throw new ApiError(403, "لا تملك صلاحية التعديل؛ وضع العرض للقراءة فقط");
}
export function assertReportable(analysis: Analysis, humanReview?: boolean) {
  if (!analysis.imageClear) throw new ApiError(422, "الصورة غير واضحة؛ أعد التصوير بإضاءة مناسبة ومن مسافة أقرب");
  if (analysis.category === "none" && !humanReview) throw new ApiError(422, "لم تُرصد مشكلة؛ اطلب مراجعة بشرية لإنشاء بلاغ");
}
const transitions: Record<ReportStatus, ReportStatus[]> = {
  new: ["review", "accepted", "rejected"], review: ["accepted", "rejected"],
  accepted: ["processing", "review", "rejected"], processing: ["resolved", "review", "rejected"],
  resolved: ["review"], rejected: ["review"],
};
export function validateTransition(from: ReportStatus, to: ReportStatus | undefined, hasAfterImage: boolean, reason?: string) {
  if (!to) return;
  if (from !== to && !transitions[from].includes(to)) throw new ApiError(409, "انتقال الحالة غير مسموح؛ راجع تسلسل المعالجة");
  if (to === "resolved" && !hasAfterImage) throw new ApiError(422, "إغلاق البلاغ يتطلب صورة بعد المعالجة");
  if (to === "rejected" && !reason?.trim()) throw new ApiError(422, "يرجى توضيح سبب رفض البلاغ");
}
export function priorityFor(report: { severity: Severity; duplicateCount: number; createdAt: Date | string; status?: ReportStatus }, settings: Settings = defaultSettings, now = Date.now()) {
  if (report.status === "resolved" || report.status === "rejected") return 0;
  const ageHours = Math.max(0, (now - new Date(report.createdAt).getTime()) / 3_600_000);
  const duplicate = Math.min(5, Math.max(0, report.duplicateCount)) / 5 * 100;
  const waiting = Math.min(72, ageHours) / 72 * 100;
  return Math.round((severityScore[report.severity] * settings.weights.severity + duplicate * settings.weights.duplicate + waiting * settings.weights.waiting) * 100) / 100;
}
export function sortReports<T extends { severity: Severity; priority: number; createdAt: string | Date }>(rows: T[]): T[] {
  return rows.sort((a,b) => severityScore[b.severity] - severityScore[a.severity] || b.priority - a.priority || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}
export function hamming(a: string, b: string) {
  if (!/^[a-f0-9]{16}$/.test(a) || !/^[a-f0-9]{16}$/.test(b)) return 64;
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`), n = 0;
  while (x) { x &= x - 1n; n++; }
  return n;
}
export function isDuplicate(a: { parkId: string; zone: string; category: string; imageHash: string; createdAt: Date }, b: { parkId: string; zone: string; category: string; imageHash: string; createdAt: Date }) {
  return a.category !== "none" && a.parkId === b.parkId && a.zone === b.zone && a.category === b.category && Math.abs(a.createdAt.getTime() - b.createdAt.getTime()) < 86_400_000 && hamming(a.imageHash, b.imageHash) <= 6;
}
export function csvCell(value: unknown) {
  let s = String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  if (/^[\s]*[=+@-]/.test(s) || /^[\t\r\n]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
