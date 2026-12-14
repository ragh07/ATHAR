import { createHash, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AuthenticatedUser } from "../_core/sdk";
import type { StaffSession } from "../../shared/athar";
import { atharActivities, atharSettings, users, type AdminBootstrapSetting } from "../../drizzle/schema";
import { database } from "./service";
import { ApiError } from "./rules";

const storedSchema=z.object({kind:z.literal("admin_bootstrap"),sha256:z.string().regex(/^[a-f0-9]{64}$/),expiresAt:z.string().datetime(),consumed:z.boolean()}).strict();
export async function installBootstrap(sha256:string,expiresAt:Date):Promise<void> {
  const value:AdminBootstrapSetting=storedSchema.parse({kind:"admin_bootstrap",sha256,expiresAt:expiresAt.toISOString(),consumed:false});
  const db=await database();
  await db.transaction(async tx=>{
    // A stable, existing settings row serializes issue/consume operations even before a token exists.
    const [lock]=await tx.select().from(atharSettings).where(eq(atharSettings.id,1)).for("update");
    if (!lock) throw new ApiError(503,"طبّق ترحيلات قاعدة البيانات أولًا");
    const admins=await tx.select({id:users.id}).from(users).where(eq(users.role,"admin")).for("update");
    if (admins.length) throw new ApiError(409,"يوجد مسؤول بالفعل؛ تهيئة المسؤول الأول غير مسموحة");
    const [existing]=await tx.select().from(atharSettings).where(eq(atharSettings.key,"admin_bootstrap")).for("update");
    const prior=storedSchema.safeParse(existing?.value);
    if (prior.success && !prior.data.consumed && Date.parse(prior.data.expiresAt)>Date.now()) throw new ApiError(409,"رمز تهيئة صالح موجود بالفعل؛ استخدم الملف الخاص الأصلي");
    if (existing) await tx.update(atharSettings).set({value}).where(eq(atharSettings.id,existing.id));
    else await tx.insert(atharSettings).values({id:2,key:"admin_bootstrap",value});
    await tx.insert(atharActivities).values({reportId:null,action:"bootstrap_issued",actor:"مشغّل المشروع",note:"صدرت تهيئة مسؤول أول لمدة سبعة أيام؛ دون حفظ الرمز النصي"});
  });
}
export async function bootstrapStatus():Promise<{available:boolean}> {
  const db=await database();
  const [row]=await db.select().from(atharSettings).where(eq(atharSettings.key,"admin_bootstrap"));
  const parsed=storedSchema.safeParse(row?.value);
  if (!parsed.success || parsed.data.consumed || Date.parse(parsed.data.expiresAt)<=Date.now()) return {available:false};
  const admins=await db.select({id:users.id}).from(users).where(eq(users.role,"admin")).limit(1);
  return {available:admins.length===0};
}
export async function consumeBootstrap(code:string,user:AuthenticatedUser):Promise<StaffSession> {
  if (user.isCron || user.id<=0) throw new ApiError(403,"التهيئة تتطلب حساب Manus شخصيًا حقيقيًا");
  const db=await database();
  return db.transaction(async tx=>{
    await tx.select().from(atharSettings).where(eq(atharSettings.id,1)).for("update");
    const [row]=await tx.select().from(atharSettings).where(eq(atharSettings.key,"admin_bootstrap")).for("update");
    const parsed=storedSchema.safeParse(row?.value);
    const candidate=createHash("sha256").update(code).digest();
    // A dummy digest keeps comparison constant-length even when setup is unavailable.
    const stored=Buffer.from(parsed.success ? parsed.data.sha256 : "0".repeat(64),"hex");
    const matches=timingSafeEqual(candidate,stored);
    if (!row || !parsed.success || !matches || parsed.data.consumed || Date.parse(parsed.data.expiresAt)<=Date.now()) throw new ApiError(403,"رمز التهيئة غير صالح أو منتهي أو سبق استخدامه");
    const all=await tx.select().from(users).for("update");
    if (all.some(u=>u.role==="admin")) throw new ApiError(409,"توجد إدارة مفعّلة بالفعل؛ لا يمكن استخدام التهيئة");
    const target=all.find(u=>u.id===user.id && u.openId===user.openId);
    if (!target) throw new ApiError(401,"تعذّر التحقق من المستخدم؛ سجّل الدخول مجددًا");
    await tx.update(users).set({role:"admin"}).where(eq(users.id,target.id));
    await tx.update(atharSettings).set({value:{...parsed.data,consumed:true}}).where(eq(atharSettings.id,row.id));
    await tx.insert(atharActivities).values({reportId:null,action:"bootstrap_consumed",actor:target.name || "مسؤول أثر",note:`أُسند دور المسؤول الأول للمستخدم ${target.id} عبر رمز تهيئة خاص أحادي الاستخدام`});
    return {id:target.id,name:target.name || "مسؤول أثر",role:"admin",...(target.email?{email:target.email}:{})};
  });
}
