import { randomBytes, createHmac } from "node:crypto";
import { and, count, desc, eq, gt, isNull, lt, ne, sql } from "drizzle-orm";
import { atharActivities, atharAlerts, atharDrafts, atharParks, atharRateLimits, atharReports, atharSettings, users } from "../../drizzle/schema";
import type { Activity, Analysis, EnvironmentalReport, Park, ParkSummary, Settings, StaffSession, Stats } from "../../shared/athar";
import { getDb } from "../db";
import { ENV } from "../_core/env";
import { ApiError, assertReportable, createReportSchema, csvCell, defaultSettings, isDuplicate, patchReportSchema, priorityFor, requireRole, settingsSchema, severityScore, sortReports, validateTransition } from "./rules";
import { analyzeImage } from "./vision";
import { sanitizeImage, savePrivateImage, signedImage } from "./media";
import type { z } from "zod";
import { degradationIndexFor } from "./degradation";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Executor = Pick<Db, "select" | "insert" | "update" | "delete">;
type ReportRow = typeof atharReports.$inferSelect;
const randomId = () => randomBytes(24).toString("hex");
const now = () => new Date();
export async function database() {
  const db = await getDb();
  if (!db) throw new ApiError(503, "قاعدة البيانات غير متاحة؛ يرجى المحاولة لاحقًا");
  return db;
}
export async function getSettings(executor?: Executor): Promise<Settings> {
  const db = executor ?? await database();
  const [row] = await db.select().from(atharSettings).where(eq(atharSettings.id,1));
  if (!row) throw new ApiError(503, "التهيئة غير مكتملة؛ يجب تطبيق ترحيل قاعدة البيانات");
  return settingsSchema.parse(row.value);
}
export async function listParks(): Promise<Park[]> {
  return (await (await database()).select().from(atharParks)).map(p => ({ ...p, image: p.image ?? undefined }));
}
export async function enforceRateLimit(scope: "analyze" | "report" | "track" | "setup", ip: string) {
  const db = await database();
  const hour = Math.floor(Date.now()/3_600_000);
  const digest = createHmac("sha256", ENV.cookieSecret || "athar-ip-bucket").update(ip).digest("hex");
  const id = `${scope}:${hour}:${digest}`;
  const limit = scope === "analyze" ? 8 : scope === "report" ? 12 : scope === "setup" ? 5 : 100;
  await db.transaction(async tx => {
    await tx.insert(atharRateLimits).values({ id, count: 0, expiresAt: new Date((hour+2)*3_600_000) }).onDuplicateKeyUpdate({ set: { id } });
    const [bucket] = await tx.select().from(atharRateLimits).where(eq(atharRateLimits.id,id)).for("update");
    if (bucket.count >= limit) throw new ApiError(429, "تجاوزت عدد الطلبات المسموح به؛ حاول مجددًا في الساعة القادمة");
    await tx.update(atharRateLimits).set({ count: bucket.count+1 }).where(eq(atharRateLimits.id,id));
    await tx.delete(atharRateLimits).where(lt(atharRateLimits.expiresAt, now()));
  });
}
export async function createAnalysis(image: unknown, locale: "ar" | "en" = "ar"): Promise<{ analysisId: string; analysis: Analysis }> {
  const db = await database();
  const media = await sanitizeImage(image);
  const { key } = await savePrivateImage(media.bytes);
  const analysis = await analyzeImage(await signedImage(key),locale);
  const analysisId = randomId();
  await db.insert(atharDrafts).values({ id: analysisId, imageKey: key, imageHash: media.hash, analysis, expiresAt: new Date(Date.now()+86_400_000) });
  return { analysisId, analysis };
}
async function activity(db: Executor, reportId: string | null, action: string, actor: string, note: string | null = null) {
  await db.insert(atharActivities).values({ reportId, action, actor, note });
}
async function alert(db: Executor, values: { type: string; title: string; parkId?: string | null; reportId?: string | null }) {
  await db.insert(atharAlerts).values({ ...values, parkId: values.parkId ?? null, reportId: values.reportId ?? null });
}
export async function submitReport(input: z.infer<typeof createReportSchema>) {
  const data = createReportSchema.parse(input);
  const db = await database();
  return db.transaction(async tx => {
    // Lock the park first: concurrent submissions at the same park cannot miss each other.
    const [park] = await tx.select().from(atharParks).where(eq(atharParks.id,data.parkId)).for("update");
    if (!park) throw new ApiError(400, "المتنزه المحدد غير موجود");
    const [draft] = await tx.select().from(atharDrafts).where(eq(atharDrafts.id,data.analysisId)).for("update");
    if (!draft || draft.expiresAt.getTime() <= Date.now()) throw new ApiError(410, "انتهت صلاحية التحليل أو لم يعد متاحًا؛ أعد تحليل الصورة");
    // Idempotent replay of an already-consumed, unguessable draft does not create another report.
    if (draft.consumedAt) {
      const [existing] = await tx.select().from(atharReports).where(eq(atharReports.draftId,draft.id));
      if (existing) return { reference: existing.reference, id: existing.id };
      throw new ApiError(409, "سبق استخدام هذا التحليل");
    }
    const analysis = draft.analysis;
    assertReportable(analysis, data.humanReview);
    const createdAt = now();
    const candidates = await tx.select().from(atharReports).where(and(eq(atharReports.parkId,data.parkId), eq(atharReports.zone,data.zone), eq(atharReports.category,analysis.category), isNull(atharReports.parentId), gt(atharReports.createdAt,new Date(Date.now()-86_400_000)), ne(atharReports.status,"resolved"), ne(atharReports.status,"rejected"))).for("update");
    const parent = candidates.find(r => isDuplicate(r, { parkId: data.parkId, zone: data.zone, category: analysis.category, imageHash: draft.imageHash, createdAt }));
    const settings = await getSettings(tx);
    const id = randomId(), reference = `ATH-${randomBytes(20).toString("hex").toUpperCase()}`;
    const status = analysis.needsHumanReview || analysis.category === "none" || data.humanReview ? "review" as const : "new" as const;
    await tx.insert(atharReports).values({ id, reference, draftId: draft.id, parkId: data.parkId, zone: data.zone, note: data.note,
      category: analysis.category, severity: analysis.severity, status, analysis, imageKey: draft.imageKey, imageHash: draft.imageHash,
      priority: priorityFor({ severity: analysis.severity, duplicateCount: 0, createdAt, status },settings), parentId: parent?.id ?? null, createdAt });
    await tx.update(atharDrafts).set({ consumedAt: createdAt }).where(eq(atharDrafts.id,draft.id));
    await activity(tx,id,"created","مبلّغ",null);
    await alert(tx,{ type: analysis.activeFire ? "fire" : analysis.severity === "high" ? "high" : "report", title: analysis.activeFire ? "اشتباه حريق نشط — البلاغ ليس قناة للطوارئ" : `بلاغ بيئي جديد في ${park.nameAr}`, parkId: park.id, reportId: id });
    if (parent) {
      await tx.update(atharReports).set({ duplicateCount: parent.duplicateCount+1, updatedAt: parent.updatedAt }).where(eq(atharReports.id,parent.id));
      await activity(tx,id,"merged","النظام","ربط بلاغ متشابه خلال 24 ساعة؛ قابل لفك الدمج");
      await activity(tx,parent.id,"merged","النظام",`بلاغ مرتبط: ${id}`);
      await alert(tx,{ type: "merge", title: "رُبط بلاغ مشابه بمهمة قائمة؛ يتطلب تحقق الفريق", parkId: park.id, reportId: parent.id });
    }
    return { reference, id };
  });
}

/** Recomputed on every report read; persists only changed derived fields, not business updatedAt. */
export async function refreshedRows(): Promise<ReportRow[]> {
  const db = await database();
  const [rows, settings] = await Promise.all([db.select().from(atharReports), getSettings(db)]);
  const counts = new Map<string,number>();
  for (const row of rows) if (row.parentId) counts.set(row.parentId,(counts.get(row.parentId) ?? 0)+1);
  const stamp = Date.now();
  for (const row of rows) {
    const duplicateCount = counts.get(row.id) ?? 0;
    const priority = priorityFor({ ...row, duplicateCount },settings,stamp);
    if (row.duplicateCount !== duplicateCount || row.priority !== priority) {
      await db.update(atharReports).set({ duplicateCount, priority, updatedAt: row.updatedAt }).where(eq(atharReports.id,row.id));
      row.duplicateCount = duplicateCount; row.priority = priority;
    }
  }
  return rows;
}
function baseReport(row: ReportRow): EnvironmentalReport {
  return { id: row.id, reference: row.reference, parkId: row.parkId, zone: row.zone, note: row.note, category: row.category,
    severity: row.severity, status: row.status, analysis: row.analysis, priority: row.priority, duplicateCount: row.duplicateCount,
    parentId: row.parentId, assignedTo: row.assignedTo, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), resolvedAt: row.resolvedAt?.toISOString() ?? null };
}
const publicActions: Record<string,string> = { created: "تم إرسال البلاغ", merged: "رُبط البلاغ بمهمة مشابهة", unmerged: "فُصل البلاغ للمراجعة المستقلة", review: "قيد المراجعة", accepted: "تم استلام المهمة", processing: "بدأت المعالجة", resolved: "اكتملت المعالجة", rejected: "أُغلق البلاغ بعد المراجعة", updated: "حُدث البلاغ", new: "بلاغ جديد" };
async function serialize(row: ReportRow, publicView: boolean, allRows?: ReportRow[]): Promise<EnvironmentalReport> {
  const db = await database();
  const result = baseReport(row);
  let workflowRow = row;
  if (publicView && row.parentId && allRows) workflowRow = allRows.find(r => r.id === row.parentId) ?? row;
  const activities = await db.select().from(atharActivities).where(eq(atharActivities.reportId,row.id)).orderBy(atharActivities.createdAt,atharActivities.id);
  let timeline = activities;
  if (publicView && workflowRow.id !== row.id) {
    const parentActivity = await db.select().from(atharActivities).where(eq(atharActivities.reportId,workflowRow.id));
    timeline = [...activities,...parentActivity.filter(a => ["review","accepted","processing","resolved","rejected"].includes(a.action))].sort((a,b) => a.createdAt.getTime()-b.createdAt.getTime() || a.id-b.id);
  }
  result.activities = timeline.map(a => ({ id: a.id, code: a.action, action: publicView ? publicActions[a.action] ?? "حُدث البلاغ" : a.action, note: publicView ? null : a.note, actor: publicView ? "الفريق البيئي" : a.actor, createdAt: a.createdAt.toISOString() }));
  result.imageUrl = await signedImage(row.imageKey);
  if (workflowRow.afterImageKey) result.afterImageUrl = await signedImage(workflowRow.afterImageKey);
  if (publicView) {
    result.note = ""; result.assignedTo = null; result.parentId = null;
    result.status = workflowRow.status; result.resolvedAt = workflowRow.resolvedAt?.toISOString() ?? null;
    result.updatedAt = workflowRow.updatedAt.toISOString();
  }
  return result;
}
export async function listReports(session: StaffSession) {
  if (session.role === "demo") return [];
  const rows = sortReports(await refreshedRows());
  return Promise.all(rows.map(r => serialize(r,false)));
}
export async function getReport(id: string, session: StaffSession) {
  if (session.role === "demo") throw new ApiError(404,"البلاغ غير متاح في وضع العرض");
  const rows = await refreshedRows();
  const row = rows.find(r => r.id === id);
  if (!row) throw new ApiError(404,"لم يُعثر على البلاغ");
  return serialize(row,false,rows);
}
export async function trackReport(reference: string) {
  if (!/^ATH-[A-F0-9]{40}$/.test(reference)) throw new ApiError(404,"رقم المتابعة غير صحيح أو غير موجود");
  const rows = await refreshedRows();
  const row = rows.find(r => r.reference === reference);
  if (!row) throw new ApiError(404,"رقم المتابعة غير صحيح أو غير موجود");
  return serialize(row,true,rows);
}
export async function updateReport(id: string, input: z.infer<typeof patchReportSchema>, session: StaffSession) {
  requireRole(session);
  const data = patchReportSchema.parse(input);
  const db = await database();
  // Authorize and check existence before accepting a potentially expensive upload.
  const [present] = await db.select().from(atharReports).where(eq(atharReports.id,id));
  if (!present) throw new ApiError(404,"لم يُعثر على البلاغ");
  const after = data.afterImage ? await savePrivateImage((await sanitizeImage(data.afterImage)).bytes) : undefined;
  await db.transaction(async tx => {
    const [row] = await tx.select().from(atharReports).where(eq(atharReports.id,id)).for("update");
    if (!row) throw new ApiError(404,"لم يُعثر على البلاغ");
    if (row.parentId) throw new ApiError(409,"هذا البلاغ مرتبط بمهمة؛ عدّل المهمة الأصلية أو فك الدمج أولًا");
    validateTransition(row.status,data.status,!!(after?.key || row.afterImageKey),data.reason);
    if (((data.severity && data.severity!==row.severity) || (data.category && data.category!==row.category)) && !data.reason?.trim()) throw new ApiError(422,"تصحيح الفئة أو الخطورة يتطلب سببًا موثقًا");
    if (data.assignedTo) {
      const [assignee] = await tx.select().from(users).where(eq(users.id,Number(data.assignedTo)));
      if (!assignee || !["admin","staff"].includes(assignee.role)) throw new ApiError(422,"لا يمكن إسناد المهمة إلا لموظف أو مسؤول معتمد");
    }
    const stamp = now();
    const changes: Partial<typeof atharReports.$inferInsert> = { updatedAt: stamp };
    if (data.status) {
      changes.status = data.status;
      changes.resolvedAt = data.status === "resolved" ? (row.resolvedAt ?? stamp) : null;
      if (!row.firstResponseAt && data.status !== "new") changes.firstResponseAt = stamp;
    }
    if (data.severity) changes.severity = data.severity;
    if (data.category) changes.category = data.category;
    if (data.assignedTo !== undefined) changes.assignedTo = data.assignedTo;
    if (after) changes.afterImageKey = after.key;
    changes.priority = priorityFor({ ...row, ...changes } as ReportRow,await getSettings(tx));
    await tx.update(atharReports).set(changes).where(eq(atharReports.id,id));
    const changed = Object.entries(data).filter(([k]) => k !== "afterImage").map(([k,v]) => `${k}: ${v}`).join("؛ ");
    await activity(tx,id,data.status && data.status !== row.status ? data.status : "updated",session.name,`${changed}${after ? "؛ أُرفقت صورة بعد المعالجة" : ""}`);
    await alert(tx,{ type: "update", title: `تحديث بلاغ${data.status === "resolved" ? " — اكتملت المعالجة" : ""}`, parkId: row.parkId, reportId: row.id });
  });
  return getReport(id,session);
}
export async function unmergeReport(id: string, session: StaffSession) {
  requireRole(session);
  const db = await database();
  await db.transaction(async tx => {
    const [row] = await tx.select().from(atharReports).where(eq(atharReports.id,id)).for("update");
    if (!row) throw new ApiError(404,"لم يُعثر على البلاغ");
    if (!row.parentId) throw new ApiError(409,"البلاغ غير مدمج");
    const parentId = row.parentId;
    await tx.update(atharReports).set({ parentId: null, status: "review", resolvedAt: null, updatedAt: now() }).where(eq(atharReports.id,id));
    await activity(tx,id,"unmerged",session.name,"فُصل البلاغ لمراجعته كمهمة مستقلة");
    await activity(tx,parentId,"unmerged",session.name,`فُصل البلاغ المرتبط ${id}`);
    await alert(tx,{type:"unmerge",title:"فُصل بلاغ مرتبط للمراجعة المستقلة",parkId:row.parkId,reportId:id});
  });
  return getReport(id,session);
}
function summaries(parks: Park[], rows: ReportRow[]): ParkSummary[] {
  return parks.map(park => {
    const reports = rows.filter(r => r.parkId === park.id);
    const roots = reports.filter(r => !r.parentId && r.status !== "rejected");
    const active = roots.filter(r => r.status !== "resolved");
    const categories = new Map<string,number>();
    active.forEach(r => categories.set(r.category,(categories.get(r.category) ?? 0)+1));
    return { ...park, reports: reports.length, active: active.length, high: active.filter(r => r.severity === "high").length,
      resolved: roots.filter(r => r.status === "resolved").length,
      degradation: degradationIndexFor(reports),
      topCategory: [...categories.entries()].sort((a,b) => b[1]-a[1])[0]?.[0] ?? null };
  });
}
export async function getStats(session?: StaffSession | null): Promise<Stats> {
  const db = await database();
  const [rows,parks] = await Promise.all([session?.role === "demo" ? Promise.resolve([] as ReportRow[]) : db.select().from(atharReports),listParks()]);
  const roots = rows.filter(r => !r.parentId), valid = roots.filter(r => r.status !== "rejected"), active = valid.filter(r => r.status !== "resolved");
  const resolved = valid.filter(r => r.status === "resolved");
  const responses = roots.filter(r => r.firstResponseAt).map(r => Math.max(0,(r.firstResponseAt!.getTime()-r.createdAt.getTime())/3_600_000));
  const daily = new Map<string,{date:string;count:number;resolved:number}>();
  for (let i=29;i>=0;i--) { const date = new Date(Date.now()-i*86_400_000).toISOString().slice(0,10); daily.set(date,{date,count:0,resolved:0}); }
  rows.forEach(r => { const day = daily.get(r.createdAt.toISOString().slice(0,10)); if (day) day.count++; });
  resolved.forEach(r => { if (r.resolvedAt) { const day = daily.get(r.resolvedAt.toISOString().slice(0,10)); if (day) day.resolved++; } });
  return { total: rows.length, open: active.length, high: active.filter(r => r.severity === "high").length, merged: rows.filter(r => r.parentId).length,
    processing: active.filter(r => r.status === "processing").length, resolved: resolved.length,
    completionRate: valid.length ? Math.round(resolved.length/valid.length*100) : 0,
    averageResponseHours: responses.length ? Math.round(responses.reduce((a,b) => a+b,0)/responses.length*10)/10 : null,
    parksMonitored: new Set(rows.map(r => r.parkId)).size,
    byCategory: ["waste","vegetation","erosion","fire","none"].map(name => ({ name,value: roots.filter(r => r.category===name).length })),
    bySeverity: ["high","medium","low"].map(name => ({name,value:roots.filter(r => r.severity===name).length})),
    daily:[...daily.values()], parks:summaries(parks,rows) };
}
export async function mapSummary(session?: StaffSession | null): Promise<ParkSummary[]> { return (await getStats(session)).parks; }
export async function refreshDerivedAlerts() {
  const db=await database();
  const [rows,parks,settings]=await Promise.all([refreshedRows(),listParks(),getSettings()]);
  const stamp=Date.now(),day=new Date(stamp).toISOString().slice(0,10);
  for (const park of summaries(parks,rows)) {
    if (park.active>0 && park.degradation!==null && park.degradation>=settings.degradationThreshold) {
      const dedupeKey=`degradation:${park.id}:${day}`;
      await db.insert(atharAlerts).values({type:"degradation",title:`تجاوز مؤشر الضغط التجريبي الحد المحدد في ${park.nameAr}`,parkId:park.id,reportId:null,dedupeKey}).onDuplicateKeyUpdate({set:{dedupeKey}});
    }
  }
  for (const row of rows.filter(r=>!r.parentId && r.status!=="resolved" && r.status!=="rejected" && stamp-r.createdAt.getTime()>=72*3_600_000)) {
    const dedupeKey=`overdue:${row.id}:${day}`;
    await db.insert(atharAlerts).values({type:"overdue",title:"مهمة بيئية مفتوحة منذ أكثر من 72 ساعة",parkId:row.parkId,reportId:row.id,dedupeKey}).onDuplicateKeyUpdate({set:{dedupeKey}});
  }
}
export async function getAlerts(session: StaffSession) {
  if (session.role === "demo") return [];
  await refreshDerivedAlerts();
  return (await (await database()).select().from(atharAlerts).orderBy(desc(atharAlerts.createdAt),desc(atharAlerts.id))).map(({dedupeKey,...a}) => ({...a,createdAt:a.createdAt.toISOString()}));
}
export async function markAlert(id: number, read: boolean, session: StaffSession) {
  requireRole(session);
  const db=await database();
  return db.transaction(async tx => {
    const [row]=await tx.select().from(atharAlerts).where(eq(atharAlerts.id,id)).for("update");
    if (!row) throw new ApiError(404,"لم يُعثر على التنبيه");
    await tx.update(atharAlerts).set({read}).where(eq(atharAlerts.id,id));
    await activity(tx,row.reportId,"alert_read",session.name,`alert:${id}; read:${read}`);
    const {dedupeKey,...safe}=row;
    return { ...safe,read,createdAt:row.createdAt.toISOString() };
  });
}
export async function listTeam(session: StaffSession) {
  if (session.role === "demo") return [];
  requireRole(session,true);
  return (await (await database()).select({id:users.id,name:users.name,email:users.email,role:users.role}).from(users)).map(u => ({...u,name:u.name ?? "",email:u.email ?? ""}));
}
export async function changeRole(id: number, role: "admin" | "staff" | "user", session: StaffSession) {
  requireRole(session,true);
  const db=await database();
  return db.transaction(async tx => {
    // Serialize role administration to preserve at least one administrator.
    const all=await tx.select().from(users).for("update");
    const target=all.find(u => u.id===id);
    if (!target) throw new ApiError(404,"المستخدم غير موجود؛ يجب أن يسجل الدخول أولًا");
    if (ENV.ownerOpenId && target.openId===ENV.ownerOpenId && role!=="admin") throw new ApiError(409,"لا يمكن سحب دور مالك المشروع");
    if (target.role==="admin" && role!=="admin" && all.filter(u => u.role==="admin").length<=1) throw new ApiError(409,"يجب الإبقاء على مسؤول واحد على الأقل");
    await tx.update(users).set({role}).where(eq(users.id,id));
    await activity(tx,null,"team_role",session.name,`user:${id}; ${target.role} -> ${role}`);
    return {id:target.id,name:target.name ?? "",email:target.email ?? "",role};
  });
}
export async function putSettings(input: Settings, session: StaffSession) {
  requireRole(session,true);
  const value=settingsSchema.parse(input), db=await database();
  await db.transaction(async tx => {
    await tx.update(atharSettings).set({value}).where(eq(atharSettings.id,1));
    await activity(tx,null,"settings",session.name,JSON.stringify(value));
  });
  return value;
}
export async function exportReports(session: StaffSession) {
  const rows=session.role==="demo" ? [] : sortReports(await refreshedRows());
  const header=["المرجع","المتنزه","المنطقة","الفئة","الخطورة","الحالة","الأولوية","التكرار","تاريخ الإرسال","تاريخ الإغلاق","الملاحظة"];
  // No private object keys, image URLs, staff emails, or bearer tracking references for demo.
  return "\uFEFF"+[header,...rows.map(r => [r.reference,r.parkId,r.zone,r.category,r.severity,r.status,r.priority,r.duplicateCount,r.createdAt.toISOString(),r.resolvedAt?.toISOString() ?? "",r.note])].map(row => row.map(csvCell).join(",")).join("\r\n")+"\r\n";
}
