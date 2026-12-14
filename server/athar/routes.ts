import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { z, ZodError } from "zod";
import type { StaffSession } from "../../shared/athar";
import { assertRead, beginDemo, guardOrigin, logout, sessionFor } from "./auth";
import { ApiError, createReportSchema, patchReportSchema, requireRole, settingsSchema } from "./rules";
import * as service from "./service";
import { sdk } from "../_core/sdk";
import { bootstrapStatus, consumeBootstrap } from "./bootstrap";

const route = (fn: (req: Request,res: Response) => Promise<unknown>) => (req:Request,res:Response,next:NextFunction) => { Promise.resolve(fn(req,res)).catch(next); };
async function readSession(req:Request): Promise<StaffSession> { const session=await sessionFor(req); assertRead(session); return session; }
const numberId=(value:string) => z.coerce.number().int().positive().safe().parse(value);
const reportId=(value:string) => z.string().regex(/^[a-f0-9]{48}$/).parse(value);
async function publicSubmission(req:Request) {
  if ((await sessionFor(req))?.role==="demo") throw new ApiError(403,"وضع العرض للقراءة فقط؛ اخرج منه لإرسال بلاغ عام");
}
export function createAtharRouter() {
  const router=express.Router();
  router.use((_req,res,next) => { res.set({"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}); next(); });
  router.use((req,_res,next) => { try { if (!["GET","HEAD","OPTIONS"].includes(req.method)) guardOrigin(req); next(); } catch(e) { next(e); } });
  router.use(express.json({limit:"12mb",strict:true}));
  router.get("/parks",route(async (_req,res) => res.json(await service.listParks())));
  router.get("/stats",route(async (req,res) => res.json(await service.getStats(await sessionFor(req)))));
  router.get("/map",route(async (req,res) => res.json(await service.mapSummary(await sessionFor(req)))));
  router.get("/session",route(async (req,res) => res.json(await sessionFor(req))));
  router.post("/session/demo",route(async (req,res) => res.json(await beginDemo(req,res))));
  router.post("/session/logout",route(async (req,res) => { logout(req,res); return res.json({ok:true}); }));
  router.get("/setup/status",route(async (_req,res) => res.json(await bootstrapStatus())));
  router.post("/setup",route(async (req,res) => {
    await publicSubmission(req);
    await service.enforceRateLimit("setup",req.ip || req.socket.remoteAddress || "unknown");
    const {code}=z.object({code:z.string().trim().regex(/^[a-fA-F0-9]{64}$/).transform(v=>v.toLowerCase())}).strict().parse(req.body);
    let user;
    try { user=await sdk.authenticateRequest(req); }
    catch { throw new ApiError(401,"سجّل الدخول بحساب Manus الحقيقي قبل تفعيل الإدارة"); }
    return res.json(await consumeBootstrap(code,user));
  }));
  router.post("/analyze",route(async (req,res) => {
    await publicSubmission(req);
    await service.enforceRateLimit("analyze",req.ip || req.socket.remoteAddress || "unknown");
    const data=z.object({image:z.string().max(11_200_000),consent:z.literal(true),locale:z.enum(["ar","en"]).default("ar")}).strict().parse(req.body);
    return res.json(await service.createAnalysis(data.image,data.locale));
  }));
  router.post("/reports",route(async (req,res) => {
    await publicSubmission(req);
    await service.enforceRateLimit("report",req.ip || req.socket.remoteAddress || "unknown");
    return res.status(201).json(await service.submitReport(createReportSchema.parse(req.body)));
  }));
  router.get("/track/:reference",route(async (req,res) => {
    await service.enforceRateLimit("track",req.ip || req.socket.remoteAddress || "unknown");
    return res.json(await service.trackReport(req.params.reference.trim().toUpperCase()));
  }));
  router.get("/reports",route(async (req,res) => res.json(await service.listReports(await readSession(req)))));
  router.get("/reports/:id",route(async (req,res) => res.json(await service.getReport(reportId(req.params.id),await readSession(req)))));
  router.patch("/reports/:id",route(async (req,res) => {
    const session=await readSession(req); requireRole(session);
    return res.json(await service.updateReport(reportId(req.params.id),patchReportSchema.parse(req.body),session));
  }));
  router.post("/reports/:id/unmerge",route(async (req,res) => {
    const session=await readSession(req); requireRole(session);
    return res.json(await service.unmergeReport(reportId(req.params.id),session));
  }));
  router.get("/alerts",route(async (req,res) => res.json(await service.getAlerts(await readSession(req)))));
  router.patch("/alerts/:id",route(async (req,res) => {
    const session=await readSession(req); requireRole(session);
    const data=z.object({read:z.boolean()}).strict().parse(req.body);
    return res.json(await service.markAlert(numberId(req.params.id),data.read,session));
  }));
  router.get("/team",route(async (req,res) => res.json(await service.listTeam(await readSession(req)))));
  router.patch("/team/:id",route(async (req,res) => {
    const session=await readSession(req); requireRole(session,true);
    const data=z.object({role:z.enum(["admin","staff","user"])}).strict().parse(req.body);
    return res.json(await service.changeRole(numberId(req.params.id),data.role,session));
  }));
  router.get("/settings",route(async (req,res) => { await readSession(req); return res.json(await service.getSettings()); }));
  router.put("/settings",route(async (req,res) => {
    const session=await readSession(req); requireRole(session,true);
    return res.json(await service.putSettings(settingsSchema.parse(req.body),session));
  }));
  router.get("/export",route(async (req,res) => {
    const session=await readSession(req);
    return res.set({"Content-Disposition":'attachment; filename="athar-reports.csv"',"Content-Type":"text/csv; charset=utf-8"}).send(await service.exportReports(session));
  }));
  router.use((_req,_res,next) => next(new ApiError(404,"المسار المطلوب غير موجود")));
  router.use((error:unknown,_req:Request,res:Response,_next:NextFunction) => {
    if (res.headersSent) return;
    if (error instanceof ApiError) { if (error.status===429) res.set("Retry-After",String(3600-new Date().getUTCMinutes()*60-new Date().getUTCSeconds())); res.status(error.status).json({error:error.message}); return; }
    if (error instanceof ZodError) { res.status(400).json({error:"بيانات الطلب غير صالحة؛ تحقق من الحقول والأوزان ونوع الصورة"}); return; }
    const e=error as {type?:string;status?:number};
    if (e.type==="entity.too.large") { res.status(413).json({error:"حجم الطلب كبير؛ الحد الأقصى للصورة 8 ميغابايت"}); return; }
    if (e.type==="entity.parse.failed") { res.status(400).json({error:"تنسيق JSON غير صالح"}); return; }
    console.error("[ATHAR] request failed",error instanceof Error ? error.name : "UnknownError");
    res.status(500).json({error:"تعذّر إتمام الطلب بأمان؛ حاول مجددًا لاحقًا"});
  });
  return router;
}
export function registerAtharRoutes(app:Express) { app.use("/api/athar",createAtharRouter()); }
