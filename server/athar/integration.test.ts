import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { atharActivities, atharDrafts, atharReports, atharSettings, users } from "../../drizzle/schema";
import type { Analysis, StaffSession } from "../../shared/athar";
import { createAtharRouter } from "./routes";
import { sdk } from "../_core/sdk";
import * as service from "./service";
import { defaultSettings } from "./rules";
import { installBootstrap } from "./bootstrap";
import { storagePutPrivate } from "../storage";

const { modelMock } = vi.hoisted(()=>({modelMock:vi.fn()}));
vi.mock("../_core/llm",()=>({invokeLLM:modelMock}));
vi.mock("../storage",()=>({
  storagePutPrivate:vi.fn(async (key:string)=>({key:`private/${key}`})),
  storageGetSignedUrl:vi.fn(async (key:string,expires:number)=>`https://private.example.invalid/${key}?expires=${expires}`),
}));
const isIsolated=process.env.ATHAR_DB_TEST==="1" && ["127.0.0.1","localhost"].includes(new URL(process.env.DATABASE_URL || "mysql://invalid").hostname);
const analysis:Analysis={category:"waste",severity:"high",confidence:"مرتفعة",description:"مخلفات ظاهرة",visualReasons:"أكياس على الأرض",suggestedAction:"جمع المخلفات",needsHumanReview:false,activeFire:false,imageClear:true};

describe.skipIf(!isIsolated)("ATHAR isolated MySQL REST integration",()=>{
  let server:Server, base:string, adminToken:string, staffToken:string, userToken:string, image:string, demoCookie:string;
  let admin:StaffSession, staff:StaffSession, userId:number, root:{id:string;reference:string}, child:{id:string;reference:string};
  const request=async(path:string,method="GET",body?:unknown,token?:string,cookie?:string)=>{
    const res=await fetch(base+path,{method,headers:{...(body!==undefined?{"Content-Type":"application/json"}:{}),...(token?{Authorization:`Bearer ${token}`} : {}),...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    const data=res.headers.get("content-type")?.includes("json")?await res.json():await res.text();
    return {res,data};
  };
  const draft=async(overrides:Partial<Analysis>={},hash="0000000000000000",expired=false)=>{
    const id=randomBytes(24).toString("hex");
    await (await service.database()).insert(atharDrafts).values({id,imageKey:`private/athar/test-${id}.jpg`,imageHash:hash,analysis:{...analysis,...overrides},expiresAt:new Date(Date.now()+(expired?-1000:86_400_000))});
    return id;
  };
  beforeAll(async()=>{
    const db=await service.database();
    for (const [openId,role] of [["test-admin","admin"],["test-staff","staff"],["test-user","user"]] as const) await db.insert(users).values({openId,name:openId,email:`${openId}@example.test`,role});
    const all=await db.select().from(users);
    const a=all.find(u=>u.openId==="test-admin")!,s=all.find(u=>u.openId==="test-staff")!;
    userId=all.find(u=>u.openId==="test-user")!.id;
    admin={id:a.id,name:a.name!,role:"admin"}; staff={id:s.id,name:s.name!,role:"staff"};
    adminToken=await sdk.createSessionToken(a.openId); staffToken=await sdk.createSessionToken(s.openId); userToken=await sdk.createSessionToken("test-user");
    image="data:image/jpeg;base64,"+(await sharp({create:{width:320,height:320,channels:3,background:"green"}}).jpeg().toBuffer()).toString("base64");
    modelMock.mockResolvedValue({choices:[{message:{content:JSON.stringify(analysis)}}]});
    const app=express(); app.use("/api/athar",createAtharRouter());
    server=await new Promise<Server>(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s));});
    base=`http://127.0.0.1:${(server.address() as {port:number}).port}/api/athar`;
  },30_000);
  afterAll(async()=>{ if(server) await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve())); });
  it("migrates actual tables and seeds only five verified parks with empty true aggregates",async()=>{
    const parks=await request("/parks"); expect(parks.data).toHaveLength(5);
    expect(parks.data.find((p:any)=>p.id==="raghdan").lat).toBe(20.0206063);
    expect(parks.data.find((p:any)=>p.id==="khairah").lat).toBeNull();
    const stats=(await request("/stats")).data; expect(stats.total).toBe(0); expect(stats.averageResponseHours).toBeNull(); expect(stats.parks.every((p:any)=>p.degradation===null)).toBe(true);
  });
  it("rejects anonymous, ordinary-user and forged-token management, but resolves actual staff Bearer and cookie auth",async()=>{
    expect((await request("/session")).data).toBeNull();
    expect((await request("/reports")).res.status).toBe(401);
    expect((await request("/reports","GET",undefined,userToken)).res.status).toBe(401);
    expect((await request("/session","GET",undefined,staffToken)).data.role).toBe("staff");
    expect((await request("/session","GET",undefined,undefined,`webdev_app_session=${adminToken}`)).data.role).toBe("admin");
    const forged=staffToken.slice(0,-5)+"zzzzz";
    expect((await request("/reports","GET",undefined,forged)).res.status).toBe(401);
    expect((await request("/team","GET",undefined,staffToken)).res.status).toBe(403);
  });
  it("creates separate signed demo state without a Manus login and denies all demo writes",async()=>{
    const r=await request("/session/demo","POST"); demoCookie=r.res.headers.get("set-cookie")!.split(";")[0];
    expect(r.data.role).toBe("demo"); expect(demoCookie).toMatch(/^athar_demo=/); expect(demoCookie).not.toContain("webdev_app_session");
    expect((await request("/session","GET",undefined,adminToken,demoCookie)).data.role).toBe("demo");
    expect((await request("/reports","GET",undefined,undefined,demoCookie)).data).toEqual([]);
    expect((await request("/team","GET",undefined,undefined,demoCookie)).data).toEqual([]);
    for (const [path,method,body] of [["/settings","PUT",defaultSettings],[`/team/${userId}`,"PATCH",{role:"admin"}],["/analyze","POST",{image}],["/reports","POST",{}],["/alerts/1","PATCH",{read:true}]] as const) expect((await request(path,method,body,adminToken,demoCookie)).res.status).toBe(403);
  });
  it("stores trusted analysis drafts, accepts public submissions once, and rejects client analysis injection",async()=>{
    const uploads=vi.mocked(storagePutPrivate).mock.calls.length,models=modelMock.mock.calls.length;
    expect((await request("/analyze","POST",{image})).res.status).toBe(400);
    expect((await request("/analyze","POST",{image,consent:false})).res.status).toBe(400);
    expect(vi.mocked(storagePutPrivate).mock.calls.length).toBe(uploads); expect(modelMock.mock.calls.length).toBe(models);
    const r=await request("/analyze","POST",{image,consent:true,locale:"en"}); expect(r.res.status).toBe(200); expect(r.data.analysis.category).toBe("waste"); expect(r.data.analysisId).toMatch(/^[a-f0-9]{48}$/);
    expect(JSON.stringify(modelMock.mock.calls.at(-1)?.[0].messages)).toContain("Output language: English");
    const payload={analysisId:r.data.analysisId,parkId:"raghdan",zone:"الجلسات",note:"اتصل على 0500000000 شخص@example.test"};
    expect((await request("/reports","POST",{...payload,analysis:{category:"none"}})).res.status).toBe(400);
    const created=await request("/reports","POST",payload); expect(created.res.status).toBe(201); root=created.data;
    expect(root.reference).toMatch(/^ATH-[A-F0-9]{40}$/);
    expect((await request("/reports","POST",payload)).data).toEqual(root);
    const rows=await (await service.database()).select().from(atharReports); expect(rows).toHaveLength(1); expect(rows[0].imageKey).toMatch(/^private\/athar\//); expect(rows[0].category).toBe("waste");
    const stored=(await (await service.database()).select().from(atharDrafts).where(eq(atharDrafts.id,payload.analysisId)))[0]; expect(stored.consumedAt).not.toBeNull();
  });
  it("rejects expired, blurry and clean drafts unless clean human review is explicitly requested",async()=>{
    const make=(analysisId:string,humanReview=false)=>({analysisId,parkId:"khairah",zone:"الأشجار",note:"",humanReview});
    await expect(service.submitReport(make(await draft({},undefined,true)))).rejects.toMatchObject({status:410});
    await expect(service.submitReport(make(await draft({imageClear:false}),true))).rejects.toMatchObject({status:422});
    await expect(service.submitReport(make(await draft({category:"none"})))).rejects.toMatchObject({status:422});
    const created=await service.submitReport(make(await draft({category:"none"}),true));
    const [r]=await (await service.database()).select().from(atharReports).where(eq(atharReports.id,created.id)); expect(r.status).toBe("review");
  });
  it("merges only visually similar nearby-time matching park/zone/category and retains originals",async()=>{
    const [row]=await (await service.database()).select().from(atharReports).where(eq(atharReports.id,root.id));
    child=await service.submitReport({analysisId:await draft({},row.imageHash),parkId:"raghdan",zone:"الجلسات",note:"duplicate"});
    const different=await service.submitReport({analysisId:await draft({},row.imageHash),parkId:"raghdan",zone:"الأشجار",note:"different zone"});
    const rows=await service.refreshedRows(); expect(rows.find(r=>r.id===child.id)?.parentId).toBe(root.id); expect(rows.find(r=>r.id===root.id)?.duplicateCount).toBe(1); expect(rows.find(r=>r.id===different.id)?.parentId).toBeNull();
    expect((await service.getAlerts(staff)).some(a=>a.type==="merge")).toBe(true);
  });
  it("never reveals real reports, private alerts or images to demo, even after reports exist",async()=>{
    expect((await request("/reports","GET",undefined,undefined,demoCookie)).data).toEqual([]);
    expect((await request(`/reports/${root.id}`,"GET",undefined,undefined,demoCookie)).res.status).toBe(404);
    expect((await request("/alerts","GET",undefined,undefined,demoCookie)).data).toEqual([]);
    const csv=await request("/export","GET",undefined,undefined,demoCookie); expect(csv.data).not.toContain(root.reference);
    const stats=(await request("/stats","GET",undefined,undefined,demoCookie)).data;
    expect(stats.total).toBe(0); expect(stats.open).toBe(0); expect(stats.parks).toHaveLength(5);
    expect(stats.parks.every((p:any)=>p.reports===0 && p.degradation===null)).toBe(true);
    const map=(await request("/map","GET",undefined,undefined,demoCookie)).data;
    expect(map).toHaveLength(5); expect(map.every((p:any)=>p.reports===0 && p.degradation===null)).toBe(true);
    expect((await request("/stats")).data.total).toBeGreaterThan(0);
  });
  it("enforces completion evidence, rejection explanations, real assignment and reversible merge",async()=>{
    expect((await request(`/reports/${child.id}`,"PATCH",{status:"accepted"},staffToken)).res.status).toBe(409);
    expect((await request(`/reports/${root.id}`,"PATCH",{status:"resolved",afterImage:image},staffToken)).res.status).toBe(409);
    expect((await request(`/reports/${root.id}`,"PATCH",{status:"rejected"},staffToken)).res.status).toBe(422);
    expect((await request(`/reports/${root.id}`,"PATCH",{assignedTo:String(userId)},staffToken)).res.status).toBe(422);
    expect((await request(`/reports/${root.id}`,"PATCH",{status:"accepted",assignedTo:String(staff.id),note:"internal contact staff@example.test"},staffToken)).res.status).toBe(200);
    expect((await request(`/reports/${root.id}`,"PATCH",{status:"processing"},staffToken)).res.status).toBe(200);
    expect((await request(`/reports/${root.id}`,"PATCH",{status:"resolved"},staffToken)).res.status).toBe(422);
    const resolved=await request(`/reports/${root.id}`,"PATCH",{status:"resolved",afterImage:image},staffToken); expect(resolved.res.status).toBe(200); expect(resolved.data.afterImageUrl).toContain("expires=300");
    expect((await request(`/reports/${root.id}`,"PATCH",{status:"review"},userToken)).res.status).toBe(401);
    const unmerged=await request(`/reports/${child.id}/unmerge`,"POST",undefined,staffToken); expect(unmerged.res.status).toBe(200); expect(unmerged.data.parentId).toBeNull(); expect(unmerged.data.status).toBe("review");
    expect((await service.refreshedRows()).find(r=>r.id===root.id)?.duplicateCount).toBe(0);
  });
  it("uses secret tracking capability and strips public notes, staff identities and assignment",async()=>{
    expect((await request("/track/ATH-guess")).res.status).toBe(404);
    const tracked=await request(`/track/${root.reference}`); expect(tracked.res.status).toBe(200); expect(tracked.res.headers.get("cache-control")).toBe("no-store");
    expect(tracked.data.note).toBe(""); expect(tracked.data.assignedTo).toBeNull(); expect(tracked.data.parentId).toBeNull();
    expect(tracked.data.activities.every((a:any)=>a.note===null && a.actor==="الفريق البيئي")).toBe(true);
    expect(tracked.data.activities.every((a:any)=>typeof a.code==="string")).toBe(true);
    expect(JSON.stringify(tracked.data)).not.toContain("example.test"); expect(JSON.stringify(tracked.data)).not.toContain("0500000000");
    expect(tracked.data.imageUrl).toContain("expires=300"); expect(tracked.data.status).toBe("resolved");
  });
  it("audits every lifecycle operation, recalculates priorities, and emits only aggregate map data",async()=>{
    const audit=await (await service.database()).select().from(atharActivities).where(eq(atharActivities.reportId,root.id));
    expect(audit.map(a=>a.action)).toEqual(expect.arrayContaining(["created","merged","accepted","processing","resolved","unmerged"]));
    const stats=(await request("/stats")).data; expect(stats.total).toBe(4); expect(stats.resolved).toBe(1); expect(stats.averageResponseHours).not.toBeNull();
    const map=(await request("/map")).data; expect(map.find((p:any)=>p.id==="raghdan").reports).toBe(3); expect(JSON.stringify(map)).not.toContain("imageKey"); expect(JSON.stringify(map)).not.toContain(root.reference);
  });
  it("restricts role/settings administration and preserves the last administrator",async()=>{
    expect((await request("/settings","PUT",defaultSettings,staffToken)).res.status).toBe(403);
    expect((await request("/settings","PUT",{...defaultSettings,weights:{severity:.9,duplicate:.25,waiting:.15}},adminToken)).res.status).toBe(400);
    const configured={weights:{severity:.5,duplicate:.3,waiting:.2},degradationThreshold:70};
    expect((await request("/settings","PUT",configured,adminToken)).data).toEqual(configured);
    expect((await request(`/team/${admin.id}`,"PATCH",{role:"user"},adminToken)).res.status).toBe(409);
    expect((await request(`/team/${userId}`,"PATCH",{role:"staff"},staffToken)).res.status).toBe(403);
    expect((await request(`/team/${userId}`,"PATCH",{role:"staff"},adminToken)).data.role).toBe("staff");
    expect((await request("/session","GET",undefined,userToken)).data.role).toBe("staff");
  });
  it("applies persistent atomic rate limits and safe CSV encoding",async()=>{
    await Promise.all(Array.from({length:8},()=>service.enforceRateLimit("analyze","isolated-rate-ip")));
    await expect(service.enforceRateLimit("analyze","isolated-rate-ip")).rejects.toMatchObject({status:429});
    const csv=await request("/export","GET",undefined,adminToken); expect(csv.res.headers.get("content-type")).toContain("text/csv"); expect(csv.data).toContain(root.reference); expect(csv.data).not.toContain("private/athar");
  });
  it("rejects cross-site writes, malformed JSON and unknown endpoints in Arabic",async()=>{
    const cross=await fetch(base+"/session/demo",{method:"POST",headers:{Origin:"https://evil.example","Sec-Fetch-Site":"cross-site"}}); expect(cross.status).toBe(403);
    const malformed=await fetch(base+"/reports",{method:"POST",headers:{"Content-Type":"application/json"},body:"{"}); expect(malformed.status).toBe(400); expect((await malformed.json()).error).toMatch(/[\u0600-\u06ff]/);
    expect((await request("/unknown")).res.status).toBe(404);
    const loggedout=await request("/session/logout","POST",undefined,undefined,demoCookie); expect(loggedout.res.headers.get("set-cookie")).toContain("webdev_app_session=");
  });
  it("requires correction reasons and emits overdue/threshold alerts once per day on staff reads",async()=>{
    expect((await request(`/reports/${child.id}`,"PATCH",{severity:"low"},staffToken)).res.status).toBe(422);
    expect((await request(`/reports/${child.id}`,"PATCH",{category:"erosion"},staffToken)).res.status).toBe(422);
    expect((await request(`/reports/${child.id}`,"PATCH",{severity:"low",reason:"مراجعة ميدانية أوضحت انخفاض الأثر"},staffToken)).res.status).toBe(200);
    await (await service.database()).update(atharReports).set({createdAt:new Date(Date.now()-80*3_600_000)}).where(eq(atharReports.id,child.id));
    await service.putSettings({...defaultSettings,degradationThreshold:1},admin);
    const first=await service.getAlerts(staff),second=await service.getAlerts(staff);
    expect(first.some(a=>a.type==="overdue" && a.reportId===child.id)).toBe(true);
    expect(first.some(a=>a.type==="degradation" && a.parkId==="raghdan")).toBe(true);
    expect(second.length).toBe(first.length);
    expect(second.some(a=>"dedupeKey" in a)).toBe(false);
  });
  it("bootstraps only a real authenticated account using an unexpired single-use private capability",async()=>{
    expect((await request("/setup/status")).data).toEqual({available:false});
    const code=randomBytes(32).toString("hex"),hash=createHash("sha256").update(code).digest("hex");
    await expect(installBootstrap(hash,new Date(Date.now()+86_400_000))).rejects.toMatchObject({status:409});
    const db=await service.database();
    await db.update(users).set({role:"user"}).where(eq(users.id,admin.id));
    await installBootstrap(hash,new Date(Date.now()+86_400_000));
    expect((await request("/setup/status")).data).toEqual({available:true});
    const [stored]=await db.select().from(atharSettings).where(eq(atharSettings.key,"admin_bootstrap"));
    expect(JSON.stringify(stored.value)).not.toContain(code); expect(JSON.stringify(stored.value)).toContain(hash);
    expect((await request("/setup","POST",{code},undefined,demoCookie)).res.status).toBe(403);
    expect((await request("/setup","POST",{code})).res.status).toBe(401);
    expect((await request("/setup","POST",{code:"0".repeat(64)},adminToken)).res.status).toBe(403);
    const expired={kind:"admin_bootstrap" as const,sha256:hash,consumed:false,expiresAt:new Date(Date.now()-1000).toISOString()};
    await db.update(atharSettings).set({value:expired}).where(eq(atharSettings.key,"admin_bootstrap"));
    expect((await request("/setup/status")).data.available).toBe(false);
    expect((await request("/setup","POST",{code},adminToken)).res.status).toBe(403);
    await db.update(atharSettings).set({value:{...expired,expiresAt:new Date(Date.now()+86_400_000).toISOString()}}).where(eq(atharSettings.key,"admin_bootstrap"));
    const activation=await request("/setup","POST",{code},adminToken); expect(activation.res.status).toBe(200); expect(activation.data.role).toBe("admin");
    expect((await request("/setup/status")).data).toEqual({available:false});
    expect((await request("/setup","POST",{code},adminToken)).res.status).toBe(403);
    expect((await request("/session","GET",undefined,adminToken)).data.role).toBe("admin");
  });
});
